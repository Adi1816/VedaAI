import mongoose, { Schema, type Model } from "mongoose";
import type { AssignmentInput, AssignmentRecord, AssignmentStatus, QuestionPaper } from "@vedaai/shared";
import { totalMarks, totalQuestions } from "@vedaai/shared";

export interface AssignmentStore {
  create(input: AssignmentInput): Promise<AssignmentRecord>;
  list(): Promise<AssignmentRecord[]>;
  get(id: string): Promise<AssignmentRecord | null>;
  updateStatus(id: string, status: AssignmentStatus, progress: number, statusMessage: string, error?: string): Promise<AssignmentRecord | null>;
  saveResult(id: string, paper: QuestionPaper): Promise<AssignmentRecord | null>;
  delete(id: string): Promise<boolean>;
}

function now() {
  return new Date().toISOString();
}

function createId() {
  return `asmt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function summarize(record: AssignmentRecord) {
  return {
    id: record.id,
    title: record.input.title,
    subject: record.input.subject,
    dueDate: record.input.dueDate,
    createdAt: record.createdAt,
    status: record.status,
    totalQuestions: totalQuestions(record.input.questionTypes),
    totalMarks: totalMarks(record.input.questionTypes)
  };
}

export class MemoryAssignmentStore implements AssignmentStore {
  private assignments = new Map<string, AssignmentRecord>();

  async create(input: AssignmentInput) {
    const stamp = now();
    const record: AssignmentRecord = {
      id: createId(),
      input,
      status: "queued",
      progress: 5,
      statusMessage: "Queued for AI generation",
      createdAt: stamp,
      updatedAt: stamp
    };
    this.assignments.set(record.id, record);
    return record;
  }

  async list() {
    return [...this.assignments.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async get(id: string) {
    return this.assignments.get(id) ?? null;
  }

  async updateStatus(id: string, status: AssignmentStatus, progress: number, statusMessage: string, error?: string) {
    const current = this.assignments.get(id);
    if (!current) return null;
    const updated = { ...current, status, progress, statusMessage, error, updatedAt: now() };
    this.assignments.set(id, updated);
    return updated;
  }

  async saveResult(id: string, paper: QuestionPaper) {
    const current = this.assignments.get(id);
    if (!current) return null;
    const updated: AssignmentRecord = {
      ...current,
      status: "completed",
      progress: 100,
      statusMessage: "Question paper generated",
      paper,
      updatedAt: now()
    };
    this.assignments.set(id, updated);
    return updated;
  }

  async delete(id: string) {
    return this.assignments.delete(id);
  }
}

const assignmentSchema = new Schema<AssignmentRecord>(
  {
    id: { type: String, unique: true, index: true, required: true },
    input: { type: Schema.Types.Mixed, required: true },
    status: { type: String, required: true },
    progress: { type: Number, required: true },
    statusMessage: { type: String, required: true },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
    paper: { type: Schema.Types.Mixed },
    error: { type: String }
  },
  { versionKey: false }
);

const AssignmentModel: Model<AssignmentRecord> =
  (mongoose.models.Assignment as Model<AssignmentRecord> | undefined) ?? mongoose.model<AssignmentRecord>("Assignment", assignmentSchema);

export class MongoAssignmentStore implements AssignmentStore {
  async create(input: AssignmentInput) {
    const stamp = now();
    const record: AssignmentRecord = {
      id: createId(),
      input,
      status: "queued",
      progress: 5,
      statusMessage: "Queued for AI generation",
      createdAt: stamp,
      updatedAt: stamp
    };
    await AssignmentModel.create(record);
    return record;
  }

  async list() {
    return AssignmentModel.find().sort({ createdAt: -1 }).lean<AssignmentRecord[]>();
  }

  async get(id: string) {
    return AssignmentModel.findOne({ id }).lean<AssignmentRecord | null>();
  }

  async updateStatus(id: string, status: AssignmentStatus, progress: number, statusMessage: string, error?: string) {
    return AssignmentModel.findOneAndUpdate(
      { id },
      { $set: { status, progress, statusMessage, error, updatedAt: now() } },
      { new: true }
    ).lean<AssignmentRecord | null>();
  }

  async saveResult(id: string, paper: QuestionPaper) {
    return AssignmentModel.findOneAndUpdate(
      { id },
      {
        $set: {
          status: "completed",
          progress: 100,
          statusMessage: "Question paper generated",
          paper,
          updatedAt: now()
        },
        $unset: { error: "" }
      },
      { new: true }
    ).lean<AssignmentRecord | null>();
  }

  async delete(id: string) {
    const result = await AssignmentModel.deleteOne({ id });
    return result.deletedCount > 0;
  }
}

export async function createAssignmentStore(mongoUri?: string): Promise<AssignmentStore> {
  if (!mongoUri) {
    console.info("[store] MONGODB_URI missing. Using in-memory assignment store.");
    return new MemoryAssignmentStore();
  }

  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 2500 });
    console.info("[store] Connected to MongoDB.");
    return new MongoAssignmentStore();
  } catch (error) {
    console.warn("[store] MongoDB unavailable. Falling back to memory store.", error);
    return new MemoryAssignmentStore();
  }
}

export function toSummary(record: AssignmentRecord) {
  return summarize(record);
}
