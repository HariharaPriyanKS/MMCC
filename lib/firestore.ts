import { Timestamp } from "firebase/firestore";

export type IssueStatus = "NEW" | "ACKNOWLEDGED" | "IN_PROGRESS" | "RESOLVED" | "REOPENED";
export type IssueSource = "APP" | "ALERT" | "WHATSAPP" | "IVR";

export type IssueType =
  | "GARBAGE"
  | "DRAIN_BLOCK"
  | "STREETLIGHT"
  | "POTHOLE"
  | "STRAY_ANIMAL"
  | "OTHER";

export const issueTypes: { id: IssueType; label: string; icon: string; abuseProne?: boolean }[] = [
  { id: "GARBAGE", label: "Garbage", icon: "G" },
  { id: "DRAIN_BLOCK", label: "Drain Block", icon: "D" },
  { id: "STREETLIGHT", label: "Streetlight", icon: "S" },
  { id: "POTHOLE", label: "Pothole", icon: "P" },
  { id: "STRAY_ANIMAL", label: "Stray Animal", icon: "A", abuseProne: true },
  { id: "OTHER", label: "Other", icon: "O", abuseProne: true }
];

export type Issue = {
  id?: string;
  type: IssueType;
  status: IssueStatus;
  wardId: string;
  title: string;
  description?: string;
  location: { lat: number; lng: number; landmark?: string };
  locationRounded?: { lat: number; lng: number };
  createdAt: Timestamp;
  updatedAt: Timestamp;
  createdBy?: string | null;
  anonymous: boolean;
  source: IssueSource;
  ackDueAt?: Timestamp;
  resolveDueAt?: Timestamp;
  assignedTo?: string | null;
  lastActionAt?: Timestamp;
  evidenceRequired?: boolean;
  flags?: {
    rateLimited?: boolean;
    falseReport?: boolean;
    needsEvidence?: boolean;
  };
};

export type ActionLog = {
  at: Timestamp;
  by: string | null;
  role: string;
  action: string;
  meta?: Record<string, unknown>;
};

export const statusOrder: IssueStatus[] = ["NEW", "ACKNOWLEDGED", "IN_PROGRESS", "RESOLVED", "REOPENED"];
