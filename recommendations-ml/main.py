import asyncio
import json
import os
import nats
from nats.errors import TimeoutError

SERVICE_NAME = "python-ml-recommender"

async def main():
    nc = await nats.connect(os.environ.get("NATS_URL", "nats://nats-srv:4222"))
    print(f"[{SERVICE_NAME}] Connected to NATS")

    js = nc.jetstream()

    async def rating_updated_handler(msg):
        try:
            data = json.loads(msg.data.decode())
            movie_id = data.get("movieId")
            avg_rating = data.get("averageRating")
            review_count = data.get("reviewCount")

            print(f"[{SERVICE_NAME}] Received rating update for {movie_id}: {avg_rating} ({review_count} reviews)")
            await asyncio.sleep(0.5)

            await msg.ack()
        except Exception as e:
            print(f"[{SERVICE_NAME}] Error processing message: {e}")

    sub = await js.pull_subscribe(
        subject="vodapp.movie:rating-updated",
        durable="python-rating-consumer",
        stream="VODAPP",
    )
    print(f"[{SERVICE_NAME}] Subscribed to vodapp.movie:rating-updated")

    while True:
        try:
            msgs = await sub.fetch(5, timeout=2)
            for msg in msgs:
                await rating_updated_handler(msg)
        except TimeoutError:
            continue
        except Exception as e:
            print(f"[{SERVICE_NAME}] Fetch error: {e}")
            await asyncio.sleep(1)

if __name__ == "__main__":
    asyncio.run(main())