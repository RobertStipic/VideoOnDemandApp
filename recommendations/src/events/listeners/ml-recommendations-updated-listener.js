import { Listener } from "@robstipic/middlewares";
import { client } from "../../db.js";

export class MLRecommendationsUpdatedListener extends Listener {
  async onMessage(data, msg) {
    try {
      const { recommendations, triggeredAt } = data;

      const db = client.db(process.env.DATABASE_NAME);
      const collection = db.collection("ml_recommendations");

      await collection.deleteMany({});
      await collection.insertMany(
        recommendations.map((rec, index) => ({
          ...rec,
          rank: index + 1,
          triggeredAt,
          updatedAt: new Date(),
        })),
      );

      msg.ack();
    } catch (error) {
      console.error(
        "[recommendations] Error processing ML recommendations:",
        error,
      );
    }
  }
}
