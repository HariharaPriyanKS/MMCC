"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { AppShell } from "../../components/AppShell";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardBody } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { Stat } from "../../components/ui/Stat";
import {
  listIssueActions,
  listIssueEscalations,
  listIssues,
  listUsersByRole,
  listWards,
  updateIssue,
  type ActionDoc,
  type EscalationDoc,
  type IssueDoc,
  type UserDoc,
  type WardDoc
} from "../../lib/backend";
import { issueTypes, type IssueStatus, type IssueType } from "../../lib/firestore";

const statusOptions: IssueStatus[] = ["NEW", "ACKNOWLEDGED", "IN_PROGRESS", "RESOLVED", "REOPENED"];
const WardHeatmap = dynamic(() => import("../../components/WardHeatmap").then((mod) => mod.WardHeatmap), {
  ssr: false
});

function formatDate(value: any) {
  const date = value?.toDate?.() ?? null;
  if (!date) return "-";
  return new Date(date).toLocaleString();
}

export default function OfficerPage() {
  const [issues, setIssues] = useState<IssueDoc[]>([]);
  const [workers, setWorkers] = useState<UserDoc[]>([]);
  const [wards, setWards] = useState<WardDoc[]>([]);

  const [filterWard, setFilterWard] = useState("");
  const [filterType, setFilterType] = useState<IssueType | "">("");
  const [filterStatus, setFilterStatus] = useState<IssueStatus | "">("");
  const [filterBreach, setFilterBreach] = useState(false);

  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [selectedActions, setSelectedActions] = useState<ActionDoc[]>([]);
  const [selectedEscalations, setSelectedEscalations] = useState<EscalationDoc[]>([]);

  const loadDashboard = async () => {
    const [wardData, workerData, issueData] = await Promise.all([
      listWards(),
      listUsersByRole("WORKER"),
      listIssues()
    ]);
    setWards(wardData);
    setWorkers(workerData);
    setIssues(issueData);
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    if (!selectedIssueId) {
      setSelectedActions([]);
      setSelectedEscalations([]);
      return;
    }
    const loadIssueDetail = async () => {
      const [actions, escalations] = await Promise.all([
        listIssueActions(selectedIssueId),
        listIssueEscalations(selectedIssueId)
      ]);
      setSelectedActions(actions);
      setSelectedEscalations(escalations);
    };
    loadIssueDetail();
  }, [selectedIssueId]);

  const filtered = useMemo(() => {
    return issues.filter((issue) => {
      if (filterWard && issue.wardId !== filterWard) return false;
      if (filterType && issue.type !== filterType) return false;
      if (filterStatus && issue.status !== filterStatus) return false;
      if (filterBreach && !issue.slaBreached) return false;
      return true;
    });
  }, [issues, filterWard, filterType, filterStatus, filterBreach]);

  const exportCsv = () => {
    const rows = [
      ["IssueId", "Ward", "Type", "Status", "AssignedTo", "CreatedAt", "SlaBreached"],
      ...filtered.map((issue) => [
        issue.id,
        issue.wardId,
        issue.type,
        issue.status,
        issue.assignedTo ?? "",
        formatDate(issue.createdAt),
        issue.slaBreached ? "YES" : "NO"
      ])
    ];

    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "mcc-officer-filtered-issues.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const patchIssue = async (issueId: string, patch: Record<string, unknown>) => {
    await updateIssue(issueId, patch);
    await loadDashboard();
    if (selectedIssueId === issueId) {
      const [actions, escalations] = await Promise.all([listIssueActions(issueId), listIssueEscalations(issueId)]);
      setSelectedActions(actions);
      setSelectedEscalations(escalations);
    }
  };

  const heatmapPoints = filtered
    .filter((issue) => issue.locationRounded)
    .map((issue) => ({ lat: issue.locationRounded!.lat, lng: issue.locationRounded!.lng, value: 1 }));

  return (
    <AppShell title="Ward Officer Dashboard" subtitle="Queue triage, assignment, escalation context, and operational exports.">
      <section className="grid gap-4 md:grid-cols-4">
        <Stat label="Open issues" value={issues.filter((item) => item.status !== "RESOLVED").length} />
        <Stat label="SLA breaches" value={issues.filter((item) => item.slaBreached).length} />
        <Stat label="Workers" value={workers.length} />
        <Stat label="Wards" value={wards.length} />
      </section>

      <Card>
        <CardBody>
          <div className="grid gap-3 lg:grid-cols-5">
            <Select value={filterWard} onChange={(event) => setFilterWard(event.target.value)}>
              <option value="">All wards</option>
              {wards.map((ward) => (
                <option key={ward.id} value={ward.id}>
                  {ward.name}
                </option>
              ))}
            </Select>
            <Select value={filterType} onChange={(event) => setFilterType(event.target.value as IssueType | "")}>
              <option value="">All types</option>
              {issueTypes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </Select>
            <Select value={filterStatus} onChange={(event) => setFilterStatus(event.target.value as IssueStatus | "")}>
              <option value="">All status</option>
              {statusOptions.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
            <label className="inline-flex items-center gap-2 rounded-xl border border-[color:var(--stroke)] bg-white/80 px-3 py-2 text-sm">
              <input type="checkbox" checked={filterBreach} onChange={(event) => setFilterBreach(event.target.checked)} />
              Breached SLA only
            </label>
            <Button variant="outline" onClick={exportCsv}>
              Export CSV
            </Button>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <h2 className="section-title">Issue concentration map</h2>
          <p className="section-subtitle">Rendered only from rounded coordinates to keep public location privacy.</p>
          <WardHeatmap points={heatmapPoints} />
        </CardBody>
      </Card>

      <section className="grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
        <div className="grid gap-4">
          {filtered.map((issue) => (
            <Card key={issue.id}>
              <CardBody>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold">{issue.title}</h2>
                  <Badge tone={issue.slaBreached ? "warning" : "neutral"}>{issue.status}</Badge>
                </div>
                <p className="text-sm text-[color:var(--ink-soft)]">
                  Ward: {issue.wardId} | Type: {issue.type} | Escalation level: {issue.escalationLevel ?? 0}
                </p>

                <div className="grid gap-3 md:grid-cols-2">
                  <Select
                    defaultValue={issue.assignedTo ?? ""}
                    onChange={(event) => patchIssue(issue.id, { assignedTo: event.target.value || null })}
                  >
                    <option value="">Assign worker</option>
                    {workers.map((worker) => (
                      <option key={worker.id} value={worker.id}>
                        {worker.name ?? worker.phone ?? worker.id}
                      </option>
                    ))}
                  </Select>
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="outline" onClick={() => patchIssue(issue.id, { status: "ACKNOWLEDGED" })}>
                      Ack
                    </Button>
                    <Button variant="outline" onClick={() => patchIssue(issue.id, { status: "IN_PROGRESS" })}>
                      Progress
                    </Button>
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <Input
                    placeholder="Escalation note"
                    onBlur={(event) => patchIssue(issue.id, { escalationNote: event.target.value })}
                  />
                  <Input
                    placeholder="Override note (for direct resolve)"
                    onBlur={(event) => patchIssue(issue.id, { resolveOverrideNote: event.target.value })}
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => patchIssue(issue.id, { status: "RESOLVED" })}>Resolve</Button>
                  <Button
                    variant="ghost"
                    onClick={() => patchIssue(issue.id, { flags: { ...(issue.flags ?? {}), falseReport: true } })}
                  >
                    Mark false report
                  </Button>
                  <Button variant="outline" onClick={() => setSelectedIssueId(issue.id)}>
                    View timeline
                  </Button>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>

        <Card>
          <CardBody>
            <h2 className="section-title">Escalation timeline</h2>
            <p className="section-subtitle">Choose an issue to inspect actions and escalations.</p>
            {selectedIssueId ? <Badge tone="accent">Issue: {selectedIssueId}</Badge> : null}

            <div>
              <p className="field-label">Actions</p>
              {selectedActions.length ? (
                <ul className="space-y-2 text-sm">
                  {selectedActions.map((item) => (
                    <li key={item.id} className="rounded-lg border border-[color:var(--stroke)] bg-white/80 p-2">
                      <p className="font-semibold">{item.action}</p>
                      <p className="text-xs text-[color:var(--ink-soft)]">{item.role} | {formatDate(item.at)}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-[color:var(--ink-soft)]">No action logs loaded.</p>
              )}
            </div>

            <div>
              <p className="field-label">Escalations</p>
              {selectedEscalations.length ? (
                <ul className="space-y-2 text-sm">
                  {selectedEscalations.map((item) => (
                    <li key={item.id} className="rounded-lg border border-[color:var(--stroke)] bg-white/80 p-2">
                      <p className="font-semibold">Level {item.level}</p>
                      <p className="text-xs text-[color:var(--ink-soft)]">Reason: {item.reason}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-[color:var(--ink-soft)]">No escalations loaded.</p>
              )}
            </div>
          </CardBody>
        </Card>
      </section>
    </AppShell>
  );
}
