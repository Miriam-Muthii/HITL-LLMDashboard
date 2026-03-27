"""
Integration tests for the FastAPI layer.
Uses TestClient (httpx) — no real server needed.
Verifies the response shapes match the Angular frontend contract exactly.
"""
import pytest
from fastapi.testclient import TestClient
from api.main import app


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


class TestQueueEndpoint:

    def test_get_queue_returns_list(self, client):
        response = client.get("/hitl/queue")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) > 0  # seeded mock data

    def test_queue_item_has_required_frontend_fields(self, client):
        """Every item must have the fields the Angular HitlQueueItem interface expects."""
        response = client.get("/hitl/queue")
        item = response.json()[0]
        required_fields = [
            "id", "agentId", "agentName", "taskType", "status",
            "priority", "createdAt", "updatedAt", "originalOutput", "guardianScore",
        ]
        for field in required_fields:
            assert field in item, f"Missing field: {field}"

    def test_guardian_score_has_all_sub_scores(self, client):
        """guardianScore must have overall, toxicity, hallucination, pii, label."""
        response = client.get("/hitl/queue")
        score = response.json()[0]["guardianScore"]
        for field in ["overall", "toxicity", "hallucination", "pii", "label"]:
            assert field in score


class TestStatsEndpoint:

    def test_get_stats_returns_correct_shape(self, client):
        response = client.get("/hitl/queue/stats")
        assert response.status_code == 200
        data = response.json()
        for field in ["totalQueued", "pendingCount", "approvedToday", "rejectedToday",
                      "avgGuardianScore", "avgReviewTimeMinutes"]:
            assert field in data

    def test_pending_count_matches_queue(self, client):
        queue = client.get("/hitl/queue").json()
        stats = client.get("/hitl/queue/stats").json()
        pending_in_queue = sum(1 for i in queue if i["status"] == "pending")
        assert stats["pendingCount"] == pending_in_queue


class TestActionEndpoint:

    def test_approve_action_changes_status(self, client):
        queue = client.get("/hitl/queue").json()
        pending = [i for i in queue if i["status"] == "pending"]
        assert len(pending) > 0, "Need at least one pending item to test"

        item_id = pending[0]["id"]
        response = client.post("/hitl/action", json={
            "itemId": item_id,
            "action": "approve",
            "reviewedBy": "test.reviewer@org.com",
            "reviewerNotes": "Looks good",
        })
        assert response.status_code == 200
        data = response.json()
        assert data["itemId"] == item_id
        assert data["status"] == "approved"
        assert "message" in data

    def test_reject_action(self, client):
        queue = client.get("/hitl/queue").json()
        pending = [i for i in queue if i["status"] == "pending"]
        item_id = pending[0]["id"]

        response = client.post("/hitl/action", json={
            "itemId": item_id,
            "action": "reject",
            "reviewedBy": "test.reviewer@org.com",
        })
        assert response.status_code == 200
        assert response.json()["status"] == "rejected"

    def test_action_on_unknown_item_returns_404(self, client):
        response = client.post("/hitl/action", json={
            "itemId": "does-not-exist",
            "action": "approve",
            "reviewedBy": "test.reviewer@org.com",
        })
        assert response.status_code == 404

    def test_stats_update_after_approve(self, client):
        stats_before = client.get("/hitl/queue/stats").json()
        queue = client.get("/hitl/queue").json()
        pending = [i for i in queue if i["status"] == "pending"]
        if not pending:
            pytest.skip("No pending items available")

        client.post("/hitl/action", json={
            "itemId": pending[0]["id"],
            "action": "approve",
            "reviewedBy": "test.reviewer@org.com",
        })
        stats_after = client.get("/hitl/queue/stats").json()
        assert stats_after["approvedToday"] == stats_before["approvedToday"] + 1


class TestHealthEndpoint:

    def test_health_returns_ok(self, client):
        response = client.get("/health")
        assert response.status_code == 200
        assert response.json()["status"] == "ok"
