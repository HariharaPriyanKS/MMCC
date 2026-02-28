import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where
} from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { auth, db, storage } from "./firebaseClient";
import { distanceMeters, roundCoords } from "./geo";
import { stripExif } from "./image";
import type { IssueStatus, IssueType } from "./firestore";

export type WardDoc = {
  id: string;
  name: string;
  centroid: { lat: number; lng: number };
};

export type UserDoc = {
  id: string;
  name?: string;
  phone?: string;
  email?: string;
  role: "CITIZEN" | "WORKER" | "OFFICER" | "PUBLIC";
  wardId?: string;
};

export type IssueDoc = {
  id: string;
  title: string;
  description?: string;
  wardId: string;
  type: IssueType;
  status: IssueStatus;
  createdAt?: any;
  updatedAt?: any;
  assignedTo?: string | null;
  location?: { lat: number; lng: number; landmark?: string };
  locationRounded?: { lat: number; lng: number };
  anonymous?: boolean;
  createdBy?: string | null;
  source?: string;
  outcome?: string;
  slaBreached?: boolean;
  escalationLevel?: number;
  flags?: Record<string, unknown>;
};

export type ActionDoc = {
  id: string;
  action: string;
  role: string;
  at?: any;
  meta?: Record<string, unknown>;
};

export type AggregateDoc = {
  id: string;
  kind: "wardDaily";
  wardId: string;
  wardName: string;
  date: string;
  openCount: number;
  avgResolutionHours: number;
  slaBreachRate: number;
  weeklyTrend?: string;
};

export type EscalationDoc = {
  id: string;
  issueId: string;
  level: number;
  reason: string;
  createdAt?: any;
};

export async function listWards(): Promise<WardDoc[]> {
  const snapshot = await getDocs(collection(db, "wards"));
  return snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as Omit<WardDoc, "id">) }));
}

export async function listUsersByRole(role: UserDoc["role"]): Promise<UserDoc[]> {
  const snapshot = await getDocs(query(collection(db, "users"), where("role", "==", role)));
  return snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as Omit<UserDoc, "id">) }));
}

export async function listIssues(): Promise<IssueDoc[]> {
  const snapshot = await getDocs(collection(db, "issues"));
  return snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as Omit<IssueDoc, "id">) }));
}

export async function listWorkerIssues(workerId: string): Promise<IssueDoc[]> {
  const snapshot = await getDocs(query(collection(db, "issues"), where("assignedTo", "==", workerId)));
  return snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as Omit<IssueDoc, "id">) }));
}

export async function getIssue(issueId: string): Promise<IssueDoc | null> {
  const snapshot = await getDoc(doc(db, "issues", issueId));
  if (!snapshot.exists()) return null;
  return { id: snapshot.id, ...(snapshot.data() as Omit<IssueDoc, "id">) };
}

export async function listIssueActions(issueId: string): Promise<ActionDoc[]> {
  const snapshot = await getDocs(query(collection(db, "issues", issueId, "actions"), limit(20)));
  return snapshot.docs
    .map((item) => ({ id: item.id, ...(item.data() as Omit<ActionDoc, "id">) }))
    .sort((a, b) => (b.at?.toMillis?.() ?? 0) - (a.at?.toMillis?.() ?? 0));
}

export async function listIssueEscalations(issueId: string): Promise<EscalationDoc[]> {
  const snapshot = await getDocs(query(collection(db, "escalations"), where("issueId", "==", issueId)));
  return snapshot.docs
    .map((item) => ({ id: item.id, ...(item.data() as Omit<EscalationDoc, "id">) }))
    .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
}

export async function listWardAggregates(): Promise<AggregateDoc[]> {
  const snapshot = await getDocs(collection(db, "aggregates", "wardDaily", "entries"));
  return snapshot.docs
    .map((item) => ({ id: item.id, ...(item.data() as Omit<AggregateDoc, "id">) }))
    .filter((item) => item.kind === "wardDaily");
}

export async function findDuplicate(type: IssueType, coords: { lat: number; lng: number }) {
  const since = Timestamp.fromMillis(Date.now() - 2 * 60 * 60 * 1000);
  const duplicateQuery = query(
    collection(db, "issues"),
    where("type", "==", type),
    where("createdAt", ">=", since),
    limit(30)
  );
  const snapshot = await getDocs(duplicateQuery);
  for (const item of snapshot.docs) {
    const data = item.data() as { location?: { lat: number; lng: number } };
    if (!data.location) continue;
    const meters = distanceMeters(coords, data.location);
    if (meters <= 50) {
      return { id: item.id, meters: Math.round(meters) };
    }
  }
  return null;
}

export async function createCitizenIssue(input: {
  type: IssueType;
  wardId: string;
  title: string;
  description: string;
  location: { lat: number; lng: number; landmark?: string };
  anonymous: boolean;
  evidenceRequired: boolean;
}) {
  const issueRef = await addDoc(collection(db, "issues"), {
    type: input.type,
    status: "NEW",
    wardId: input.wardId,
    title: input.title,
    description: input.description,
    location: input.location,
    locationRounded: roundCoords(input.location, 3),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: input.anonymous ? null : auth.currentUser?.uid ?? null,
    anonymous: input.anonymous,
    source: "APP",
    evidenceRequired: input.evidenceRequired
  });
  return issueRef.id;
}

export async function updateIssue(issueId: string, patch: Record<string, unknown>) {
  await updateDoc(doc(db, "issues", issueId), {
    ...patch,
    updatedAt: serverTimestamp()
  });
}

export async function uploadIssueEvidence(issueId: string, file: File, type: string) {
  const key = `${type.toLowerCase()}-${Date.now()}`;
  const storeRef = ref(storage, `issues/${issueId}/${key}`);
  const payload = file.type.startsWith("image/") ? await stripExif(file) : file;
  await uploadBytes(storeRef, payload);
  const url = await getDownloadURL(storeRef);
  await addDoc(collection(db, "issues", issueId, "evidence"), {
    type,
    url,
    createdAt: serverTimestamp(),
    createdBy: auth.currentUser?.uid ?? null
  });
  return url;
}
