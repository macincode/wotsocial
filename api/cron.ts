/**
 * Scheduled publishing.
 *
 * This previously queried a Firestore `scheduledPosts` collection while the
 * app wrote its posts to SQLite or Postgres — two unrelated datastores, so
 * nothing scheduled in the app was ever picked up and posts sat at "scheduled"
 * indefinitely. It now reads the same table the calendar writes to, and
 * publishes through the encrypted platform connections.
 */
import express from "express";
import { publishDuePosts } from "../src/server/publisher";
import { advanceVideoJobs } from "../src/server/videoGenRoutes";
import { logger } from "../src/server/logging";

const app = express();
app.use(express.json());

app.get("/api/cron", async (req, res) => {
  // Vercel signs cron invocations with CRON_SECRET. Without it configured the
  // endpoint is open, which is only acceptable on a private deployment.
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (!secret) {
    logger.warn("CRON_SECRET is not set; /api/cron is callable by anyone who can reach it");
  }

  try {
    // Renders outlive the tab that started them, so the cron finishes them.
    // It runs first: a render that completes here can be published in the
    // same pass rather than waiting for the next one.
    const renders = await advanceVideoJobs(25);
    const summary = await publishDuePosts({ limit: 25 });

    if (summary.considered === 0 && renders.considered === 0) {
      return res.status(200).json({ message: "Nothing due.", renders, ...summary });
    }

    logger.info('scheduled run', {
      published: summary.published,
      failed: summary.failed,
      considered: summary.considered,
      rendersCompleted: renders.completed,
      rendersFailed: renders.failed
    });

    res.status(200).json({
      message: `Published ${summary.published} of ${summary.considered} due post(s). ` +
        `Advanced ${renders.considered} render(s).`,
      renders,
      ...summary
    });
  } catch (error) {
    logger.error("scheduled publishing failed", { detail: (error as Error).message });
    res.status(500).json({ error: (error as Error).message || "Internal Server Error" });
  }
});

export default app;
