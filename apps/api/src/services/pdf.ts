import PDFDocument from "pdfkit";
import type { QuestionPaper } from "@vedaai/shared";

export function renderQuestionPaperPdf(paper: QuestionPaper) {
  const doc = new PDFDocument({ margin: 48, size: "A4", bufferPages: true });
  const chunks: Buffer[] = [];

  doc.on("data", (chunk: Buffer) => chunks.push(chunk));

  doc.font("Times-Bold").fontSize(18).text(paper.schoolName, { align: "center" });
  doc.moveDown(0.25);
  doc.fontSize(12).text(`Subject: ${paper.subject}`, { align: "center" });
  doc.text(`Class: ${paper.grade}`, { align: "center" });
  doc.moveDown();
  doc.font("Times-Roman").fontSize(10);
  doc.text(`Time Allowed: ${paper.durationMinutes} minutes`, { continued: true });
  doc.text(`Maximum Marks: ${paper.maximumMarks}`, { align: "right" });
  doc.moveDown();

  paper.generalInstructions.forEach((instruction) => {
    doc.text(`• ${instruction}`);
  });

  doc.moveDown();
  doc.text("Name: __________________________");
  doc.text("Roll Number: ____________________");
  doc.text("Section: ________________________");
  doc.moveDown();

  for (const section of paper.sections) {
    ensureSpace(doc, 130);
    doc.font("Times-Bold").fontSize(13).text(section.title, { align: "center" });
    doc.moveDown(0.5);
    doc.font("Times-Bold").fontSize(10).text(section.instruction);
    doc.moveDown(0.4);
    section.questions.forEach((question, index) => {
      ensureSpace(doc, 55);
      doc.font("Times-Roman").fontSize(10).text(`${index + 1}. [${labelDifficulty(question.difficulty)}] ${question.text} [${question.marks} Marks]`, {
        lineGap: 3
      });
      doc.moveDown(0.35);
    });
    doc.moveDown(0.6);
  }

  ensureSpace(doc, 160);
  doc.font("Times-Bold").fontSize(11).text("End of Question Paper");
  doc.moveDown();
  doc.fontSize(13).text("Answer Key:");
  doc.moveDown(0.4);
  doc.font("Times-Roman").fontSize(9);
  let answerIndex = 1;
  for (const section of paper.sections) {
    for (const question of section.questions) {
      ensureSpace(doc, 45);
      doc.text(`${answerIndex}. ${question.answer}`, { lineGap: 2 });
      doc.moveDown(0.35);
      answerIndex += 1;
    }
  }

  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i += 1) {
    doc.switchToPage(i);
    doc.font("Times-Roman").fontSize(8).text(`Page ${i + 1} of ${range.count}`, 48, doc.page.height - 36, {
      align: "center"
    });
  }

  doc.end();

  return new Promise<Buffer>((resolve) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
  });
}

function ensureSpace(doc: PDFKit.PDFDocument, height: number) {
  if (doc.y + height > doc.page.height - doc.page.margins.bottom) doc.addPage();
}

function labelDifficulty(difficulty: string) {
  if (difficulty === "hard") return "Hard";
  if (difficulty === "medium") return "Moderate";
  return "Easy";
}
