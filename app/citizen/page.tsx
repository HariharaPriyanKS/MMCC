"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Timestamp } from "firebase/firestore";
import { AppShell } from "../../components/AppShell";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardBody } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { Textarea } from "../../components/ui/Textarea";
import { Toggle } from "../../components/ui/Toggle";
import {
  createCitizenIssue,
  findDuplicate,
  getIssue,
  listIssueActions,
  listIssueEscalations,
  listWards,
  updateIssue,
  uploadIssueEvidence,
  type ActionDoc,
  type EscalationDoc,
  type IssueDoc,
  type WardDoc
} from "../../lib/backend";
import { issueTypes, type IssueType } from "../../lib/firestore";
import { distanceMeters } from "../../lib/geo";
import { copy, type Locale } from "../../lib/i18n";

const DEFAULT_CENTER = { lat: 9.9252, lng: 78.1198 };
const MapPicker = dynamic(() => import("../../components/MapPicker").then((mod) => mod.MapPicker), { ssr: false });

function formatDate(input: any) {
  const date = input?.toDate?.() ?? null;
  if (!date) return "-";
  return new Date(date).toLocaleString();
}

export default function CitizenPage() {
  const [locale, setLocale] = useState<Locale>("ta");
  const t = copy[locale];

  const [wards, setWards] = useState<WardDoc[]>([]);
  const [wardId, setWardId] = useState("");
  const [autoWard, setAutoWard] = useState(true);

  const [issueType, setIssueType] = useState<IssueType>("GARBAGE");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [landmark, setLandmark] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [coords, setCoords] = useState(DEFAULT_CENTER);
  const [photo, setPhoto] = useState<File | null>(null);
  const [voice, setVoice] = useState<File | null>(null);

  const [duplicateHint, setDuplicateHint] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const [trackId, setTrackId] = useState("");
  const [trackedIssue, setTrackedIssue] = useState<IssueDoc | null>(null);
  const [actions, setActions] = useState<ActionDoc[]>([]);
  const [escalations, setEscalations] = useState<EscalationDoc[]>([]);
  const [reopenReason, setReopenReason] = useState("");

  const abuseProne = useMemo(() => issueTypes.find((item) => item.id === issueType)?.abuseProne === true, [issueType]);

  useEffect(() => {
    const run = async () => {
      const loaded = await listWards();
      setWards(loaded);
      if (!wardId && loaded.length) {
        setWardId(loaded[0].id);
      }
    };
    run();
  }, [wardId]);

  useEffect(() => {
    if (!autoWard || wards.length === 0) return;
    const nearest = wards.reduce((closest, ward) => {
      const meters = distanceMeters(coords, ward.centroid);
      if (!closest || meters < closest.meters) {
        return { id: ward.id, meters };
      }
      return closest;
    }, null as null | { id: string; meters: number });
    if (nearest) setWardId(nearest.id);
  }, [autoWard, wards, coords]);

  useEffect(() => {
    const run = async () => {
      const duplicate = await findDuplicate(issueType, coords);
      setDuplicateHint(duplicate ? `Possible duplicate: ${duplicate.id} (${duplicate.meters}m)` : null);
    };
    run();
  }, [issueType, coords]);

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setStatus("GPS not available.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({ lat: position.coords.latitude, lng: position.coords.longitude });
      },
      () => setStatus("Could not access device location."),
      { enableHighAccuracy: true }
    );
  };

  const submitIssue = async () => {
    setStatus(null);
    if (!wardId) {
      setStatus("Choose ward.");
      return;
    }
    if (abuseProne && !photo && !voice) {
      setStatus("Evidence is required for this issue type.");
      return;
    }

    const throttleKey = "mcc:lastCitizenReportAt";
    const lastAt = Number(localStorage.getItem(throttleKey) ?? 0);
    if (Date.now() - lastAt < 3 * 60 * 1000) {
      setStatus("Rate limit: wait before creating another issue.");
      return;
    }

    try {
      const issueId = await createCitizenIssue({
        type: issueType,
        wardId,
        title: title.trim() || `${issueType} issue`,
        description,
        location: { ...coords, landmark },
        anonymous,
        evidenceRequired: abuseProne
      });

      if (photo) {
        await uploadIssueEvidence(issueId, photo, "PHOTO");
      }
      if (voice) {
        await uploadIssueEvidence(issueId, voice, "AUDIO");
      }

      localStorage.setItem(throttleKey, String(Date.now()));
      setStatus(`Issue created: ${issueId}`);
      setTrackId(issueId);
      setTitle("");
      setDescription("");
      setLandmark("");
      setPhoto(null);
      setVoice(null);
    } catch (error: any) {
      setStatus(error?.message ?? "Issue creation failed.");
    }
  };

  const loadIssue = async () => {
    setStatus(null);
    if (!trackId) return;
    const issue = await getIssue(trackId);
    if (!issue) {
      setTrackedIssue(null);
      setActions([]);
      setEscalations([]);
      setStatus("Issue not found.");
      return;
    }
    const [timeline, issueEscalations] = await Promise.all([listIssueActions(trackId), listIssueEscalations(trackId)]);
    setTrackedIssue(issue);
    setActions(timeline);
    setEscalations(issueEscalations);
  };

  const attachEvidence = async (file: File) => {
    if (!trackedIssue) return;
    await uploadIssueEvidence(trackedIssue.id, file, file.type.startsWith("audio") ? "AUDIO" : "PHOTO");
    setStatus("Evidence added.");
    await loadIssue();
  };

  const reopenIssue = async () => {
    if (!trackedIssue) return;
    const latest = trackedIssue.updatedAt?.toDate?.() ?? new Date(0);
    if (Date.now() - latest.getTime() > 48 * 60 * 60 * 1000) {
      setStatus("Reopen window expired (48h).");
      return;
    }
    await updateIssue(trackedIssue.id, {
      status: "REOPENED",
      reopenReason,
      reopenedAt: Timestamp.now()
    });
    setStatus("Issue reopened.");
    await loadIssue();
  };

  return (
    <AppShell title={t.reportIssue} subtitle="Tamil-first citizen flow with low-bandwidth evidence capture.">
      <section className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <Card>
          <CardBody>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="section-title">Report wizard</h2>
                <p className="section-subtitle">Type, location, evidence, then submit.</p>
              </div>
              <Button variant="outline" onClick={() => setLocale(locale === "ta" ? "en" : "ta")}>
                {locale === "ta" ? "English" : copy.ta.tamilLabel}
              </Button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="field-label">{t.issueType}</label>
                <Select value={issueType} onChange={(event) => setIssueType(event.target.value as IssueType)}>
                  {issueTypes.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.icon} {item.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="field-label">{t.ward}</label>
                <Select value={wardId} onChange={(event) => setWardId(event.target.value)}>
                  {wards.map((ward) => (
                    <option key={ward.id} value={ward.id}>
                      {ward.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <label className="mt-1 inline-flex items-center gap-2 text-sm">
              <Toggle checked={autoWard} onChange={(event) => setAutoWard(event.target.checked)} />
              Auto-select nearest ward centroid
            </label>

            <div>
              <label className="field-label">Title</label>
              <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Short summary" />
            </div>

            <div>
              <label className="field-label">Description</label>
              <Textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Add details for field team" />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="field-label mb-0">{t.location}</label>
                <Button variant="ghost" onClick={requestLocation}>
                  Use GPS
                </Button>
              </div>
              <MapPicker value={coords} onChange={setCoords} />
              <Input className="mt-2" value={landmark} onChange={(event) => setLandmark(event.target.value)} placeholder="Landmark" />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="field-label">Photo</label>
                <Input type="file" accept="image/*" onChange={(event) => setPhoto(event.target.files?.[0] ?? null)} />
              </div>
              <div>
                <label className="field-label">Voice</label>
                <Input type="file" accept="audio/*" onChange={(event) => setVoice(event.target.files?.[0] ?? null)} />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-sm">
              <Toggle checked={anonymous} onChange={(event) => setAnonymous(event.target.checked)} />
              Report anonymously
            </label>

            <div className="flex flex-wrap gap-2">
              {duplicateHint ? <Badge tone="warning">{duplicateHint}</Badge> : null}
              {abuseProne ? <Badge tone="warning">Evidence required for this type.</Badge> : null}
            </div>

            <Button onClick={submitIssue}>{t.submit}</Button>
            {status ? <p className="text-sm text-[color:var(--ink-soft)]">{status}</p> : null}
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <h2 className="section-title">Track ticket</h2>
            <p className="section-subtitle">Load issue timeline, attach more evidence, or reopen.</p>

            <div className="flex gap-2">
              <Input value={trackId} onChange={(event) => setTrackId(event.target.value)} placeholder="Issue ID" />
              <Button variant="outline" onClick={loadIssue}>
                Load
              </Button>
            </div>

            {trackedIssue ? (
              <>
                <div className="space-y-2 rounded-xl border border-[color:var(--stroke)] bg-white/70 p-3">
                  <p className="text-sm font-semibold">{trackedIssue.title}</p>
                  <Badge tone="neutral">Status: {trackedIssue.status}</Badge>
                  <p className="text-xs text-[color:var(--ink-soft)]">Updated: {formatDate(trackedIssue.updatedAt)}</p>
                </div>

                <div>
                  <label className="field-label">Add more evidence</label>
                  <Input
                    type="file"
                    accept="image/*,audio/*"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) attachEvidence(file);
                    }}
                  />
                </div>

                <div>
                  <label className="field-label">Reopen reason (within 48h)</label>
                  <Textarea rows={2} value={reopenReason} onChange={(event) => setReopenReason(event.target.value)} />
                  <Button className="mt-2" variant="outline" onClick={reopenIssue}>
                    Reopen ticket
                  </Button>
                </div>

                <div>
                  <p className="field-label">Actions</p>
                  <ul className="space-y-2 text-sm">
                    {actions.map((item) => (
                      <li key={item.id} className="rounded-lg border border-[color:var(--stroke)] bg-white/70 p-2">
                        <p className="font-semibold">{item.action}</p>
                        <p className="text-xs text-[color:var(--ink-soft)]">{item.role} - {formatDate(item.at)}</p>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="field-label">Escalations</p>
                  {escalations.length ? (
                    <ul className="space-y-2 text-sm">
                      {escalations.map((item) => (
                        <li key={item.id} className="rounded-lg border border-[color:var(--stroke)] bg-white/70 p-2">
                          <p className="font-semibold">Level {item.level}</p>
                          <p className="text-xs text-[color:var(--ink-soft)]">{item.reason}</p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-[color:var(--ink-soft)]">No escalations yet.</p>
                  )}
                </div>
              </>
            ) : (
              <p className="text-sm text-[color:var(--ink-soft)]">No issue loaded.</p>
            )}
          </CardBody>
        </Card>
      </section>
    </AppShell>
  );
}
