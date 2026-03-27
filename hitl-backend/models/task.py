"""
Task payload models — the agreed contract shape between:
  - CrewAI agents (produce these)
  - Redis Streams (transport these)
  - HITL frontend (consumes these via the API layer)

Matches the HitlQueueItem shape the Angular frontend expects.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field


class TaskStatus(str, Enum):
    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    AWAITING_HITL = "awaiting_hitl"   # paused — waiting for human review
    APPROVED = "approved"
    REJECTED = "rejected"
    EDITED = "edited"
    COMPLETED = "completed"
    FAILED = "failed"


class TaskPriority(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class AgentRole(str, Enum):
    RESEARCHER = "researcher"
    PLANNER = "planner"
    EXECUTOR = "executor"
    REVIEWER = "reviewer"


# ── Guardian score — mirrors frontend GuardianScore interface ─────────────────

class GuardianScore(BaseModel):
    """Granite Guardian confidence score attached to every agent output."""
    overall: float = Field(ge=0.0, le=1.0)
    toxicity: float = Field(ge=0.0, le=1.0)
    hallucination: float = Field(ge=0.0, le=1.0)
    pii: float = Field(ge=0.0, le=1.0)
    label: str  # "safe" | "caution" | "unsafe"

    @classmethod
    def mock_safe(cls) -> "GuardianScore":
        return cls(overall=0.88, toxicity=0.02, hallucination=0.08, pii=0.01, label="safe")

    @classmethod
    def mock_caution(cls) -> "GuardianScore":
        return cls(overall=0.52, toxicity=0.05, hallucination=0.41, pii=0.12, label="caution")


# ── Agent output — what a CrewAI agent produces ───────────────────────────────

class AgentOutput(BaseModel):
    """Structured output from a single agent task execution."""
    agent_role: AgentRole
    task_type: str
    result: dict[str, Any]          # the actual agent output payload
    reasoning: str = ""             # agent's chain-of-thought summary
    tool_calls: list[str] = []      # which tools were called (from manifest)
    guardian_score: GuardianScore | None = None
    requires_hitl: bool = False     # True → pause and queue for human review


# ── Task payload — written to Redis Streams ───────────────────────────────────

class TaskPayload(BaseModel):
    """
    Full task record serialised into Redis Streams.
    This is the canonical unit of work flowing through the pipeline.
    """
    id: str = Field(default_factory=lambda: f"task-{uuid.uuid4().hex[:8]}")
    status: TaskStatus = TaskStatus.PENDING
    priority: TaskPriority = TaskPriority.MEDIUM
    task_type: str
    input_data: dict[str, Any]      # raw input handed to the crew
    agent_outputs: list[AgentOutput] = []
    final_output: dict[str, Any] | None = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    reviewer_notes: str | None = None
    reviewed_by: str | None = None

    def to_stream_dict(self) -> dict[str, str]:
        """Serialise to flat string dict for Redis XADD."""
        return {"payload": self.model_dump_json()}

    @classmethod
    def from_stream_dict(cls, data: dict[str, str]) -> "TaskPayload":
        """Deserialise from Redis stream message."""
        return cls.model_validate_json(data["payload"])


# ── HITL action request — matches frontend HitlActionRequest ─────────────────

class HitlAction(str, Enum):
    APPROVE = "approve"
    REJECT = "reject"
    EDIT = "edit"


class HitlActionRequest(BaseModel):
    """Posted by the frontend reviewer — mirrors the Angular HitlActionRequest."""
    item_id: str
    action: HitlAction
    reviewer_notes: str | None = None
    edited_payload: dict[str, Any] | None = None  # required when action == edit
    reviewed_by: str
