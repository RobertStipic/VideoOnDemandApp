import mongoose from "mongoose";

const MoviesSchema = new mongoose.Schema(
  {
    Title: {
      type: String,
      required: true,
    },
    Year: {
      type: Number,
      required: true,
    },
    Runtime: {
      type: String,
      required: true,
    },
    Poster: {
      type: String,
      required: true,
    },
    movieId: {
      type: String,
      required: true,
    },
    Genre: {
      type: String,
      required: true,
    },
    Actors: {
      type: String,
      required: true,
    },
    Plot: {
      type: String,
      required: true,
    },
    Language: {
      type: String,
      required: true,
    },
    imdbRating: {
      type: String,
      required: true,
    },
    averageRating: {
      type: Number,
      default: 0,
    },
    reviewCount: {
      type: Number,
      default: 0,
    },
  },
  { versionKey: false },
);

const Movie = mongoose.model("Movies", MoviesSchema);

export { Movie };
