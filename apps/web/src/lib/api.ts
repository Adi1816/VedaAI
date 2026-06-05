import type { AssignmentInput, AssignmentRecord, AssignmentSummary } from "@vedaai/shared";
import { generateLocalRecord } from "./local-generator";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:4000/api";

export async function listAssignments() {
  const response = await fetch(`${API_URL}/assignments`, { cache: "no-store" });
  if (!response.ok) throw new Error("Unable to load assignments");
  return (await response.json()) as { assignments: AssignmentSummary[]; records: AssignmentRecord[] };
}

export async function createAssignment(input: AssignmentInput) {
  try {
    const response = await fetch(`${API_URL}/assignments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input)
    });
    if (!response.ok) throw new Error(await response.text());
    return ((await response.json()) as { assignment: AssignmentRecord }).assignment;
  } catch (error) {
    console.warn("API unavailable. Using browser preview generator.", error);
    await new Promise((resolve) => setTimeout(resolve, 900));
    return generateLocalRecord(input);
  }
}

export async function regenerateAssignment(record: AssignmentRecord) {
  if (record.id.startsWith("local_")) {
    await new Promise((resolve) => setTimeout(resolve, 800));
    return generateLocalRecord(record.input);
  }

  const response = await fetch(`${API_URL}/assignments/${record.id}/regenerate`, { method: "POST" });
  if (!response.ok) throw new Error("Unable to regenerate assignment");
  return ((await response.json()) as { assignment: AssignmentRecord }).assignment;
}

export async function removeAssignment(id: string) {
  if (id.startsWith("local_")) return;

  const response = await fetch(`${API_URL}/assignments/${id}`, { method: "DELETE" });
  if (!response.ok && response.status !== 404) throw new Error("Unable to delete assignment");
}

export async function downloadAssignmentPdf(record: AssignmentRecord) {
  if (record.id.startsWith("local_")) {
    window.print();
    return;
  }

  const response = await fetch(`${API_URL}/assignments/${record.id}/pdf`);
  if (!response.ok) throw new Error("PDF is not ready yet");
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${record.input.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`;
  anchor.click();
  URL.revokeObjectURL(url);
}
