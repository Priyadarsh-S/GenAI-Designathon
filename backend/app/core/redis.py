import asyncio
import json
import logging
from collections import defaultdict
from collections.abc import AsyncIterator
from typing import Any

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class EventBus:
    """Pub/sub event bus for live token meter and execution updates.

    Uses Redis pub/sub when REDIS_URL is configured and `redis` is installed,
    falling back transparently to an in-process asyncio queue per subscriber.
    """

    def __init__(self) -> None:
        self._channels: dict[str, set[asyncio.Queue[str]]] = defaultdict(set)
        self._redis = None

    async def _get_redis(self) -> Any:
        settings = get_settings()
        if not settings.redis_url:
            return None
        if self._redis is None:
            try:
                import redis.asyncio as aioredis

                self._redis = aioredis.from_url(settings.redis_url, decode_responses=True)
                await self._redis.ping()
            except Exception as exc:  # pragma: no cover - optional infra
                logger.warning("Redis unavailable (%s); falling back to in-memory bus", exc)
                self._redis = None
        return self._redis

    async def publish(self, channel: str, payload: dict[str, Any]) -> None:
        message = json.dumps(payload, default=str)
        redis_client = await self._get_redis()
        if redis_client is not None:
            try:
                await redis_client.publish(channel, message)
                return
            except Exception as exc:  # pragma: no cover
                logger.warning("Redis publish failed (%s); publishing locally", exc)

        for queue in list(self._channels[channel]):
            if queue.full():
                try:
                    queue.get_nowait()
                except asyncio.QueueEmpty:
                    pass
            await queue.put(message)

    async def subscribe(self, channel: str) -> AsyncIterator[dict[str, Any]]:
        redis_client = await self._get_redis()
        if redis_client is not None:  # pragma: no cover - optional infra
            pubsub = redis_client.pubsub()
            await pubsub.subscribe(channel)
            try:
                async for item in pubsub.listen():
                    if item["type"] == "message":
                        yield json.loads(item["data"])
            finally:
                await pubsub.unsubscribe(channel)
                await pubsub.close()
            return

        queue: asyncio.Queue[str] = asyncio.Queue(maxsize=100)
        self._channels[channel].add(queue)
        try:
            while True:
                data = await queue.get()
                yield json.loads(data)
        finally:
            self._channels[channel].discard(queue)


event_bus = EventBus()
