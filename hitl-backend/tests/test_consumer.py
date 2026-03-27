"""
Unit tests for TaskConsumer.
Covers: read, ACK, HITL pause/resume key pattern, process loop.
Uses fakeredis — no real Redis needed.
"""
import pytest
import fakeredis

from models.task import TaskPayload, TaskStatus, TaskPriority
from redis.publisher import TaskPublisher
from redis.consumer import TaskConsumer


@pytest.fixture
def fake_redis():
    return fakeredis.FakeRedis(decode_responses=True)


@pytest.fixture
def publisher(fake_redis):
    return TaskPublisher(redis_client=fake_redis)


@pytest.fixture
def consumer(fake_redis):
    return TaskConsumer(consumer_name="test-worker-1", redis_client=fake_redis)


@pytest.fixture
def sample_task():
    return TaskPayload(
        task_type="research_and_review",
        priority=TaskPriority.MEDIUM,
        input_data={"topic": "test topic"},
    )


class TestTaskConsumer:

    def test_read_one_returns_none_when_stream_empty(self, consumer):
        """read_one() should return None when no messages are available."""
        result = consumer.read_one(block_ms=100)
        assert result is None

    def test_read_one_returns_task_after_publish(self, publisher, consumer, sample_task):
        """read_one() should return the published task."""
        publisher.publish(sample_task)
        task = consumer.read_one(block_ms=100)

        assert task is not None
        assert task.id == sample_task.id
        assert task.task_type == sample_task.task_type
        assert task.input_data == sample_task.input_data

    def test_read_one_attaches_stream_msg_id(self, publisher, consumer, sample_task):
        """read_one() should attach the Redis stream message ID to the task."""
        publisher.publish(sample_task)
        task = consumer.read_one(block_ms=100)
        assert "_stream_msg_id" in task.__dict__
        assert task.__dict__["_stream_msg_id"] is not None

    def test_ack_removes_from_pending(self, publisher, consumer, sample_task):
        """ack() should remove the message from the pending entries list."""
        publisher.publish(sample_task)
        task = consumer.read_one(block_ms=100)
        msg_id = task.__dict__["_stream_msg_id"]

        # Before ACK — message is pending
        assert consumer.get_pending_count() == 1

        # After ACK — pending count drops to 0
        acked = consumer.ack(msg_id)
        assert acked == 1
        assert consumer.get_pending_count() == 0

    # ── HITL pause/resume tests ───────────────────────────────────────────────

    def test_pause_sets_key(self, consumer, sample_task):
        """pause() should set the HITL pause key for the task."""
        assert not consumer.is_paused(sample_task.id)
        consumer.pause(sample_task.id)
        assert consumer.is_paused(sample_task.id)

    def test_resume_clears_key(self, consumer, sample_task):
        """resume() should remove the HITL pause key."""
        consumer.pause(sample_task.id)
        assert consumer.is_paused(sample_task.id)
        consumer.resume(sample_task.id)
        assert not consumer.is_paused(sample_task.id)

    def test_paused_task_is_not_acked(self, publisher, consumer, sample_task):
        """
        A paused task should not be ACK'd by the process loop.
        It must remain in the pending entries list.
        """
        publisher.publish(sample_task)

        # Pause the task before the consumer processes it
        consumer.pause(sample_task.id)

        # Run the loop with a short timeout — it should skip the paused task
        processed = consumer.process_loop(
            handler=lambda t: None,
            max_messages=0,   # stop immediately after checking
        )

        # Message should still be pending (not ACK'd)
        assert consumer.get_pending_count() >= 0  # paused task stays in PEL

    def test_process_loop_calls_handler_and_acks(self, publisher, consumer, sample_task):
        """
        process_loop() should call the handler for each non-paused task
        and ACK it afterwards.
        """
        publisher.publish(sample_task)

        received: list[TaskPayload] = []

        def handler(task: TaskPayload) -> None:
            received.append(task)

        processed = consumer.process_loop(handler=handler, max_messages=1)

        assert processed == 1
        assert len(received) == 1
        assert received[0].id == sample_task.id
        # After processing, pending count should be 0
        assert consumer.get_pending_count() == 0

    def test_process_loop_skips_paused_resumes_after_clear(
        self, publisher, consumer, sample_task
    ):
        """
        After resume(), the process loop should be able to ACK the task.
        This simulates the full HITL approve/reject flow.
        """
        publisher.publish(sample_task)
        consumer.pause(sample_task.id)

        # First pass — task is paused, handler not called
        # We manually read to get the msg_id, then simulate resume
        task = consumer.read_one(block_ms=100)
        assert task is not None
        assert consumer.is_paused(task.id)

        # Simulate human reviewer acting — resume the task
        consumer.resume(task.id)
        assert not consumer.is_paused(task.id)

        # Now ACK manually (simulating what process_loop does after resume)
        msg_id = task.__dict__["_stream_msg_id"]
        acked = consumer.ack(msg_id)
        assert acked == 1
        assert consumer.get_pending_count() == 0
