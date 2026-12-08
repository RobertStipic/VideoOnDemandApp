import asyncio
import json
import os
import nats
from nats.errors import TimeoutError
from pymongo import MongoClient

SERVICE_NAME = "python-ml-recommender"

TRIGGER_EVERY = int(os.environ.get("TRIGGER_EVERY", "5"))

review_counter = 0

async def main():
    nc = await nats.connect(os.environ.get("NATS_URL", "nats://nats-srv:4222"))
    print(f"[{SERVICE_NAME}] Connected to NATS", flush=True)

    mongo_url = os.environ.get(
        "DATABASE_URL", "mongodb://watch-history-mongo-srv:27017/watch-history"
    )
    mongo_client = MongoClient(mongo_url)
    db = mongo_client.get_default_database()
    print(f"[{SERVICE_NAME}] Connected to MongoDB: {db.name}", flush=True)

    js = nc.jetstream()

    async def rating_updated_handler(msg):
        global review_counter
        try:
            data = json.loads(msg.data.decode())
            movie_id = data.get("movieId")
            avg_rating = data.get("averageRating")
            review_count = data.get("reviewCount")

            review_counter += 1 

            print(f"[{SERVICE_NAME}] Received rating update for {movie_id}: {avg_rating} ({review_count} reviews)", flush=True)
            
            if review_counter % TRIGGER_EVERY == 0:
                print(
                    f"[{SERVICE_NAME}] Trigger at {review_counter} reviews",
                    flush=True,
                )

            await msg.ack()
        except Exception as e:
            print(f"[{SERVICE_NAME}] Error processing message: {e}", flush=True)

    sub = await js.pull_subscribe(
        subject="vodapp.movie:rating-updated",
        durable="python-rating-consumer",
        stream="VODAPP",
    )
    print(f"[{SERVICE_NAME}] Subscribed to vodapp.movie:rating-updated", flush=True)

    while True:
        try:
            msgs = await sub.fetch(5, timeout=2)
            for msg in msgs:
                await rating_updated_handler(msg)
        except TimeoutError:
            continue
        except Exception as e:
            print(f"[{SERVICE_NAME}] Fetch error: {e}", flush=True)
            await asyncio.sleep(1)

if __name__ == "__main__":
    asyncio.run(main())