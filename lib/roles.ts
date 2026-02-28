export type Role = "CITIZEN" | "WORKER" | "OFFICER" | "PUBLIC";

export const roleLabels: Record<Role, string> = {
  CITIZEN: "Citizen",
  WORKER: "Worker",
  OFFICER: "Ward Officer",
  PUBLIC: "Public"
};

export function hasRole(claims: Record<string, unknown> | undefined, role: Role) {
  return Boolean(claims?.role === role || (Array.isArray(claims?.roles) && (claims?.roles as string[]).includes(role)));
}
