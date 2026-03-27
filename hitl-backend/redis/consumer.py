"""
Redis Stream Consumer
Reads TaskPayload messages from the stream, deserialises them,
and handles the HITL pause/resume key pattern.

HITL pause/resume pattern:
  When a task requires human review, the publisher sets:
    hitl:pause:<task_id>  →  "1"

  The consumer checks this key before processing each message.
  If the key exists, the message is NOT acknowledged — it stays
  in the pending entries list (PEL) until the human acts.

  When the frontend posts approve/reject/edit:
    - The API layer deletes the pause key
    - Sets the task status in the result stream
    - The consumer can then ACK and move on

This pattern ensures no task is lost during HITL review.
"""
from __future__ import annotations

import logging
from typing import Callable

import redis

from config import settings
from models.task import TaskPayload, TaskStatus

logger = logging.getLogger(__name__)


class TaskConsumer:
    """
    Consumer group subscriber for the HITL task stream.
    Reads messages, deserialises payloads, and handles HITL pause logic.
    """

    def __init__(
        self,
        consumer_name: str,
        redis_client: redis.Redis | None = None,
    ) -> None:
        self._redis = redis_client or redis.from_url(
            settings.redis_url, decode_responses=True
        )
        self._stream = settings.task_stream
        self._group = settings.task_consumer_group
        self._consumer_name = consumer_name
        self._pause_prefix = settings.hitl_pause_key_prefix

    # ── Core read loop ────────────────────────────────────────────────────────

    def read_one(self, block_ms: int = settings.stream_block_ms) -> TaskPayload | None:
        """
        Read a single message from the consumer group.
        Returns the deserialised TaskPayload, or None if no message arrived
        within the block timeout.

        Does NOT acknowledge — caller must call ack() after processing.
        """
        messages = self._redis.xreadgroup(
            groupname=self._group,
            consumername=self._consumer_name,
            streams={self._stream: ">"},  # ">" = only new, undelivered messages
            count=1,
            block=block_ms,
        )

        if not messages:
            return None

        # messages shape: [(stream_name, [(msg_id, {field: value})])]
        _, entries = messages[0]
        msg_id, fields = entries[0]

        task = TaskPayload.from_stream_dict(fields)
        # Attach the stream message ID so the caller can ACK it
        task.__dict__["_stream_msg_id"] = msg_id
        return task

    def process_loop(
        self,
        handler: Callable[[TaskPayload], None],
        max_messages: int | None = None,
    ) -> int:
        """
        Continuous processing loop. Calls handler(task) for each message,
        respecting the HITL pause key.

        Args:
            handler: Callable that processes a TaskPayload.
            max_messages: Stop after this many messages (useful for tests).

        Returns:
            Number of messages successfully processed and ACK'd.
        """
        processed = 0

        while True:
            task = self.read_one()
            if task is None:
                logger.debug("No messages — stream empty or timeout.")
                if max_messages is not None:
                    break
                continue

            msg_id = task.__dict__.get("_stream_msg_id")

            # ── HITL pause check ──────────────────────────────────────────────
            if self.is_paused(task.id):
                logger.info(
                    "Task %s is paused for HITL review — skipping ACK. "
                    "Message stays in PEL until human acts.",
                    task.id,
                )
                # Do NOT ack — message stays in pending entries list
                continue

            # ── Process the task ──────────────────────────────────────────────
            try:
                handler(task)
                self.ack(msg_id)
                processed += 1
                logger.info("Task %s processed and ACK'd (msg_id=%s).", task.id, msg_id)
            except Exception as exc:
                logger.error(
                    "Handler failed for task %s (msg_id=%s): %s",
                    task.id, msg_id, exc, exc_info=True,
                )
                # Do NOT ack on failure — message will be redelivered

            if max_messages is not None and processed >= max_messages:
                break

        return processed

    # ── ACK ───────────────────────────────────────────────────────────────────

    def ack(self, message_id: str) -> int:
        """
        Acknowledge a message — removes it from the pending entries list.
        Returns the number of messages acknowledged (should be 1).
        """
        return self._redis.xack(self._stream, self._group, message_id)

    # ── HITL pause/resume ─────────────────────────────────────────────────────

    def is_paused(self, task_id: str) -> bool:
        """Returns True if the task has an active HITL pause key."""
        key = f"{self._pause_prefix}{task_id}"
        return self._redis.exists(key) == 1

    def pause(self, task_id: str) -> None:
        """
        Set the HITL pause key for a task.
        Called when a task is queued for human review.
        """
        key = f"{self._pause_prefix}{task_id}"
        self._redis.set(key, "1")
        logger.info("HITL pause set for task %s.", task_id)

    def resume(self, task_id: str) -> None:
        """
        Remove the HITL pause key — allows the consumer to ACK and move on.
        Called by the API layer after the human reviewer acts.
        """
        key = f"{self._pause_prefix}{task_id}"
        self._redis.delete(key)
        logger.info("HITL pause cleared for task %s.", task_id)

    # ── Pending entries ───────────────────────────────────────────────────────

    def get_pending_count(self) -> int:
        """Returns the number of messages in the pending entries list for this consumer."""
        info = self._redis.xpending(self._stream, self._group)
        return info.get("pending", 0)
