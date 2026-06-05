import type {
  AssignmentInput,
  Difficulty,
  GeneratedQuestion,
  QuestionPaper,
  QuestionSection,
  QuestionTypeConfig
} from "@vedaai/shared";
import { totalMarks } from "@vedaai/shared";
import { config } from "../config.js";

const difficultyCycle: Difficulty[] = ["easy", "medium", "hard", "medium"];

export function buildStructuredPrompt(input: AssignmentInput) {
  return [
    "You are VedaAI, an expert assessment creator for Indian schools.",
    "Return only valid JSON matching this exact schema:",
    "{ title, schoolName, subject, grade, durationMinutes, maximumMarks, generalInstructions: string[], sections: [{ title, instruction, questions: [{ text, difficulty, marks, answer, type }] }] }",
    "Do not include markdown. Do not return prose outside JSON.",
    "",
    "Assignment:",
    JSON.stringify(
      {
        title: input.title,
        schoolName: input.schoolName,
        subject: input.subject,
        grade: input.grade,
        dueDate: input.dueDate,
        durationMinutes: input.durationMinutes,
        questionTypes: input.questionTypes,
        instructions: input.instructions,
        sourceText: input.sourceText?.slice(0, 6000) || "Use standard grade-appropriate NCERT-style concepts."
      },
      null,
      2
    )
  ].join("\n");
}

export async function generateQuestionPaper(input: AssignmentInput): Promise<QuestionPaper> {
  if (config.llmApiKey && config.llmApiUrl) {
    const generated = await tryProviderGeneration(input);
    if (generated) return normalizePaper(generated, input);
  }

  return generateDeterministicPaper(input);
}

async function tryProviderGeneration(input: AssignmentInput): Promise<QuestionPaper | null> {
  try {
    const response = await fetch(config.llmApiUrl!, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.llmApiKey}`
      },
      body: JSON.stringify({
        model: config.llmModel,
        messages: [
          { role: "system", content: "You produce valid JSON only." },
          { role: "user", content: buildStructuredPrompt(input) }
        ],
        temperature: 0.35,
        response_format: { type: "json_object" }
      })
    });

    if (!response.ok) {
      console.warn("[ai] Provider failed", response.status, await response.text());
      return null;
    }

    const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;
    return JSON.parse(content) as QuestionPaper;
  } catch (error) {
    console.warn("[ai] Provider generation failed. Using deterministic fallback.", error);
    return null;
  }
}

function normalizePaper(raw: QuestionPaper, input: AssignmentInput): QuestionPaper {
  const sections = raw.sections?.length ? raw.sections : generateSections(input);
  return {
    title: raw.title || input.title,
    schoolName: raw.schoolName || input.schoolName,
    subject: raw.subject || input.subject,
    grade: raw.grade || input.grade,
    durationMinutes: raw.durationMinutes || input.durationMinutes,
    maximumMarks: raw.maximumMarks || totalMarks(input.questionTypes),
    generalInstructions: raw.generalInstructions?.length
      ? raw.generalInstructions
      : ["All questions are compulsory unless stated otherwise.", "Write answers neatly and show steps where applicable."],
    sections,
    generatedAt: new Date().toISOString()
  };
}

function generateDeterministicPaper(input: AssignmentInput): QuestionPaper {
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
      "Show working steps for numerical problems."
    ],
    sections: generateSections(input),
    generatedAt: new Date().toISOString()
  };
}

function generateSections(input: AssignmentInput): QuestionSection[] {
  return input.questionTypes.map((typeConfig, index) => {
    const label = String.fromCharCode(65 + index);
    const questions = createQuestions(typeConfig, input, index);
    return {
      id: `section-${label.toLowerCase()}`,
      title: `Section ${label}`,
      instruction: instructionFor(typeConfig),
      questions
    };
  });
}

function createQuestions(typeConfig: QuestionTypeConfig, input: AssignmentInput, sectionIndex: number): GeneratedQuestion[] {
  return Array.from({ length: typeConfig.count }, (_, index) => {
    const difficulty = difficultyCycle[(index + sectionIndex) % difficultyCycle.length] ?? "medium";
    const topic = inferTopic(input);
    return {
      id: `${typeConfig.id}-${index + 1}`,
      text: questionText(typeConfig.type, topic, input.subject, index),
      difficulty,
      marks: typeConfig.marks,
      answer: answerText(typeConfig.type, topic, input.subject),
      type: typeConfig.type
    };
  });
}

function inferTopic(input: AssignmentInput) {
  const text = `${input.instructions} ${input.sourceText ?? ""}`.toLowerCase();
  if (text.includes("electric")) return "electricity and circuits";
  if (text.includes("fraction")) return "fractions";
  if (text.includes("photosynthesis")) return "photosynthesis";
  if (text.includes("grammar")) return "grammar usage";
  return input.title.replace(/^(quiz|assessment|test)\s+on\s+/i, "").trim() || input.subject;
}

function questionText(type: string, topic: string, subject: string, index: number) {
  const n = index + 1;
  if (type === "Multiple Choice Questions") {
    return `Choose the correct option: Which statement best explains ${topic} in ${subject}?`;
  }
  if (type === "Diagram/Graph-Based Questions") {
    return `Draw and label a neat diagram or graph related to ${topic}, and explain the key parts.`;
  }
  if (type === "Numerical Problems") {
    return `Solve a numerical problem based on ${topic}. Clearly write the formula, substitution, and final answer.`;
  }
  if (type === "Long Answer Questions") {
    return `Explain ${topic} in detail with suitable examples and important terms.`;
  }
  if (type === "Case Study Questions") {
    return `Read a real-life situation involving ${topic} and answer the sub-parts with reasoning.`;
  }
  return `Q${n}. Define or explain one important concept from ${topic} in ${subject}.`;
}

function answerText(type: string, topic: string, subject: string) {
  if (type === "Multiple Choice Questions") {
    return `The correct option should identify the core principle of ${topic} and reject unrelated distractors.`;
  }
  if (type === "Numerical Problems") {
    return `Use the relevant ${subject} formula, substitute values carefully, and include units in the final answer.`;
  }
  return `A complete answer should define ${topic}, include a clear explanation, and provide a relevant example.`;
}

function instructionFor(typeConfig: QuestionTypeConfig) {
  const marks = typeConfig.marks === 1 ? "1 mark" : `${typeConfig.marks} marks`;
  if (typeConfig.type === "Multiple Choice Questions") return `Attempt all questions. Each question carries ${marks}.`;
  return `Attempt all questions. Each question carries ${marks}.`;
}
