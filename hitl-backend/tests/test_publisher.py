"""
Unit tests for TaskPublisher.
Uses fakeredis so no real Redis instance is needed.
"""
import pytest
import fakeredis

from models.task import TaskPayload, TaskStatus, TaskPriority
from redis.publisher import TaskPublisher


@pytest.fixture
def fake_redis():
    """Provides a fakeredis client that behaves like a real Redis instance."""
    return fakeredis.FakeRedis(decode_responses=True)


@pytest.fixture
def publisher(fake_redis):
    return TaskPublisher(redis_client=fake_redis)


@pytest.fixture
def sample_task():
    return TaskPayload(
        task_type="research_and_review",
        priority=TaskPriority.HIGH,
        input_data={"topic": "AI safety in agentic systems"},
    )


class TestTaskPublisher:

    def test_publish_returns_message_id(self, publisher, sample_task):
        """publish() should return a non-empty Redis stream message ID."""
        msg_id = publisher.publish(sample_task)
        assert msg_id is not None
        assert len(msg_id) > 0

    def test_publish_increments_stream_length(self, publisher, sample_task):
        """Each publish() call should add one message to the stream."""
        assert publisher.get_stream_length() == 0
        publisher.publish(sample_task)
        assert publisher.get_stream_length() == 1
        publisher.publish(sample_task)
        assert publisher.get_stream_length() == 2

    def test_published_payload_is_deserializable(self, publisher, fake_redis, sample_task):
        """The message written to the stream must deserialise back to the original TaskPayload."""
        publisher.publish(sample_task)

        # Read directly from the stream (bypassing consumer group)
        messages = fake_redis.xrange("hitl:tasks", count=1)
        assert len(messages) == 1

        msg_id, fields = messages[0]
        recovered = TaskPayload.from_stream_dict(fields)

        assert recovered.id == sample_task.id
        assert recovered.task_type == sample_task.task_type
        assert recovered.priority == sample_task.priority
        assert recovered.input_data == sample_task.input_data
        assert recovered.status == TaskStatus.PENDING

    def test_consumer_group_created_on_init(self, fake_redis):
        """Publisher should create the consumer group on initialisation."""
        publisher = TaskPublisher(redis_client=fake_redis)
        # If the group exists, xgroup_create would raise BUSYGROUP — no error means it was created
        groups = fake_redis.xinfo_groups("hitl:tasks")
        assert any(g["name"] == "hitl-workers" for g in groups)

    def test_duplicate_init_does_not_raise(self, fake_redis):
        """Creating a second publisher against the same stream should not raise."""
        TaskPublisher(redis_client=fake_redis)
        TaskPublisher(redis_client=fake_redis)  # should not raise BUSYGROUP

    def test_publish_multiple_tasks_different_ids(self, publisher):
        """Each TaskPayload should have a unique ID."""
        task_a = TaskPayload(task_type="research", input_data={"topic": "A"})
        task_b = TaskPayload(task_type="research", input_data={"topic": "B"})
        assert task_a.id != task_b.id
        id_a = publisher.publish(task_a)
        id_b = publisher.publish(task_b)
        assert id_a != id_b
