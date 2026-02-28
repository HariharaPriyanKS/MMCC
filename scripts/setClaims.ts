import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const projectId = process.env.FIREBASE_PROJECT_ID || "demo-mcc";
initializeApp({ projectId });

const uid = process.argv[2];
const role = process.argv[3];

if (!uid || !role) {
  console.error("Usage: pnpm tsx scripts/setClaims.ts <uid> <ROLE>");
  process.exit(1);
}

const auth = getAuth();

auth
  .setCustomUserClaims(uid, { role })
  .then(() => {
    console.log(`Set role ${role} on ${uid}`);
    process.exit(0);
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
