import { z } from "zod";

const questionTypeSchema = z.object({
  id: z.string().min(1),
  type: z.enum([
    "Multiple Choice Questions",
    "Short Questions",
    "Diagram/Graph-Based Questions",
    "Numerical Problems",
    "Long Answer Questions",
    "Case Study Questions"
  ]),
  count: z.coerce.number().int().positive().max(50),
  marks: z.coerce.number().int().positive().max(25)
});

export const assignmentInputSchema = z.object({
  title: z.string().min(3).max(120),
  schoolName: z.string().min(2).max(120),
  subject: z.string().min(2).max(80),
  grade: z.string().min(1).max(40),
  dueDate: z.string().min(8),
  durationMinutes: z.coerce.number().int().positive().max(360),
  questionTypes: z.array(questionTypeSchema).min(1).max(10),
  instructions: z.string().max(2000).default(""),
  sourceText: z.string().max(12000).optional(),
  fileName: z.string().max(255).optional()
});
