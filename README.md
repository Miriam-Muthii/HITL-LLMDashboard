# HITL Agentic AI — Human-in-the-Loop Review System

A full-stack system for supervising AI agent outputs before they're passed downstream. When an AI agent produces an output that a safety model flags as low-confidence, a human reviewer is put in the loop — they can approve, reject, or edit the output from a purpose-built dashboard.

---

## What problem does this solve?

Agentic AI systems run autonomously, but not every output should be trusted blindly. This project adds a **Human-in-the-Loop (HITL) checkpoint** to the pipeline: a structured pause where a reviewer can inspect what the agent produced, see its confidence scores, and decide what happens next — before anything reaches production.

---

## System overview

```
┌─────────────────────────────────────────────────────┐
│                   CrewAI Agents                     │
│  Researcher → Reviewer (→ Planner in Phase 2)       │
└──────────────────────┬──────────────────────────────┘
                       │ task output + Guardian score
                       ▼
┌─────────────────────────────────────────────────────┐
│              Redis Streams pipeline                 │
│  hitl:tasks stream  ←→  hitl:results stream         │
│  HITL pause key: hitl:pause:<task_id>               │
└──────────────────────┬──────────────────────────────┘
                       │ REST API (FastAPI)
                       ▼
┌─────────────────────────────────────────────────────┐
│           Angular HITL Dashboard (frontend)         │
│  Review queue · Diff viewer · Guardian scores       │
│  Approve / Reject / Edit · Grafana metrics export   │
└─────────────────────────────────────────────────────┘
```

---

## Repository layout

```
HITL Agentic AI/
├── hitl-backend/        # Python — CrewAI agents, FastAPI, Redis
└── hitl-dashboard/      # Angular v20 — reviewer UI
```

---

## Backend (`hitl-backend`)

**Stack:** Python · CrewAI · FastAPI · Redis Streams · Pydantic

### Agents

| Agent | Role |
|---|---|
| Researcher | Gathers and summarises information on a given topic |
| Reviewer | Validates researcher output, flags items for HITL if confidence is low |
| Planner | (Phase 2) Turns research into a sequenced execution plan — always requires human sign-off |
| Executor | (Phase 2) Carries out approved plans |

Each agent has an explicit **tool manifest** — it can only call the tools it's been granted. This is the default-deny access control layer.

### HITL pause/resume flow

1. When an agent output needs review, the publisher sets `hitl:pause:<task_id> = "1"` in Redis.
2. The consumer holds the message in the Pending Entries List (PEL) — nothing is lost.
3. The reviewer acts via the dashboard (approve / reject / edit).
4. The API clears the pause key and writes the result to `hitl:results`.
5. The consumer ACKs the message and the pipeline continues.

### API endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/hitl/queue` | All items awaiting review |
| `GET` | `/hitl/queue/stats` | Summary counts for the dashboard header |
| `POST` | `/hitl/action` | Submit approve / reject / edit |
| `POST` | `/hitl/run` | Trigger a new crew run (dev/test) |
| `GET` | `/health` | Liveness check |

### Quick start

```bash
cd hitl-backend
pip install -r requirements.txt
cp .env.example .env        # add your OPENAI_API_KEY
uvicorn api.main:app --reload
```

Run the two-agent POC without the API:

```bash
python -m crews.poc_crew
```

Run tests (no Redis or OpenAI key needed):

```bash
pytest tests/ -v
```

---

## Frontend (`hitl-dashboard`)

**Stack:** Angular v20 · Angular Material · Tailwind CSS · Angular Signals

The dashboard is fully functional against a mock data layer that mirrors the real API contract exactly. Swapping to live backend calls requires changing one service file — no component changes.

### Key screens

**Review Queue** — lists all pending agent outputs. Each card shows:
- Agent name, task type, and priority
- Side-by-side JSON diff (original output vs. any proposed edit)
- Granite Guardian confidence score with sub-scores for hallucination, toxicity, and PII
- Approve / Reject / Edit action bar

**Metrics tab** — live wireframe previews of Grafana panels (throughput, queue depth, Guardian score distribution, approval rate) plus a one-click export of the full Grafana JSON model for DevOps to import.

### Quick start

```bash
cd hitl-dashboard
npm install
npm start
```

Open [http://localhost:4200](http://localhost:4200).

---

## Connecting frontend to backend

The Angular `HitlService` currently uses static fixtures with a simulated delay. To point it at the real API:

1. Inject `HttpClient` in `src/app/services/hitl.service.ts`.
2. Replace each `of(...).pipe(delay(...))` with the matching `http.get(...)` or `http.post(...)` call.
3. Ensure the backend is running on `http://localhost:8000` (CORS is already open for `localhost:4200`).

No component code needs to change.

---

## Environment variables (backend)

| Variable | Description |
|---|---|
| `OPENAI_API_KEY` | Your OpenAI key |
| `OPENAI_MODEL` | Model to use (default: `gpt-4o-mini`) |
| `REDIS_URL` | Redis connection string (default: `redis://localhost:6379/0`) |
| `TASK_STREAM` | Redis stream for agent tasks (default: `hitl:tasks`) |
| `RESULT_STREAM` | Redis stream for reviewer results (default: `hitl:results`) |

---

## Ownership boundaries

| Layer | Owner |
|---|---|
| Dashboard UI and components | Frontend |
| Grafana panel layout and JSON model | Frontend |
| Metrics pipeline feeding Grafana | Data Engineering / DevOps |
| HITL REST API | Backend |
| Agent orchestration (CrewAI) | Backend |
| Granite Guardian scoring | ML / AI team |

---

## Phase 2 notes

- The Planner and Executor agents are defined but not yet wired into a crew.
- Data Engineering reads from `hitl:tasks` using a separate consumer group to feed the Prometheus/Grafana metrics pipeline. The `_metricContract` block in `hitl-dashboard/src/app/core/grafana/grafana-model.ts` lists every metric that needs to be exposed.
