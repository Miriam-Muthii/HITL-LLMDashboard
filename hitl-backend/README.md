# HITL Backend — CrewAI + Redis

Python backend for the HITL Agentic AI system. Provides the CrewAI agent orchestration layer and the Redis Streams task pipeline that feeds the Angular HITL dashboard.

## Setup

```bash
pip install -r requirements.txt
cp .env.example .env   # add your OPENAI_API_KEY
```

## Run the two-agent POC

```bash
python -m crews.poc_crew
```

## Run tests (no Redis or OpenAI needed)

```bash
pytest tests/ -v
```

## Structure

| Path | Purpose |
|---|---|
| `agents/` | CrewAI agent definitions — role, goal, backstory, tool manifest |
| `crews/` | Crew compositions and task schemas |
| `models/task.py` | Pydantic models — the shared contract with the frontend |
| `redis/publisher.py` | Serialises TaskPayload → Redis Stream XADD |
| `redis/consumer.py` | Consumer group reader + HITL pause/resume key pattern |
| `tools/manifest.py` | Default-deny tool access control |
| `tools/mock_tools.py` | Mock tool implementations for POC |
| `tests/` | Unit tests (fakeredis — no real Redis needed) |

## HITL pause/resume pattern

When a task requires human review:
1. Publisher sets `hitl:pause:<task_id>` = `"1"` in Redis
2. Consumer checks this key before ACK'ing each message
3. Paused messages stay in the Pending Entries List (PEL) — nothing is lost
4. Frontend reviewer posts approve/reject/edit
5. API layer deletes the pause key and writes result to `hitl:results` stream
6. Consumer can now ACK and move on

## Phase 2 join point

Data Engineering reads from `hitl:tasks` stream (same stream, different consumer group) to feed the Grafana metrics pipeline. The `_metricContract` in the frontend Grafana model lists the Prometheus metrics they need to expose.
