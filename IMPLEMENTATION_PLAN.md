# Madurai Clean City - Implementation Plan (MVP)

## Architecture
- Frontend: Next.js App Router + TypeScript + Tailwind on Vercel
- Auth: Firebase Authentication
  - Citizen/Worker: phone OTP
  - Officer: email/password
- Data: Cloud Firestore
- Storage: Firebase Storage for images/audio
- Backend: Firebase Cloud Functions (SLA escalation, aggregation, abuse checks)

## Security & RBAC
- Custom claims: `role` = `CITIZEN | WORKER | OFFICER`
- Firestore rules enforce:
  - Citizens: create + read own issues; add evidence; reopen
  - Workers: read assigned; update status; upload before/after evidence
  - Officers: full access to ward queues, assignments, analytics
  - Public: read only aggregated metrics (`aggregates/wardDaily/entries/*`)
- Audit logs are immutable (create-only) in `issues/{issueId}/actions`.

## Firestore Schema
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

Note: Firestore collection paths must have odd segments. The spec path `aggregates/wardDaily/{wardId_YYYYMMDD}` is implemented as `aggregates/wardDaily/entries/{wardId_YYYYMMDD}` to preserve the intent while staying valid.

## Cloud Functions
- `onIssueCreate`
  - set `ackDueAt`, `resolveDueAt`
  - create audit log entry
  - duplicate check + rate limit flag
- `onIssueStatusUpdate`
  - validate transitions
  - require before/after evidence for RESOLVED unless officer override
  - append immutable audit log
- `scheduledSlaCheck` (every 5 minutes)
  - detect breaches, write escalations, mark `slaBreached`
- `scheduledWardAggregates` (daily)
  - compute daily ward metrics into aggregates
- `awardRewards`
  - add reward ledger entries on resolved issues
- `whatsappInbound`, `ivrInbound`, `alertsInbound`
  - store raw payloads into integrations collection

## Indexes
- `issues` by `type + createdAt`
- `issues` by `wardId + status`
- `issues` by `assignedTo + status`
- `issues` by `wardId + type + status`

## Hosting Choice
- Web app: Vercel
- Backend: Firebase (Auth, Firestore, Storage, Functions)

## MVP Priorities
- Mobile-first PWA for Citizen + Worker
- Officer dashboard for assignment, escalation, heatmap
- Public metrics from aggregates only
- Low-bandwidth: reduced imagery, rounded coordinates
