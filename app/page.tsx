import { AppShell } from "../components/AppShell";
import { Card, CardBody } from "../components/ui/Card";
import { Button } from "../components/ui/Button";

const modules = [
  {
    title: "Citizen PWA",
    description: "Tamil-first reporting wizard with evidence upload, duplicate hinting, and reopen support.",
    href: "/citizen"
  },
  {
    title: "Worker PWA",
    description: "Assigned task board with before/after evidence and offline retry queue.",
    href: "/worker"
  },
  {
    title: "Officer Dashboard",
    description: "Queue filters, assignment controls, SLA context, and CSV export.",
    href: "/officer"
  },
  {
    title: "Public Transparency",
    description: "Privacy-safe ward metrics from aggregate-only Firestore documents.",
    href: "/public"
  }
];

export default function Home() {
  return (
    <AppShell
      title="Clean city operations cockpit"
      subtitle="One Firebase-only stack for citizens, field workers, and ward officers."
    >
      <section className="grid gap-4 md:grid-cols-2">
        {modules.map((item) => (
          <Card key={item.title}>
            <CardBody>
              <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--ink-soft)]">Module</p>
              <h2 className="mt-2 text-xl font-semibold">{item.title}</h2>
              <p className="mt-2 text-sm text-[color:var(--ink-soft)]">{item.description}</p>
              <Button className="mt-4" href={item.href}>
                Open module
              </Button>
            </CardBody>
          </Card>
        ))}
      </section>
    </AppShell>
  );
}
