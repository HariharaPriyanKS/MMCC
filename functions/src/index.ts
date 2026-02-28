import { initializeApp } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { onDocumentCreated, onDocumentUpdated } from "firebase-functions/v2/firestore";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { onRequest } from "firebase-functions/v2/https";

initializeApp();

const db = getFirestore();

const DEFAULT_SLA = {
  ackHours: 2,
  resolveHours: 24
};

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  NEW: ["ACKNOWLEDGED", "REOPENED"],
  ACKNOWLEDGED: ["IN_PROGRESS", "RESOLVED"],
  IN_PROGRESS: ["RESOLVED"],
  RESOLVED: ["REOPENED"],
  REOPENED: ["ACKNOWLEDGED", "IN_PROGRESS"]
};

function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

async function addAction(issueId: string, action: string, meta: Record<string, unknown> = {}) {
  await db.collection("issues").doc(issueId).collection("actions").add({
    at: Timestamp.now(),
    by: meta.by ?? null,
    role: meta.role ?? "SYSTEM",
    action,
    meta
  });
}

async function getSla(issueType: string) {
  const snap = await db.collection("slaConfigs").doc(issueType).get();
  if (!snap.exists) return DEFAULT_SLA;
  const data = snap.data() ?? {};
  return {
    ackHours: data.ackHours ?? DEFAULT_SLA.ackHours,
    resolveHours: data.resolveHours ?? DEFAULT_SLA.resolveHours
  };
}

export const onIssueCreate = onDocumentCreated("issues/{issueId}", async (event) => {
  const issueId = event.params.issueId;
  const issue = event.data?.data();
  if (!issue) return;

  const sla = await getSla(issue.type);
  const createdAt = issue.createdAt ?? Timestamp.now();
  const ackDueAt = Timestamp.fromMillis(createdAt.toMillis() + sla.ackHours * 60 * 60 * 1000);
  const resolveDueAt = Timestamp.fromMillis(createdAt.toMillis() + sla.resolveHours * 60 * 60 * 1000);

  await db.collection("issues").doc(issueId).set(
    {
      ackDueAt,
      resolveDueAt,
      escalationLevel: 0,
      updatedAt: Timestamp.now()
    },
    { merge: true }
  );

  await addAction(issueId, "ISSUE_CREATED", { source: issue.source ?? "APP" });

  if (issue.evidenceRequired) {
    await db.collection("issues").doc(issueId).set(
      {
        flags: {
          ...(issue.flags ?? {}),
          needsEvidence: true
        }
      },
      { merge: true }
    );
  }

  if (issue.createdBy) {
    const since = Timestamp.fromMillis(Date.now() - 10 * 60 * 1000);
    const recent = await db
      .collection("issues")
      .where("createdBy", "==", issue.createdBy)
      .where("createdAt", ">=", since)
      .get();
    if (recent.size > 5) {
      await db.collection("issues").doc(issueId).set(
        {
          flags: {
            rateLimited: true
          }
        },
        { merge: true }
      );
      await addAction(issueId, "RATE_LIMIT_FLAG", { count: recent.size });
    }
  }

  if (issue.location && issue.type) {
    const since = Timestamp.fromMillis(Date.now() - 2 * 60 * 60 * 1000);
    const nearbySnap = await db
      .collection("issues")
      .where("type", "==", issue.type)
      .where("createdAt", ">=", since)
      .get();
    for (const doc of nearbySnap.docs) {
      if (doc.id === issueId) continue;
      const other = doc.data();
      if (!other.location) continue;
      const dist = distanceMeters(issue.location, other.location);
      if (dist <= 50) {
        await db.collection("issues").doc(issueId).set(
          {
            duplicateOf: doc.id
          },
          { merge: true }
        );
        await addAction(issueId, "DUPLICATE_WARNING", { duplicateOf: doc.id, distance: Math.round(dist) });
        break;
      }
    }
  }
});

export const onIssueStatusUpdate = onDocumentUpdated("issues/{issueId}", async (event) => {
  const issueId = event.params.issueId;
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after) return;
  if (before.status === after.status && before.updatedAt?.toMillis() === after.updatedAt?.toMillis()) {
    return;
  }

  const allowed = ALLOWED_TRANSITIONS[before.status] ?? [];
  if (before.status !== after.status && !allowed.includes(after.status)) {
    await addAction(issueId, "INVALID_TRANSITION", { from: before.status, to: after.status });
    await db.collection("issues").doc(issueId).set({ status: before.status }, { merge: true });
    return;
  }

  if (before.flags?.falseReport !== after.flags?.falseReport && after.flags?.falseReport === true) {
    await addAction(issueId, "FALSE_REPORT_MARKED", { by: "OFFICER" });
  }

  if (after.status === "RESOLVED") {
    const evidenceSnap = await db.collection("issues").doc(issueId).collection("evidence").get();
    const types = evidenceSnap.docs.map((doc) => doc.data().type);
    const hasBefore = types.includes("BEFORE");
    const hasAfter = types.includes("AFTER");
    const override = Boolean(after.resolveOverrideNote);

    if (!override && !(hasBefore && hasAfter)) {
      await addAction(issueId, "RESOLVE_BLOCKED", { reason: "Missing before/after evidence" });
      await db.collection("issues").doc(issueId).set({ status: before.status }, { merge: true });
      return;
    }

    await db.collection("issues").doc(issueId).set(
      {
        resolvedAt: Timestamp.now(),
        updatedAt: Timestamp.now()
      },
      { merge: true }
    );
  }

  await addAction(issueId, "STATUS_UPDATED", { from: before.status, to: after.status });
});

export const scheduledSlaCheck = onSchedule("every 5 minutes", async () => {
  const now = Timestamp.now();
  const openSnap = await db
    .collection("issues")
    .where("status", "in", ["NEW", "ACKNOWLEDGED", "IN_PROGRESS", "REOPENED"])
    .get();

  for (const doc of openSnap.docs) {
    const issue = doc.data();
    const issueId = doc.id;
    const ackDueAt = issue.ackDueAt as Timestamp | undefined;
    const resolveDueAt = issue.resolveDueAt as Timestamp | undefined;
    let escalationLevel = issue.escalationLevel ?? 0;

    if (ackDueAt && now.toMillis() > ackDueAt.toMillis() && issue.status === "NEW" && escalationLevel < 1) {
      escalationLevel = 1;
      await db.collection("escalations").doc(`${issueId}_1`).set({
        issueId,
        level: 1,
        createdAt: now,
        reason: "ACK_BREACH"
      });
      await addAction(issueId, "SLA_ESCALATION", { level: 1, reason: "ACK_BREACH" });
    }

    if (resolveDueAt && now.toMillis() > resolveDueAt.toMillis() && escalationLevel < 2) {
      escalationLevel = 2;
      await db.collection("escalations").doc(`${issueId}_2`).set({
        issueId,
        level: 2,
        createdAt: now,
        reason: "RESOLVE_BREACH"
      });
      await addAction(issueId, "SLA_ESCALATION", { level: 2, reason: "RESOLVE_BREACH" });
    }

    if (escalationLevel !== issue.escalationLevel) {
      await db.collection("issues").doc(issueId).set({
        escalationLevel,
        slaBreached: escalationLevel > 0,
        updatedAt: now
      }, { merge: true });
    }
  }
});

export const scheduledWardAggregates = onSchedule("every day 02:00", async () => {
  const wardSnap = await db.collection("wards").get();
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");
  const dateKey = `${yyyy}${mm}${dd}`;

  for (const ward of wardSnap.docs) {
    const wardId = ward.id;
    const wardName = ward.data().name ?? wardId;

    const issuesSnap = await db.collection("issues").where("wardId", "==", wardId).get();
    const issues = issuesSnap.docs.map((doc) => doc.data());
    const openCount = issues.filter((issue) => issue.status !== "RESOLVED").length;
    const resolved = issues.filter((issue) => issue.status === "RESOLVED" && issue.resolvedAt);
    const avgResolutionHours = resolved.length
      ? resolved.reduce((sum, issue) => sum + ((issue.resolvedAt.toMillis() - issue.createdAt.toMillis()) / 3600000), 0) /
        resolved.length
      : 0;
    const slaBreaches = issues.filter((issue) => issue.slaBreached).length;
    const slaBreachRate = issues.length ? slaBreaches / issues.length : 0;

    await db
      .collection("aggregates")
      .doc("wardDaily")
      .collection("entries")
      .doc(`${wardId}_${dateKey}`)
      .set({
        kind: "wardDaily",
        wardId,
        wardName,
        date: dateKey,
        openCount,
        avgResolutionHours: Number(avgResolutionHours.toFixed(2)),
        slaBreachRate,
        weeklyTrend: "flat",
        updatedAt: Timestamp.now()
      });
  }
});

export const awardRewards = onDocumentUpdated("issues/{issueId}", async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after) return;
  if (before.status === after.status) return;
  if (after.status !== "RESOLVED") return;

  const issueId = event.params.issueId;
  const resolvedAt = Timestamp.now();

  if (after.assignedTo) {
    await db.collection("rewards").doc(after.assignedTo).collection("ledger").add({
      type: "WORKER_RESOLUTION",
      issueId,
      points: 10,
      createdAt: resolvedAt
    });
  }

  if (after.createdBy) {
    await db.collection("rewards").doc(after.createdBy).collection("ledger").add({
      type: "CITIZEN_VERIFIED",
      issueId,
      points: 2,
      createdAt: resolvedAt
    });
  }
});

async function storeInbound(source: string, payload: any) {
  const ref = db.collection("integrations").doc("inbound").collection("messages").doc();
  await ref.set({
    source,
    payload,
    createdAt: Timestamp.now()
  });
  return ref.id;
}

async function maybeCreateIssue(payload: any, source: string) {
  if (!payload?.issue) return null;
  const issue = payload.issue;
  const ref = await db.collection("issues").add({
    type: issue.type ?? "OTHER",
    status: "NEW",
    wardId: issue.wardId ?? "UNASSIGNED",
    title: issue.title ?? `${source} issue`,
    description: issue.description ?? "",
    location: issue.location ?? null,
    locationRounded: issue.locationRounded ?? null,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
    createdBy: null,
    anonymous: true,
    source,
    evidenceRequired: false
  });
  await addAction(ref.id, "INTEGRATION_CREATED", { source });
  return ref.id;
}

export const whatsappInbound = onRequest(async (req, res) => {
  const payload = req.body ?? {};
  const messageId = await storeInbound("WHATSAPP", payload);
  const issueId = await maybeCreateIssue(payload, "WHATSAPP");
  res.json({ ok: true, messageId, issueId });
});

export const ivrInbound = onRequest(async (req, res) => {
  const payload = req.body ?? {};
  const messageId = await storeInbound("IVR", payload);
  const issueId = await maybeCreateIssue(payload, "IVR");
  res.json({ ok: true, messageId, issueId });
});

export const alertsInbound = onRequest(async (req, res) => {
  const payload = req.body ?? {};
  const messageId = await storeInbound("ALERT", payload);
  const issueId = await maybeCreateIssue(payload, "ALERT");
  res.json({ ok: true, messageId, issueId });
});
