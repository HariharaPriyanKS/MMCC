"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "../../components/AppShell";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardBody } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { useAuth } from "../../lib/auth";
import { listWorkerIssues, updateIssue, uploadIssueEvidence, type IssueDoc } from "../../lib/backend";
import { enqueueOffline, flushOffline } from "../../lib/offlineQueue";

const outcomes = ["CLEANED", "COLLECTED", "NO_ACTION", "ESCALATE"];

export default function WorkerPage() {
  const { user, role } = useAuth();
  const [tasks, setTasks] = useState<IssueDoc[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [online, setOnline] = useState(true);

  const activeTasks = useMemo(() => tasks.filter((task) => task.status !== "RESOLVED"), [tasks]);

  const loadTasks = useCallback(async () => {
    if (!user) return;
    const loaded = await listWorkerIssues(user.uid);
    setTasks(loaded);
  }, [user]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    const sync = async () => {
      const isOnline = navigator.onLine;
      setOnline(isOnline);
      if (!isOnline) return;
      await flushOffline(async (task) => {
        await updateIssue(String(task.payload.issueId), task.payload.patch as Record<string, unknown>);
      });
      await loadTasks();
    };

    sync().catch(() => null);
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, [loadTasks]);

  const patchIssue = async (issueId: string, patch: Record<string, unknown>) => {
    if (!navigator.onLine) {
      await enqueueOffline({
        id: `${issueId}-${Date.now()}`,
        payload: { issueId, patch },
        createdAt: Date.now()
      });
      setStatus("Saved offline. Sync will retry automatically.");
      return;
    }
    await updateIssue(issueId, patch);
    await loadTasks();
  };

  const addEvidence = async (issueId: string, file: File, type: "BEFORE" | "AFTER") => {
    await uploadIssueEvidence(issueId, file, type);
    setStatus(`${type} evidence uploaded.`);
  };

  return (
    <AppShell title="Worker Task Board" subtitle="Assigned queues, field evidence capture, and offline-safe updates.">
      <section className="grid gap-4 md:grid-cols-3">
        <div className="metric">
          <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--ink-soft)]">Assigned</p>
          <p className="metric-value">{tasks.length}</p>
        </div>
        <div className="metric">
          <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--ink-soft)]">Active</p>
          <p className="metric-value">{activeTasks.length}</p>
        </div>
        <div className="metric">
          <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--ink-soft)]">Sync state</p>
          <p className="metric-value">{online ? "Online" : "Offline"}</p>
        </div>
      </section>

      {role && role !== "WORKER" ? (
        <Badge tone="warning">Signed in role is {role}. Worker actions may be blocked by rules.</Badge>
      ) : null}

      <section className="grid gap-4">
        {tasks.map((task) => (
          <Card key={task.id}>
            <CardBody>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">{task.title}</h2>
                <Badge tone="neutral">{task.status}</Badge>
              </div>

              <p className="text-sm text-[color:var(--ink-soft)]">Ward: {task.wardId} | Type: {task.type}</p>

              <div className="grid gap-3 md:grid-cols-3">
                <Button variant="outline" onClick={() => patchIssue(task.id, { status: "ACKNOWLEDGED" })}>
                  Acknowledge
                </Button>
                <Button variant="outline" onClick={() => patchIssue(task.id, { status: "IN_PROGRESS" })}>
                  Start task
                </Button>
                <Button onClick={() => patchIssue(task.id, { status: "RESOLVED" })}>Close task</Button>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <label className="field-label">Before photo</label>
                  <Input
                    type="file"
                    accept="image/*"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) addEvidence(task.id, file, "BEFORE");
                    }}
                  />
                </div>
                <div>
                  <label className="field-label">After photo</label>
                  <Input
                    type="file"
                    accept="image/*"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) addEvidence(task.id, file, "AFTER");
                    }}
                  />
                </div>
              </div>

              <div>
                <label className="field-label">Outcome code</label>
                <Select
                  defaultValue={String(task.outcome ?? outcomes[0])}
                  onChange={(event) => patchIssue(task.id, { outcome: event.target.value })}
                >
                  {outcomes.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </Select>
              </div>
            </CardBody>
          </Card>
        ))}
      </section>
      {status ? <p className="text-sm text-[color:var(--ink-soft)]">{status}</p> : null}
    </AppShell>
  );
}
