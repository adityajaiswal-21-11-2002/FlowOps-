# Multi-Workspace Template and Approval System

Backend-focused implementation using Node.js (TypeScript), PostgreSQL, and React (minimal validation UI).

## Objective

Build a configurable, multi-workspace template and approval platform with:

- strict workspace isolation
- configurable template states/transitions
- approval and delegation support
- concurrency safety and idempotency
- immutable auditability

Frontend is intentionally minimal and exists primarily to validate backend behavior.

## Terminology

- This implementation uses the term `workspace` as the tenant boundary.
- In assignment language, `tenant` and `workspace` are equivalent concepts.

## Tech Stack

### Backend

- Node.js
- TypeScript (`strict: true`)
- PostgreSQL
- Express
- Prisma + SQL (raw SQL where transaction/locking behavior is important)
- Zod for validation

### Frontend

- React
- TypeScript

## Quick Start

### Prerequisites

- Node.js 18+
- PostgreSQL 14+

### 1) Backend (`server`)

```bash
cd server
npm install
npm run prisma:generate
npm run migrate
npm run seed
npm run dev
```

Backend runs at `http://localhost:3000`.

### 2) Frontend (`client`)

```bash
cd client
npm install
npm run dev
```

Frontend runs at `http://localhost:5173` and proxies `/api` to backend.

### Seeded demo credentials

After running `npm run seed` (or `npm run db:reset`), you can sign in with:

- `lead@novaops.io` / `Portal@2026!` (owner in NovaOps Operations)
- `reviewer@novaops.io` / `Portal@2026!` (reviewer in NovaOps Operations)
- `member@novaops.io` / `Portal@2026!` (contributor in NovaOps Operations)
- `observer@novaops.io` / `Portal@2026!` (observer in NovaOps Operations)
- `admin@lumengrid.io` / `Portal@2026!` (owner in LumenGrid Platform)

### Full reset

```bash
cd server
npm run db:reset
```

## Environment Variables (Backend)

Required:

- `DATABASE_URL`
- `JWT_SECRET`

Common:

- `PORT` (default: `3000`)
- `NODE_ENV` (default: `development`)
- `FRONTEND_URL` (default: `http://localhost:5173`)
- `JWT_EXPIRES_IN` (default: `24h`)
- `LOG_LEVEL` (default: `info`)
- `BCRYPT_ROUNDS` (default: `10`)

## Architectural Decisions

- Isolation strategy: shared PostgreSQL schema with strict workspace-scoped access (`workspace_id`) enforced in route guards and data access queries.
- API style: REST with consistent success/error envelopes for predictable frontend integration and easier debugging.
- Validation strategy: Zod schema validation at the boundary (controllers/services) before domain logic.
- Data access strategy: Prisma for many read/query operations, raw SQL for critical transactional/concurrency-sensitive write paths.
- Concurrency strategy: row-level locking (`FOR UPDATE`) plus optimistic locking (`records.version`) to prevent lost updates.
- Idempotency strategy: `idempotency_key` on transition-request creation to avoid duplicate approval requests on retries.
- Audit strategy: append-only `activity_logs` with DB trigger protections preventing update/delete.
- Layering strategy: controllers -> services -> modules/repositories to keep transport, orchestration, and domain/data concerns separated.

## Project Structure

### Backend (`server/src`)

```text
controllers/     HTTP handlers only
services/        orchestration and use-case boundary
repositories/    data access layer (Prisma/SQL)
db/              prisma client + schema + migrations + seed
routes/          route composition
middlewares/     auth/workspace guards + error boundary
dto/             contracts
validators/      zod schemas
modules/         domain modules (templates, records, approvals, audit, etc.)
utils/           pagination, envelopes, permissions, trace helpers
```

### Frontend (`client/src`)

```text
app/             route wiring
components/      shared UI shell/components
hooks/           auth/session hooks
services/        HTTP client + domain APIs
state/           session persistence
pages/           route-level pages
types/           frontend contracts
utils/           UI helpers
```

## API Scope (Minimum Required)

All non-auth endpoints require `Authorization: Bearer <token>`.

### Auth

```text
POST /api/accounts
POST /api/session/login
GET  /api/session/me
```

### Workspace membership and roles

```text
POST   /api/workspaces
GET    /api/workspaces
GET    /api/workspaces/:workspaceId
GET    /api/workspaces/:workspaceId/participants
POST   /api/workspaces/:workspaceId/participants
PATCH  /api/workspaces/:workspaceId/participants/:userId
```

### Template management

```text
POST /api/workspaces/:workspaceId/template-definitions
GET  /api/workspaces/:workspaceId/template-definitions
GET  /api/workspaces/:workspaceId/template-definitions/:templateId
POST /api/workspaces/:workspaceId/template-definitions/:templateId/states
POST /api/workspaces/:workspaceId/template-definitions/:templateId/edges
```

Notes:
- `POST /template-definitions` accepts optional `states[]` and `transitions[]` in the payload.
- The backend validates and persists caller-provided definitions.
- The current frontend keeps a minimal UX and sends a default starter template definition.

### Record lifecycle operations

```text
POST /api/workspaces/:workspaceId/records
GET  /api/workspaces/:workspaceId/records
GET  /api/workspaces/:workspaceId/records/:recordId
POST /api/workspaces/:workspaceId/records/:recordId/record-transitions
```

### Approval actions (including delegation)

```text
GET    /api/workspaces/:workspaceId/reviews
GET    /api/workspaces/:workspaceId/reviews/:reviewId
POST   /api/workspaces/:workspaceId/reviews/:reviewId/decisions
POST   /api/workspaces/:workspaceId/reviews/:reviewId/votes
GET    /api/workspaces/:workspaceId/reviews/delegations/me
POST   /api/workspaces/:workspaceId/reviews/delegations
DELETE /api/workspaces/:workspaceId/reviews/delegations/:delegationId
```

Notes:
- `/decisions` and `/votes` both record reviewer intent and pass through the same strategy resolution logic.
- Final resolution still depends on transition policy (`single`, `all`, `quorum`) and may remain `pending` until thresholds are met.

### Audit log retrieval

```text
GET /api/workspaces/:workspaceId/activity-stream
```

## Response and Error Contract

### Success envelope

```json
{
  "ok": true,
  "payload": {},
  "meta": {}
}
```

### Error envelope

```json
{
  "ok": false,
  "issue": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "traceId": "..."
  }
}
```

## Core Functional Coverage

### 1. Multi-workspace architecture

- Users can belong to multiple workspaces with different roles.
- All reads/writes are workspace-scoped via `workspace_id`.
- Access guard enforces membership and role at route boundary.
- Isolation strategy: shared schema with strict app-level + query-level workspace scoping.

### 2. Template engine

- Templates have states and transitions.
- Transitions support approval requirements and strategies.
- Template definitions are persisted and modifiable via API.
- Invalid definitions rejected (validation at create/update path).
- Invalid runtime transitions rejected.

### 3. Records and approvals

- Records belong to workspace and template.
- Records transition through template states.
- Approval-gated transitions create review requests.
- Delegation supported for vote authority transfer.
- State changes run atomically inside transactions on critical write paths.

### 4. Concurrency and idempotency

- Optimistic locking using `records.version`.
- Row locks (`FOR UPDATE`) on critical transition/approval paths.
- Idempotency key on transition request avoids duplicate approval request creation.
- Critical create/update flows were hardened to keep writes and audit logging in a single DB transaction scope.

### 5. Audit logging

- Meaningful actions are logged (`record`, `template`, `approval`, `delegation`, membership events).
- Audit stream is queryable via API.
- Audit mutability is restricted by DB-level protections (no update/delete behavior).

## Engineering Requirements Status

Mandatory:

- TypeScript strict mode: yes
- Clear separation of concerns: yes
- Input validation: yes (Zod)
- Migrations: yes
- Seed data: yes
- Consistent error handling: yes
- Pagination/filtering: yes
- README with setup + architecture decisions: yes

Expected:

- Transaction safety: yes
- Clean layering: yes
- N+1 awareness: mostly yes (batched lookups and joins where needed)
- Meaningful logging: yes (including trace IDs)

## Submission Requirement Checklist

This section maps the assignment requirements to current implementation status.

- Multi-workspace architecture: implemented
- Workspace membership + per-workspace roles: implemented
- Strict workspace-scoped reads/writes: implemented
- Template states/transitions with validation: implemented
- Approval-required transitions + strategies (`single`, `all`, `quorum`): implemented
- Record lifecycle APIs and runtime transition guards: implemented
- Delegation and conflict-safe voting: implemented
- Concurrency safety (`FOR UPDATE` + optimistic version checks): implemented
- Idempotent transition requests (`idempotency_key`): implemented
- Immutable, queryable audit logs: implemented
- Pagination and filtering across list endpoints: implemented
- DB migrations and seed data: implemented
- Consistent error envelope and trace IDs: implemented
- Minimal React UI for backend validation: implemented
- Optional SLA/escalation rules: not implemented (explicitly out of scope)

## Frontend Validation Coverage

Implemented minimal screens for:

- selecting workspace
- viewing records
- performing transitions
- approving/rejecting review requests
- viewing audit history
- managing delegations

Visual design is not a grading priority; frontend is kept focused and functional.

## Optional Scope

SLA and escalation are intentionally not implemented in this version.

## Known Limitations

- No automated test suite is included yet (manual and build-time verification only).
- SLA breach detection and escalation templates are not implemented (explicitly optional scope).
- Template evolution is additive-focused (create/add states/add transitions); full template version migration tooling is limited.
- Current architecture intentionally uses a hybrid of Prisma and SQL; critical write paths use transaction-scoped SQL for stronger consistency, while many read paths still use Prisma.
- Reviewer assignment is role/delegation based; advanced per-record dynamic assignee rules are limited.

## Production Notes

1. Set `NODE_ENV=production`
2. Set strong `JWT_SECRET`
3. Configure secure `DATABASE_URL`
4. Build and run:
   - `cd server && npm run build && npm start`
   - `cd client && npm run build`
5. Deploy behind reverse proxy / HTTPS / rate limiting

