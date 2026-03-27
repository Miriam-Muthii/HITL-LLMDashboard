"""
API response schemas — shaped to match the Angular frontend interfaces exactly.
Field names use camelCase to match TypeScript conventions (alias_generator).
"""
from __future__ import annotations
from typing import Any
from pydantic import BaseModel, ConfigDict, Field
from models.task import HitlAction


# ── Guardian score — mirrors frontend GuardianScore ───────────────────────────

class GuardianScoreResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    overall: float
    toxicity: float
    hallucination: float
    pii: float
    label: str


# ── Queue item — mirrors frontend HitlQueueItem ───────────────────────────────

class HitlQueueItemResponse(BaseModel):
    """Matches the Angular HitlQueueItem interface field-for-field."""
    model_config = ConfigDict(populate_by_name=True)

    id: str
    agentId: str = Field(alias="agentId")
    agentName: str = Field(alias="agentName")
    taskType: str = Field(alias="taskType")
    status: str
    priority: str
    createdAt: str = Field(alias="createdAt")
    updatedAt: str = Field(alias="updatedAt")
    originalOutput: dict[str, Any] = Field(alias="originalOutput")
    proposedEdit: dict[str, Any] | None = Field(default=None, alias="proposedEdit")
    guardianScore: GuardianScoreResponse = Field(alias="guardianScore")
    reviewerNotes: str | None = Field(default=None, alias="reviewerNotes")
    reviewedBy: str | None = Field(default=None, alias="reviewedBy")


# ── Stats — mirrors frontend HitlQueueStats ───────────────────────────────────

class HitlQueueStatsResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    totalQueued: int = Field(alias="totalQueued")
    pendingCount: int = Field(alias="pendingCount")
    approvedToday: int = Field(alias="approvedToday")
    rejectedToday: int = Field(alias="rejectedToday")
    avgGuardianScore: float = Field(alias="avgGuardianScore")
    avgReviewTimeMinutes: float = Field(alias="avgReviewTimeMinutes")


# ── Action request/response — mirrors frontend HitlActionRequest/Response ─────

class HitlActionRequest(BaseModel):
    item_id: str = Field(alias="itemId")
    action: HitlAction
    reviewer_notes: str | None = Field(default=None, alias="reviewerNotes")
    edited_payload: dict[str, Any] | None = Field(default=None, alias="editedPayload")
    reviewed_by: str = Field(alias="reviewedBy")

    model_config = ConfigDict(populate_by_name=True)


class HitlActionResponse(BaseModel):
    itemId: str
    status: str
    updatedAt: str
    message: str


# ── Crew run trigger ──────────────────────────────────────────────────────────

class RunCrewRequest(BaseModel):
    topic: str
    priority: str = "medium"


class RunCrewResponse(BaseModel):
    task_id: str
    status: str
    requires_hitl: bool
    message: str
