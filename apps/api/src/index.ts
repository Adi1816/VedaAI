import express from "express";
import cors from "cors";
import multer from "multer";
import { createServer } from "node:http";
import type { AssignmentRecord } from "@vedaai/shared";
import { config } from "./config.js";
import { createGenerationQueue } from "./queues/generation-queue.js";
import { RealtimeHub } from "./realtime/hub.js";
import { getCachedJson, invalidateCache, setCachedJson } from "./services/cache.js";
import { renderQuestionPaperPdf } from "./services/pdf.js";
import { createAssignmentStore, toSummary } from "./storage/assignment-store.js";
import { assignmentInputSchema } from "./validation.js";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

async function main() {
  const app = express();
  const server = createServer(app);
  const hub = new RealtimeHub(server);
  const store = await createAssignmentStore(config.mongoUri);
  const queue = await createGenerationQueue(store, hub);

  app.use(cors({ origin: config.clientOrigins, credentials: true }));
  app.use(express.json({ limit: "2mb" }));

  app.get("/health", (_req, res) => {
    res.json({ ok: true, service: "vedaai-api", time: new Date().toISOString() });
  });

  app.get("/api/assignments", async (_req, res, next) => {
    try {
      const assignments = await store.list();
      res.json({ assignments: assignments.map(toSummary), records: assignments });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/assignments", upload.single("material"), async (req, res, next) => {
    try {
      const rawPayload = typeof req.body.payload === "string" ? JSON.parse(req.body.payload) : req.body;
      const parsed = assignmentInputSchema.parse({
        ...rawPayload,
        fileName: req.file?.originalname ?? rawPayload.fileName,
        sourceText: req.file?.buffer.toString("utf8").slice(0, 12000) ?? rawPayload.sourceText
      });

      const assignment = await store.create(parsed);
      hub.broadcast({ type: "assignment:queued", assignment });
      await queue.enqueue(assignment);

      res.status(202).json({ assignment });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/assignments/:id", async (req, res, next) => {
    try {
      const cacheKey = `assignment:${req.params.id}`;
      const cached = await getCachedJson<AssignmentRecord>(cacheKey);
      if (cached) {
        res.json({ assignment: cached, cached: true });
        return;
      }

      const assignment = await store.get(req.params.id);
      if (!assignment) {
        res.status(404).json({ error: "Assignment not found" });
        return;
      }

      await setCachedJson(cacheKey, assignment);
      res.json({ assignment, cached: false });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/assignments/:id/regenerate", async (req, res, next) => {
    try {
      const current = await store.get(req.params.id);
      if (!current) {
        res.status(404).json({ error: "Assignment not found" });
        return;
      }

      const assignment = await store.updateStatus(current.id, "queued", 5, "Queued for regeneration");
      if (!assignment) {
        res.status(404).json({ error: "Assignment not found" });
        return;
      }

      hub.broadcast({ type: "assignment:queued", assignment });
      await queue.enqueue(assignment);
      res.status(202).json({ assignment });
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/assignments/:id", async (req, res, next) => {
    try {
      const deleted = await store.delete(req.params.id);
      await invalidateCache(`assignment:${req.params.id}`);
      if (!deleted) {
        res.status(404).json({ error: "Assignment not found" });
        return;
      }

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/assignments/:id/pdf", async (req, res, next) => {
    try {
      const assignment = await store.get(req.params.id);
      if (!assignment?.paper) {
        res.status(404).json({ error: "Generated paper not found" });
        return;
      }

      const pdf = await renderQuestionPaperPdf(assignment.paper);
      const safeTitle = assignment.input.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="${safeTitle || "question-paper"}.pdf"`);
      res.send(pdf);
    } catch (error) {
      next(error);
    }
  });

  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const message = error instanceof Error ? error.message : "Unknown error";
    const status = message.includes("validation") || message.includes("Expected") ? 400 : 500;
    console.error("[api]", error);
    res.status(status).json({ error: message });
  });

  server.listen(config.port, () => {
    console.info(`[api] VedaAI API running on http://localhost:${config.port}`);
  });
}

main().catch((error) => {
  console.error("[api] fatal", error);
  process.exit(1);
});
