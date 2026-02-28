"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell } from "../../components/AppShell";
import { Badge } from "../../components/ui/Badge";
import { Card, CardBody } from "../../components/ui/Card";
import { Stat } from "../../components/ui/Stat";
import { listWardAggregates, type AggregateDoc } from "../../lib/backend";

export default function PublicPage() {
  const [rows, setRows] = useState<AggregateDoc[]>([]);

  useEffect(() => {
    const load = async () => {
      const data = await listWardAggregates();
      setRows(data);
    };
    load();
  }, []);

  const summary = useMemo(() => {
    const wardCards = rows.length;
    const openCount = rows.reduce((sum, row) => sum + (row.openCount ?? 0), 0);
    const avgResolution = wardCards
      ? rows.reduce((sum, row) => sum + (row.avgResolutionHours ?? 0), 0) / wardCards
      : 0;
    const avgBreachRate = wardCards
      ? rows.reduce((sum, row) => sum + (row.slaBreachRate ?? 0), 0) / wardCards
      : 0;
    return { wardCards, openCount, avgResolution, avgBreachRate };
  }, [rows]);

  return (
    <AppShell
      title="Public Transparency Board"
      subtitle="Only aggregate-safe ward metrics are exposed. No personal data or exact pins."
    >
      <section className="grid gap-4 md:grid-cols-4">
        <Stat label="Ward scorecards" value={summary.wardCards} />
        <Stat label="Open issues" value={summary.openCount} />
        <Stat label="Avg resolution (hrs)" value={summary.avgResolution.toFixed(1)} />
        <Stat label="Avg SLA breach" value={`${Math.round(summary.avgBreachRate * 100)}%`} />
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        {rows.map((row) => (
          <Card key={row.id}>
            <CardBody>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">{row.wardName}</h2>
                <Badge tone="neutral">{row.date}</Badge>
              </div>
              <p className="text-sm text-[color:var(--ink-soft)]">Open issues: {row.openCount}</p>
              <p className="text-sm text-[color:var(--ink-soft)]">Avg resolution: {row.avgResolutionHours} hours</p>
              <p className="text-sm text-[color:var(--ink-soft)]">SLA breach rate: {Math.round(row.slaBreachRate * 100)}%</p>
              <p className="text-sm text-[color:var(--ink-soft)]">Weekly trend: {row.weeklyTrend ?? "flat"}</p>
            </CardBody>
          </Card>
        ))}
      </section>
    </AppShell>
  );
}
