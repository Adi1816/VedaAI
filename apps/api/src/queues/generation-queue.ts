import { Queue, QueueEvents } from "bullmq";
import { Redis } from "ioredis";
import type { AssignmentRecord } from "@vedaai/shared";
import { config, GENERATION_QUEUE } from "../config.js";
import type { RealtimeHub } from "../realtime/hub.js";
import type { AssignmentStore } from "../storage/assignment-store.js";
import { generateQuestionPaper } from "../services/generator.js";
import { invalidateCache } from "../services/cache.js";

export interface GenerationQueue {
  enqueue(assignment: AssignmentRecord): Promise<void>;
}

export async function createGenerationQueue(store: AssignmentStore, hub: RealtimeHub): Promise<GenerationQueue> {
  if (!config.redisUrl) {
    console.info("[queue] REDIS_URL missing. Using inline generation runner.");
    return new InlineGenerationQueue(store, hub);
  }

  const pingClient = new Redis(config.redisUrl, { maxRetriesPerRequest: null });
  const connection = redisConnectionOptions(config.redisUrl);

  try {
    await pingClient.ping();
    const queue = new Queue(GENERATION_QUEUE, { connection });
    const events = new QueueEvents(GENERATION_QUEUE, { connection });

    events.on("progress", async ({ jobId, data }) => {
      const assignmentId = String(jobId);
      const progress = typeof data === "number" ? data : Number((data as { progress?: number })?.progress ?? 30);
      const record = await store.updateStatus(assignmentId, "generating", progress, "AI is drafting sections");
      if (record) hub.broadcast({ type: "assignment:progress", assignment: record });
    });

    events.on("completed", async ({ jobId }) => {
      const record = await store.get(String(jobId));
      if (record) hub.broadcast({ type: "assignment:completed", assignment: record });
    });

    events.on("failed", async ({ jobId, failedReason }) => {
      const record = await store.updateStatus(String(jobId), "failed", 100, "Generation failed", failedReason);
      if (record) hub.broadcast({ type: "assignment:failed", assignment: record });
    });

    console.info("[queue] Connected to Redis/BullMQ.");
    return {
      async enqueue(assignment) {
        await queue.add(
          "generate-paper",
          { assignmentId: assignment.id },
          {
            jobId: assignment.id,
            attempts: 2,
            backoff: { type: "exponential", delay: 1500 },
            removeOnComplete: 100,
            removeOnFail: 50
          }
        );
      }
    };
  } catch (error) {
    console.warn("[queue] Redis unavailable. Falling back to inline runner.", error);
    await pingClient.quit().catch(() => undefined);
    return new InlineGenerationQueue(store, hub);
  }
}

class InlineGenerationQueue implements GenerationQueue {
  constructor(
    private readonly store: AssignmentStore,
    private readonly hub: RealtimeHub
  ) {}

  async enqueue(assignment: AssignmentRecord) {
    setTimeout(() => {
      void this.run(assignment.id);
    }, 250);
  }

  private async run(assignmentId: string) {
    try {
      let record = await this.store.updateStatus(assignmentId, "generating", 18, "Reading assignment settings");
      if (record) this.hub.broadcast({ type: "assignment:progress", assignment: record });

      await delay(450);
      record = await this.store.updateStatus(assignmentId, "generating", 48, "Building structured AI prompt");
      if (record) this.hub.broadcast({ type: "assignment:progress", assignment: record });

      const assignment = await this.store.get(assignmentId);
      if (!assignment) throw new Error("Assignment not found");

      await delay(450);
      record = await this.store.updateStatus(assignmentId, "generating", 72, "Generating questions and answer key");
      if (record) this.hub.broadcast({ type: "assignment:progress", assignment: record });

      const paper = await generateQuestionPaper(assignment.input);
      const completed = await this.store.saveResult(assignmentId, paper);
      await invalidateCache(`assignment:${assignmentId}`);
      if (completed) this.hub.broadcast({ type: "assignment:completed", assignment: completed });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Generation failed";
      const failed = await this.store.updateStatus(assignmentId, "failed", 100, "Generation failed", message);
      if (failed) this.hub.broadcast({ type: "assignment:failed", assignment: failed });
    }
  }
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
