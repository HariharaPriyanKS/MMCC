"use client";

import { openDB } from "idb";

type OfflineTask = {
  id: string;
  payload: Record<string, unknown>;
  createdAt: number;
};

const DB_NAME = "mcc-offline";
const STORE = "queue";

async function db() {
  return openDB(DB_NAME, 1, {
    upgrade(database) {
      if (!database.objectStoreNames.contains(STORE)) {
        database.createObjectStore(STORE, { keyPath: "id" });
      }
    }
  });
}

export async function enqueueOffline(task: OfflineTask) {
  const database = await db();
  await database.put(STORE, task);
}

export async function flushOffline(handler: (task: OfflineTask) => Promise<void>) {
  const database = await db();
  const all = await database.getAll(STORE);
  for (const task of all) {
    await handler(task);
    await database.delete(STORE, task.id);
  }
}
