import type { AssignmentInput, AssignmentRecord, Difficulty, QuestionPaper, QuestionTypeConfig } from "@vedaai/shared";
import { totalMarks } from "@vedaai/shared";

const difficulties: Difficulty[] = ["easy", "medium", "hard", "medium"];

export function generateLocalRecord(input: AssignmentInput): AssignmentRecord {
  const stamp = new Date().toISOString();
  return {
    id: `local_${Date.now().toString(36)}`,
    input,
    status: "completed",
    progress: 100,
    statusMessage: "Generated in browser preview mode",
    createdAt: stamp,
    updatedAt: stamp,
    paper: generateLocalPaper(input)
  };
}

export function generateLocalPaper(input: AssignmentInput): QuestionPaper {
  return {
    title: input.title,
    schoolName: input.schoolName,
    subject: input.subject,
    grade: input.grade,
    durationMinutes: input.durationMinutes,
    maximumMarks: totalMarks(input.questionTypes),
    generalInstructions: [
      "All questions are compulsory unless stated otherwise.",
      "Read each question carefully before answering.",
      "Write answers neatly and show working steps wherever required."
    ],
    sections: input.questionTypes.map((item, sectionIndex) => {
      const label = String.fromCharCode(65 + sectionIndex);
      return {
        id: `section-${label.toLowerCase()}`,
        title: `Section ${label}`,
        instruction: `Attempt all questions. Each question carries ${item.marks} ${item.marks === 1 ? "mark" : "marks"}.`,
        questions: createQuestions(item, input, sectionIndex)
      };
    }),
    generatedAt: stamp()
  };
}

function createQuestions(item: QuestionTypeConfig, input: AssignmentInput, sectionIndex: number) {
  const topic = inferTopic(input);
  return Array.from({ length: item.count }, (_, index) => {
    const difficulty = difficulties[(index + sectionIndex) % difficulties.length] ?? "medium";
    return {
      id: `${item.id}-${index + 1}`,
      text: questionFor(item.type, topic, input.subject, index + 1),
      difficulty,
      marks: item.marks,
      answer: `A strong answer should explain ${topic}, use correct ${input.subject} terms, and include a suitable example or step.`,
      type: item.type
    };
  });
}

function questionFor(type: string, topic: string, subject: string, index: number) {
  if (type === "Multiple Choice Questions") return `Choose the correct option for a concept related to ${topic} in ${subject}.`;
  if (type === "Diagram/Graph-Based Questions") return `Draw and label a diagram or graph that explains ${topic}.`;
  if (type === "Numerical Problems") return `Solve a numerical problem from ${topic}, showing the formula and final answer with units.`;
  if (type === "Case Study Questions") return `Read a short case based on ${topic} and answer all sub-parts with reasoning.`;
  if (type === "Long Answer Questions") return `Explain ${topic} in detail with definitions, examples, and key points.`;
  return `${index}. Define or explain an important idea from ${topic}.`;
}

function inferTopic(input: AssignmentInput) {
  const text = `${input.title} ${input.instructions} ${input.sourceText ?? ""}`.toLowerCase();
  if (text.includes("electric")) return "electricity";
  if (text.includes("photosynthesis")) return "photosynthesis";
  if (text.includes("fraction")) return "fractions";
  return input.title.replace(/^(quiz|assessment|test)\s+on\s+/i, "").trim() || input.subject;
}

function stamp() {
  return new Date().toISOString();
}
