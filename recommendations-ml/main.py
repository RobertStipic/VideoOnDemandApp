import asyncio
import json
import os
import nats
import pandas as pd
from nats.errors import TimeoutError
from pymongo import MongoClient
from sklearn.metrics.pairwise import cosine_similarity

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
                    f"[{SERVICE_NAME}] [TRIGGER] Reached {review_counter} reviews",
                    flush=True,
                )

                all_reviews = list(
                    db.reviews.find({}, {"movieId": 1, "rating": 1, "_id": 0})
                )

                if all_reviews:
                    df = pd.DataFrame(all_reviews)
                    stats = (
                        df.groupby("movieId")["rating"]
                        .agg(["mean", "count"])
                        .reset_index()
                    )
                    stats.columns = ["movieId", "averageRating", "reviewCount"]
                    top3 = stats.nlargest(3, "averageRating")
                    print(
                        f"[{SERVICE_NAME}] Top 3 movies:\n{top3.to_string()}",
                        flush=True,
                    )
                    movies_collection = db.movies
                    movie_genres = {}
                    for movie_id in stats["movieId"].tolist():
                        movie_doc = movies_collection.findOne(
                            {"movieId": movie_id}, {"Genre": 1, "_id": 0}
                        )
                        if movie_doc and movie_doc.get("Genre"):
                            movie_genres[movie_id] = movie_doc["Genre"]

                    if movie_genres:
                        genre_df = pd.DataFrame(
                            [
                                {"movieId": mid, "Genre": genre}
                                for mid, genre in movie_genres.items()
                            ]
                        )
                        genre_vectors = pd.get_dummies(
                            genre_df["Genre"].str.get_dummies(sep=", ")
                        )
                        similarity_matrix = cosine_similarity(genre_vectors)
                        top_movie_id = top3.iloc[0]["movieId"]
                        top_movie_index = genre_df[
                            genre_df["movieId"] == top_movie_id
                        ].index[0]
                        similar_indices = similarity_matrix[top_movie_index].argsort()[
                            ::-1
                        ][1:4]  
                        similar_movies = genre_df.iloc[similar_indices][
                            "movieId"
                        ].tolist()

                        print(
                            f"[{SERVICE_NAME}] Movies similar to {top_movie_id}: {similar_movies}",
                            flush=True,
                        )
                    recommendations = [
                        {
                            "movieId": row["movieId"],
                            "averageRating": round(float(row["averageRating"]), 2),
                            "reviewCount": int(row["reviewCount"]),
                        }
                        for _, row in top3.iterrows()
                    ]

                    await js.publish(
                        "vodapp.ml:recommendations-updated",
                        json.dumps({
                            "recommendations": recommendations,
                            "triggeredAt": review_counter,
                        }).encode(),
                    )
                    print(
                        f"[{SERVICE_NAME}] Published {len(recommendations)} recommendations to NATS",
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