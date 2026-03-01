# Madurai Clean City (Firebase-only MVP)

## Stack
- Next.js (App Router) + TypeScript + Tailwind
- Firebase Auth (Phone OTP + Email/Password)
- Cloud Firestore + Storage
- Cloud Functions (SLA, aggregation, abuse checks)
- Hosting: Vercel for web, Firebase for backend

## Local Setup
1. Install dependencies
   - `pnpm install`
   - `cd functions && pnpm install`

2. Create `.env.local`
```
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=demo-mcc.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-mcc
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=demo-mcc.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=1234567890
NEXT_PUBLIC_FIREBASE_APP_ID=1:1234567890:web:demo
NEXT_PUBLIC_USE_EMULATORS=true
NEXT_PUBLIC_FIREBASE_EMULATOR_HOST=127.0.0.1
NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_PORT=19190
NEXT_PUBLIC_FIREBASE_FIRESTORE_EMULATOR_PORT=18180
NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_PORT=19299
```

For emulator-only local dev, the demo values above are enough.

3. Start emulators
- `pnpm firebase:emulators`
- This now auto-cleans stale emulator processes on configured ports before startup.

4. Seed demo data
- `pnpm emulators:seed`
- Optional in PowerShell if needed: `$env:FIREBASE_PROJECT_ID="demo-mcc"`

5. Run web app
- `pnpm dev`

## Demo Logins
- Officer (email/password): create via emulator UI, then set claims:
  - `pnpm set-claims <uid> OFFICER`
- Workers (phone OTP): create via emulator UI or phone flow, then set claims:
  - `pnpm set-claims <uid> WORKER`
- Citizens (phone OTP): set claims:
  - `pnpm set-claims <uid> CITIZEN`

## Core Flows
- Citizen
  - Report issue with photo/voice
  - Track status + action timeline
  - Add evidence
  - Reopen within 48 hours
- Worker
  - Assigned tasks + status updates
  - Before/after evidence upload
  - Offline queue in IndexedDB
- Officer
  - Filter queues and assign workers
  - Heatmap with rounded coordinates
  - Export CSV
- Public
  - Aggregated ward scorecards only

## Firebase Collections
- `wards/{wardId}`
- `users/{userId}`
- `issues/{issueId}`
- `issues/{issueId}/evidence/{evidenceId}`
- `issues/{issueId}/actions/{actionId}` (immutable)
- `slaConfigs/{issueType}`
- `escalations/{issueId}_{level}`
- `assets/{assetId}`
- `rewards/{userId}/ledger/{entryId}`
- `aggregates/wardDaily/entries/{wardId_YYYYMMDD}`
- `integrations/inbound/messages/{messageId}`

Note: The spec path `aggregates/wardDaily/{wardId_YYYYMMDD}` is implemented as `aggregates/wardDaily/entries/{wardId_YYYYMMDD}` because Firestore requires collection paths with odd segments. This preserves the same semantics.

## Security Rules
- Enforced in `firestore.rules` and `storage.rules`
- Uses Firebase Custom Claims for RBAC
- Audit logs are create-only

## UI Baseline
- UI components follow a Stitch-inspired baseline (`components/ui/*` and `stitch-*` utility classes).

## Emulators
Configured in `firebase.json` for Auth, Firestore, Functions, Storage, and Emulator UI.
Project is pinned to `demo-mcc` via `.firebaserc` and package scripts.
If ports get blocked by stale processes, run `pnpm emulators:clean`.

## Hosting
- Web: Vercel (deploy Next.js)
- Backend: Firebase (Auth, Firestore, Storage, Functions)

## TODOs for Production
- Replace sample wards with official ward data
- Add verified device-based rate limits
- Validate geolocation with trusted map provider
- Add notification channels (SMS/WhatsApp)


