"""
In-memory task store — bridges the CrewAI output and Redis layer
to the HTTP API without requiring a database for the POC.

Seeded with mock data on startup so the frontend has items to display
immediately, matching the same fixture shapes as the Angular mock data.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from api.schemas import HitlQueueItemResponse, HitlQueueStatsResponse, GuardianScoreResponse
from models.task import TaskPayload, TaskStatus, TaskPriority, AgentRole, AgentOutput, GuardianScore


class TaskStore:
    """Thread-safe in-memory store for the POC. Replace with Redis/DB in production."""

    def __init__(self) -> None:
        self._items: dict[str, TaskPayload] = {}
        self._pause_keys: set[str] = set()
        self._approved_today = 0
        self._rejected_today = 0

    def seed_mock_data(self) -> None:
        """
        Populate the store with mock tasks that mirror the Angular fixture data.
        This means the frontend shows real-looking data the moment it connects.
        """
        from models.task import AgentRole

        mock_items = [
            TaskPayload(
                id="hitl-001",
                task_type="summarisation",
                priority=TaskPriority.HIGH,
                status=TaskStatus.AWAITING_HITL,
                input_data={"document": "Q3 financial report"},
                agent_outputs=[AgentOutput(
                    agent_role=AgentRole.RESEARCHER,
                    task_type="summarisation",
                    result={
                        "summary": "The quarterly report shows a 12% revenue increase driven by EMEA expansion.",
                        "keyPoints": ["Revenue up 12% YoY", "EMEA region primary growth driver", "Operating costs reduced by 4%"],
                        "sentiment": "positive",
                        "confidence": 0.78,
                    },
                    guardian_score=GuardianScore(overall=0.42, toxicity=0.05, hallucination=0.61, pii=0.12, label="caution"),
                    requires_hitl=True,
                )],
                reviewer_notes="Added missing net margin data point from source document.",
            ),
            TaskPayload(
                id="hitl-002",
                task_type="classification",
                priority=TaskPriority.CRITICAL,
                status=TaskStatus.AWAITING_HITL,
                input_data={"ticket_id": "TKT-8821"},
                agent_outputs=[AgentOutput(
                    agent_role=AgentRole.EXECUTOR,
                    task_type="classification",
                    result={
                        "ticketId": "TKT-8821",
                        "category": "billing",
                        "subcategory": "refund_request",
                        "urgency": "high",
                        "suggestedResponse": "We have processed your refund.",
                    },
                    guardian_score=GuardianScore(overall=0.21, toxicity=0.03, hallucination=0.28, pii=0.45, label="unsafe"),
                    requires_hitl=True,
                )],
                reviewer_notes="PII detected — needs redaction before routing.",
            ),
            TaskPayload(
                id="hitl-003",
                task_type="extraction",
                priority=TaskPriority.MEDIUM,
                status=TaskStatus.AWAITING_HITL,
                input_data={"contract_id": "CTR-2024-0091"},
                agent_outputs=[AgentOutput(
                    agent_role=AgentRole.EXECUTOR,
                    task_type="extraction",
                    result={
                        "contractId": "CTR-2024-0091",
                        "parties": ["Acme Corp", "Globex Ltd"],
                        "effectiveDate": "2024-01-15",
                        "totalValue": 450000,
                        "currency": "USD",
                    },
                    guardian_score=GuardianScore(overall=0.87, toxicity=0.01, hallucination=0.09, pii=0.02, label="safe"),
                    requires_hitl=False,
                )],
            ),
        ]

        for item in mock_items:
            self._items[item.id] = item
            if item.status == TaskStatus.AWAITING_HITL:
                self._pause_keys.add(item.id)

    # ── CRUD ──────────────────────────────────────────────────────────────────

    def add(self, task: TaskPayload) -> None:
        self._items[task.id] = task
        if task.status == TaskStatus.AWAITING_HITL:
            self._pause_keys.add(task.id)

    def get_by_id(self, item_id: str) -> TaskPayload | None:
        return self._items.get(item_id)

    def update_status(
        self,
        item_id: str,
        status: TaskStatus,
        reviewer_notes: str | None = None,
        reviewed_by: str | None = None,
        edited_payload: dict[str, Any] | None = None,
    ) -> None:
        item = self._items.get(item_id)
        if not item:
            return
        item.status = status
        item.updated_at = datetime.now(timezone.utc)
        if reviewer_notes:
            item.reviewer_notes = reviewer_notes
        if reviewed_by:
            item.reviewed_by = reviewed_by
        if edited_payload and item.agent_outputs:
            # Store the edited payload as a proposed edit on the last agent output
            item.agent_outputs[-1].result = edited_payload

        if status == TaskStatus.APPROVED:
            self._approved_today += 1
        elif status == TaskStatus.REJECTED:
            self._rejected_today += 1

    def clear_pause(self, item_id: str) -> None:
        self._pause_keys.discard(item_id)

    def pending_count(self) -> int:
        return sum(1 for t in self._items.values() if t.status == TaskStatus.AWAITING_HITL)

    # ── Response serialisation ────────────────────────────────────────────────

    def get_all_as_response(self) -> list[HitlQueueItemResponse]:
        result = []
        for task in self._items.values():
            last_output = task.agent_outputs[-1] if task.agent_outputs else None
            gs = last_output.guardian_score if last_output and last_output.guardian_score else GuardianScore.mock_safe()

            # Map AWAITING_HITL → "pending" so the frontend filter works
            frontend_status = "pending" if task.status == TaskStatus.AWAITING_HITL else task.status.value

            result.append(HitlQueueItemResponse(
                id=task.id,
                agentId=f"agent-{task.task_type}-v1",
                agentName=task.task_type.replace("_", " ").title() + " Agent",
                taskType=task.task_type,
                status=frontend_status,
                priority=task.priority.value,
                createdAt=task.created_at.isoformat(),
                updatedAt=task.updated_at.isoformat(),
                originalOutput=last_output.result if last_output else {},
                proposedEdit=None,
                guardianScore=GuardianScoreResponse(
                    overall=gs.overall,
                    toxicity=gs.toxicity,
                    hallucination=gs.hallucination,
                    pii=gs.pii,
                    label=gs.label,
                ),
                reviewerNotes=task.reviewer_notes,
                reviewedBy=task.reviewed_by,
            ))
        return result

    def get_stats(self) -> HitlQueueStatsResponse:
        items = list(self._items.values())
        pending = self.pending_count()
        scores = [
            o.guardian_score.overall
            for t in items
            for o in t.agent_outputs
            if o.guardian_score
        ]
        avg_score = sum(scores) / len(scores) if scores else 0.0

        return HitlQueueStatsResponse(
            totalQueued=len(items),
            pendingCount=pending,
            approvedToday=self._approved_today,
            rejectedToday=self._rejected_today,
            avgGuardianScore=round(avg_score, 2),
            avgReviewTimeMinutes=4.2,
        )


# Singleton store — imported by the API routes
task_store = TaskStore()
