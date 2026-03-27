"""
Redis Stream Publisher
Serialises TaskPayload objects and writes them to the configured Redis Stream.

API contract with Data Engineering:
  Stream name:  settings.task_stream  (default: "hitl:tasks")
  Message shape: { "payload": "<TaskPayload JSON string>" }
  Consumer group: settings.task_consumer_group

This is the Phase 2 join point — Data Engineering reads from the same stream
to feed their metrics pipeline.
"""
from __future__ import annotations

import redis
from config import settings
from models.task import TaskPayload


class TaskPublisher:
    """
    Thin service wrapper around Redis XADD.
    Serialises a TaskPayload and writes it to the task stream.
    """

    def __init__(self, redis_client: redis.Redis | None = None) -> None:
        # Accept an injected client (for testing with fakeredis)
        # or create a real one from settings
        self._redis = redis_client or redis.from_url(
            settings.redis_url, decode_responses=True
        )
        self._stream = settings.task_stream
        self._ensure_consumer_group()

    def _ensure_consumer_group(self) -> None:
        """
        Create the consumer group if it doesn't exist.
        MKSTREAM=True creates the stream itself if absent.
        """
        try:
            self._redis.xgroup_create(
                name=self._stream,
                groupname=settings.task_consumer_group,
                id="0",           # start reading from the beginning
                mkstream=True,    # create stream if it doesn't exist
            )
        except redis.exceptions.ResponseError as e:
            # BUSYGROUP means the group already exists — that's fine
            if "BUSYGROUP" not in str(e):
                raise

    def publish(self, task: TaskPayload) -> str:
        """
        Serialise and write a TaskPayload to the Redis Stream.

        Returns:
            The Redis stream message ID (e.g. "1711234567890-0")
        """
        message_id = self._redis.xadd(
            name=self._stream,
            fields=task.to_stream_dict(),
            maxlen=10_000,    # cap stream length to prevent unbounded growth
            approximate=True,
        )
        return message_id

    def get_stream_length(self) -> int:
        """Returns the current number of messages in the stream."""
        return self._redis.xlen(self._stream)
