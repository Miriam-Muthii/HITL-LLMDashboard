"""
FastAPI application — HTTP bridge between the Angular frontend and the
CrewAI + Redis backend.

Endpoint contract matches the Angular HitlService exactly:
  GET  /hitl/queue          → list of HitlQueueItem (frontend shape)
  GET  /hitl/queue/stats    → HitlQueueStats
  POST /hitl/action         → HitlActionResponse
  POST /hitl/run            → trigger a new crew run (dev/test endpoint)

CORS is open for localhost:4200 so the Angular dev server can call directly.
"""
from __future__ import annotations

from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from api.schemas import (
    HitlQueueItemResponse,
    HitlQueueStatsResponse,
    HitlActionRequest,
    HitlActionResponse,
    RunCrewRequest,
    RunCrewResponse,
)
from api.store import task_store
from models.task import TaskStatus, HitlAction


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Seed the store with mock tasks on startup so the frontend has data immediately
    task_store.seed_mock_data()
    yield


app = FastAPI(
    title="HITL Agentic AI API",
    version="1.0.0",
    description="Backend API for the HITL dashboard — CrewAI + Redis",
    lifespan=lifespan,
)

# Allow the Angular dev server to call the API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:4200"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── GET /hitl/queue ───────────────────────────────────────────────────────────

@app.get("/hitl/queue", response_model=list[HitlQueueItemResponse])
def get_queue():
    """Returns all items in the HITL review queue — matches Angular HitlQueueItem[]."""
    return task_store.get_all_as_response()


# ── GET /hitl/queue/stats ─────────────────────────────────────────────────────

@app.get("/hitl/queue/stats", response_model=HitlQueueStatsResponse)
def get_queue_stats():
    """Returns summary stats for the dashboard header cards."""
    return task_store.get_stats()


# ── POST /hitl/action ─────────────────────────────────────────────────────────

@app.post("/hitl/action", response_model=HitlActionResponse)
def submit_action(request: HitlActionRequest):
    """
    Reviewer submits approve / reject / edit for a queue item.
    Matches the Angular HitlActionRequest contract exactly.
    """
    item = task_store.get_by_id(request.item_id)
    if item is None:
        raise HTTPException(status_code=404, detail=f"Item {request.item_id} not found")

    # Map action to status
    status_map = {
        HitlAction.APPROVE: TaskStatus.APPROVED,
        HitlAction.REJECT:  TaskStatus.REJECTED,
        HitlAction.EDIT:    TaskStatus.EDITED,
    }

    now = datetime.now(timezone.utc).isoformat()
    task_store.update_status(
        item_id=request.item_id,
        status=status_map[request.action],
        reviewer_notes=request.reviewer_notes,
        reviewed_by=request.reviewed_by,
        edited_payload=request.edited_payload,
    )

    # Clear the HITL pause key so the Redis consumer can ACK
    task_store.clear_pause(request.item_id)

    return HitlActionResponse(
        itemId=request.item_id,
        status=status_map[request.action].value,
        updatedAt=now,
        message=f"Item {request.item_id} successfully {request.action.value}d.",
    )


# ── POST /hitl/run ────────────────────────────────────────────────────────────

@app.post("/hitl/run", response_model=RunCrewResponse)
def run_crew(request: RunCrewRequest):
    """
    Triggers a new POC crew run (Researcher + Reviewer) for a given topic.
    The result is added to the queue and visible in the dashboard immediately.
    Dev/test endpoint — not called by the dashboard UI directly.
    """
    from crews.poc_crew import run_poc_crew

    result = run_poc_crew(topic=request.topic)
    task_payload = result["task_payload"]

    # Add the completed task to the in-memory store so the dashboard sees it
    task_store.add(task_payload)

    return RunCrewResponse(
        task_id=result["task_id"],
        status=result["status"],
        requires_hitl=result["requires_hitl"],
        message=f"Crew run complete. Status: {result['status']}",
    )


# ── Health check ──────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {"status": "ok", "queue_depth": task_store.pending_count()}
