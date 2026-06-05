export type QuestionTypeName =
  | "Multiple Choice Questions"
  | "Short Questions"
  | "Diagram/Graph-Based Questions"
  | "Numerical Problems"
  | "Long Answer Questions"
  | "Case Study Questions";

export type Difficulty = "easy" | "medium" | "hard";

export type AssignmentStatus = "queued" | "generating" | "completed" | "failed";

export interface QuestionTypeConfig {
  id: string;
  type: QuestionTypeName;
  count: number;
  marks: number;
}

export interface AssignmentInput {
  title: string;
  schoolName: string;
  subject: string;
  grade: string;
  dueDate: string;
  durationMinutes: number;
  questionTypes: QuestionTypeConfig[];
  instructions: string;
  sourceText?: string;
  fileName?: string;
}

export interface GeneratedQuestion {
  id: string;
  text: string;
  difficulty: Difficulty;
  marks: number;
  answer: string;
  type: QuestionTypeName;
}

export interface QuestionSection {
  id: string;
  title: string;
  instruction: string;
  questions: GeneratedQuestion[];
}

export interface QuestionPaper {
  title: string;
  schoolName: string;
  subject: string;
  grade: string;
  durationMinutes: number;
  maximumMarks: number;
  generalInstructions: string[];
  sections: QuestionSection[];
  generatedAt: string;
}

export interface AssignmentRecord {
  id: string;
  input: AssignmentInput;
  status: AssignmentStatus;
  progress: number;
  statusMessage: string;
  createdAt: string;
  updatedAt: string;
  paper?: QuestionPaper;
  error?: string;
}

export interface AssignmentSummary {
  id: string;
  title: string;
  subject: string;
  dueDate: string;
  createdAt: string;
  status: AssignmentStatus;
  totalQuestions: number;
  totalMarks: number;
}

export type RealtimeMessage =
  | {
      type: "assignment:queued" | "assignment:progress" | "assignment:completed" | "assignment:failed";
      assignment: AssignmentRecord;
    }
  | {
      type: "connected";
      message: string;
    };

export const DEFAULT_QUESTION_TYPES: QuestionTypeConfig[] = [
  { id: "mcq", type: "Multiple Choice Questions", count: 4, marks: 1 },
  { id: "short", type: "Short Questions", count: 3, marks: 2 },
  { id: "diagram", type: "Diagram/Graph-Based Questions", count: 5, marks: 5 },
  { id: "numerical", type: "Numerical Problems", count: 5, marks: 5 }
];

export function totalQuestions(types: QuestionTypeConfig[]) {
  return types.reduce((sum, item) => sum + item.count, 0);
}

export function totalMarks(types: QuestionTypeConfig[]) {
  return types.reduce((sum, item) => sum + item.count * item.marks, 0);
}
