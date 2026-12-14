import express from "express";
import helmet from "helmet";
import "express-async-errors";
import bodyparser from "body-parser";
import cookieSession from "cookie-session";
import { constants } from "./constants/general.js";
import { VectorQueryRouter } from "./routes/VectorQuery.js";
import { initializeCSV } from "./services/loadCSVtoDB.js";
import { MoviePlayedRouter } from "./routes/MoviePlayed.js";
import { BestRatedRouter } from "./routes/BestRated.js";
import { createVectorSearch } from "./services/createIndex.js";
import { natsWrapperClient } from "./nats-client.js";
import { MovieUploadedListener } from "./events/listeners/movie-uploaded-listener.js";
import { MovieDeletedListener } from "./events/listeners/movie-deleted-listener.js";
import { MovieRatingUpdatedListener } from "./events/listeners/movie-rating-updated-listener.js";
import { MLRecommendationsUpdatedListener } from "./events/listeners/ml-recommendations-updated-listener.js";
import { Subjects } from "@robstipic/middlewares";
import { natsQueues } from "./constants/queues.js";

const { json } = bodyparser;
const app = express();
app.set("trust proxy", true); //ingress-nginx uses proxies
app.use(helmet());
app.use(json());
app.use(
  cookieSession({
    signed: false,
    secure: true,
    maxAge: constants.cookieAge, //12 H
  }),
);
app.use(VectorQueryRouter);
app.use(BestRatedRouter);
app.use(MoviePlayedRouter);

app.all("*", (req, res) => {
  res.status(404).send("Route not found");
});
const startApp = async () => {
  if (!process.env.JWT_PRIVATE_KEY) {
    throw new Error("JWT_PRIVATE_KEY must be defined");
  }
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY must be defined");
  }
  if (!process.env.DATABASE_NAME) {
    throw new Error("DATABASE_NAME must be defined");
  }
  if (!process.env.COLLECTION_NAME) {
    throw new Error("COLLECTION_NAME must be defined");
  }
  if (!process.env.MONGOATLAS_URL) {
    throw new Error("MONGOATLAS_URL must be defined");
  }
  try {
    await natsWrapperClient.connect(process.env.NATS_URL);
    console.log("connected to NATS");
    process.on("SIGINT", () => natsWrapperClient.close());
    process.on("SIGTERM", () => natsWrapperClient.close());
    new MovieUploadedListener(
      natsWrapperClient.jsClient,
      Subjects.MovieUploaded,
      natsQueues.MovieUploaded,
    ).listen();
    new MovieDeletedListener(
      natsWrapperClient.jsClient,
      Subjects.MovieDeleted,
      natsQueues.MovieDeleted,
    ).listen();
    new MovieRatingUpdatedListener(
      natsWrapperClient.jsClient,
      Subjects.MovieRatingUpdated,
      natsQueues.MovieRatingUpdated,
    ).listen();
    new MLRecommendationsUpdatedListener(
      natsWrapperClient.jsClient,
      Subjects.MLRecommendationsUpdated,
      natsQueues.MLRecommendationsUpdated,
    ).listen();

    app.listen(3000, () => {
      console.log("Server up and running on port 3000!");
    });
    await initializeCSV();
    createVectorSearch();
  } catch (error) {
    console.log("[ERROR_CONNECTING_TO_DATABASE/NATS_SERVER", error);
  }
};

startApp();
