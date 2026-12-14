import express from "express";
import { client } from "../db.js";

const BestRatedRouter = express.Router();

BestRatedRouter.get("/recommendations/best-rated", async (req, res) => {
  try {
    const db = client.db(process.env.DATABASE_NAME);
    const collection = db.collection("ml_recommendations");

    const recommendations = await collection
      .find({})
      .sort({ rank: 1 })
      .limit(3)
      .toArray();

    const moviesCollection = db.collection(process.env.COLLECTION_NAME);
    const movies = [];

    for (const rec of recommendations) {
      const movie = await moviesCollection.findOne(
        { imdbID: rec.movieId },
        {
          projection: {
            _id: 0,
            Title: 1,
            Poster: 1,
            Year: 1,
            Runtime: 1,
            Genre: 1,
            Plot: 1,
            Language: 1,
            Actors: 1,
            imdbRating: 1,
            imdbID: 1,
            averageRating: 1,
            reviewCount: 1,
          },
        },
      );
      if (movie) {
        movies.push({ ...movie, mlRank: rec.rank });
      }
    }

    res.status(200).send(movies);
  } catch (error) {
    console.error(error);
    res.status(500).send("Error fetching best rated movies");
  }
});

export { BestRatedRouter };
