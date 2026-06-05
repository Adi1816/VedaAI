import "dotenv/config";
import { Worker } from "bullmq";
import { Redis } from "ioredis";
import { config, GENERATION_QUEUE } from "./config.js";
import { generateQuestionPaper } from "./services/generator.js";
import { createAssignmentStore } from "./storage/assignment-store.js";
import { invalidateCache } from "./services/cache.js";

async function main() {
  if (!config.redisUrl) {
    console.info("[worker] REDIS_URL missing. Worker is not needed because API uses inline generation.");
    return;
  }

  const store = await createAssignmentStore(config.mongoUri);
  const pingClient = new Redis(config.redisUrl, { maxRetriesPerRequest: null });
  await pingClient.ping();
  await pingClient.quit();
  const connection = redisConnectionOptions(config.redisUrl);

  const worker = new Worker(
    GENERATION_QUEUE,
    async (job) => {
      const assignmentId = String(job.data.assignmentId);
      await store.updateStatus(assignmentId, "generating", 18, "Reading assignment settings");
      await job.updateProgress(18);

      const assignment = await store.get(assignmentId);
      if (!assignment) throw new Error("Assignment not found");

      await store.updateStatus(assignmentId, "generating", 48, "Building structured AI prompt");
      await job.updateProgress(48);

      const paper = await generateQuestionPaper(assignment.input);

      await store.updateStatus(assignmentId, "generating", 86, "Saving question paper");
      await job.updateProgress(86);

      await store.saveResult(assignmentId, paper);
      await invalidateCache(`assignment:${assignmentId}`);
      await job.updateProgress(100);

      return { assignmentId };
    },
    { connection, concurrency: 2 }
  );

  worker.on("completed", (job) => console.info(`[worker] completed ${job.id}`));
  worker.on("failed", (job, error) => console.error(`[worker] failed ${job?.id}`, error));

  console.info("[worker] BullMQ generation worker running.");
}

function redisConnectionOptions(url: string) {
  const parsed = new URL(url);
  return {
    host: parsed.hostname,
    port: Number(parsed.port || 6379),
    username: parsed.username || undefined,
    password: parsed.password || undefined,
    maxRetriesPerRequest: null
  };
}

main().catch((error) => {
  console.error("[worker] fatal", error);
  process.exit(1);
});
