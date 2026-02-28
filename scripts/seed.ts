import { initializeApp } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";

const projectId = process.env.FIREBASE_PROJECT_ID || "demo-mcc";

initializeApp({ projectId });

const db = getFirestore();
const wards = [
  { id: "WARD_01", name: "Ward 01 (Sample)", centroid: { lat: 9.93, lng: 78.12 } },
  { id: "WARD_02", name: "Ward 02 (Sample)", centroid: { lat: 9.91, lng: 78.1 } }
];

const issueTypes = ["GARBAGE", "DRAIN_BLOCK", "STREETLIGHT", "POTHOLE", "STRAY_ANIMAL", "OTHER"] as const;
const statuses = ["NEW", "ACKNOWLEDGED", "IN_PROGRESS", "RESOLVED"] as const;

async function seed() {
  console.log("Seeding Firestore...");
  for (const ward of wards) {
    await db.collection("wards").doc(ward.id).set(ward);
  }

  const workers = [
    { id: "worker1", name: "Worker One", phone: "+919900000001", role: "WORKER" },
    { id: "worker2", name: "Worker Two", phone: "+919900000002", role: "WORKER" },
    { id: "worker3", name: "Worker Three", phone: "+919900000003", role: "WORKER" },
    { id: "worker4", name: "Worker Four", phone: "+919900000004", role: "WORKER" }
  ];

  const officers = [
    { id: "officer1", name: "Officer One", email: "officer1@example.com", role: "OFFICER" },
    { id: "officer2", name: "Officer Two", email: "officer2@example.com", role: "OFFICER" }
  ];

  for (const worker of workers) {
    await db.collection("users").doc(worker.id).set({
      name: worker.name,
      phone: worker.phone,
      role: worker.role,
      wardId: wards[0].id
    });
  }

  for (const officer of officers) {
    await db.collection("users").doc(officer.id).set({
      name: officer.name,
      email: officer.email,
      role: officer.role,
      wardId: wards[0].id
    });
  }

  for (const type of issueTypes) {
    await db.collection("slaConfigs").doc(type).set({
      ackHours: 2,
      resolveHours: 24
    });
  }

  const now = Timestamp.now();
  for (let i = 0; i < 20; i += 1) {
    const ward = wards[i % wards.length];
    const type = issueTypes[i % issueTypes.length];
    const status = statuses[i % statuses.length];
    const issueRef = await db.collection("issues").add({
      type,
      status,
      wardId: ward.id,
      title: `${type} issue ${i + 1}`,
      description: "Sample issue for demo purposes.",
      location: {
        lat: ward.centroid.lat + Math.random() * 0.01,
        lng: ward.centroid.lng + Math.random() * 0.01
      },
      locationRounded: {
        lat: Math.round((ward.centroid.lat + Math.random() * 0.01) * 1000) / 1000,
        lng: Math.round((ward.centroid.lng + Math.random() * 0.01) * 1000) / 1000
      },
      createdAt: now,
      updatedAt: now,
      createdBy: null,
      anonymous: true,
      source: "APP"
    });

    await issueRef.collection("actions").add({
      at: now,
      by: null,
      role: "SYSTEM",
      action: "SEED_CREATED"
    });
  }

  await db.collection("assets").doc("BIN_01").set({
    type: "BIN",
    status: "ACTIVE",
    wardId: wards[0].id
  });

  await db
    .collection("aggregates")
    .doc("wardDaily")
    .collection("entries")
    .doc(`${wards[0].id}_20260227`)
    .set({
      kind: "wardDaily",
      wardId: wards[0].id,
      wardName: wards[0].name,
      date: "20260227",
      openCount: 6,
      avgResolutionHours: 8.4,
      slaBreachRate: 0.2,
      weeklyTrend: "down"
    });

  console.log("Seed complete.");
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
