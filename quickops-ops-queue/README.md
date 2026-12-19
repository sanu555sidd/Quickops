# QuickOps Ops Queue

Request triage and assignment app. Next.js (App Router) + TypeScript, with a local JSON file as the persistent store.

## Prerequisites
- Node.js 18.17+ (20 LTS recommended) and npm

## Setup and run
```bash
npm install
npm run dev        # http://localhost:3000
```
Production mode: `npm run build && npm start`.

Tests: `npm test`

On first run the app loads `data/seed.json` (agents and requests) and writes `data/store.json`.
All later changes are saved to `data/store.json` and survive restarts. To reset, stop the server and delete `data/store.json`.

## API
| Method | Route | Purpose |
|---|---|---|
| GET | `/api/agents` | List agents |
| GET | `/api/requests` | List requests with assignment and unassigned reason |
| POST | `/api/requests` | Create a request (`title`, `priority`, `skill`, `effortPoints`). 201 on success, 422 with per-field `details` on validation failure, 400 on malformed JSON |
| POST | `/api/assign` | Run assignment. Returns `{ summary: { assignedCount, assignedIds, unassigned: [{id, reason}], unassignedIds } }` |

## Design Notes
**Data model.** `agents`: id, name, skills, capacity. `requests`: id, title, priority, skill, effortPoints, createdAt, `assignedAgentId` (null if unassigned), `unassignedReason` (`no_matching_skill` | `no_capacity` | null). An agent's remaining capacity is not stored; it is derived as capacity minus the effort of all requests assigned to them, so it cannot drift.

**Algorithm.** `lib/assign.ts` is a pure function. It computes remaining capacity from existing assignments, takes only unassigned requests, sorts them by priority, createdAt, then ID (numeric-aware), and for each one filters agents by skill and then by remaining capacity. It picks the agent with the most capacity left after assignment, with ties going to the lowest agent ID. Existing assignments are never touched, so a rerun with no new requests produces identical state.

**Assumptions.**
- Unassigned reasons are recomputed on each run, so a request that was `no_capacity` is retried on later runs.
- New request IDs are `R` + (highest existing number + 1); createdAt is set by the server.
- Titles are trimmed before the 3-120 length check.
- The UI sorts the queue by priority then createdAt for display only.

**Improvement with more time.** Move storage to SQLite with a transaction around the assignment run, so concurrent runs are safe across multiple server processes, and add API-level integration tests.
