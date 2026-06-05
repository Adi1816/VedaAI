"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bell,
  Calendar,
  ChevronDown,
  CloudUpload,
  Download,
  Filter,
  Menu,
  Mic,
  Minus,
  MoreVertical,
  Plus,
  RefreshCw,
  Search,
  X
} from "lucide-react";
import type { AssignmentInput, AssignmentRecord, QuestionTypeConfig, QuestionTypeName } from "@vedaai/shared";
import { DEFAULT_QUESTION_TYPES, totalMarks, totalQuestions } from "@vedaai/shared";
import { downloadAssignmentPdf } from "@/lib/api";
import { useAssignmentStore } from "@/store/assignment-store";

const QUESTION_OPTIONS: QuestionTypeName[] = [
  "Multiple Choice Questions",
  "Short Questions",
  "Diagram/Graph-Based Questions",
  "Numerical Problems",
  "Long Answer Questions",
  "Case Study Questions"
];

const defaultInput: AssignmentInput = {
  title: "Quiz on Electricity",
  schoolName: "Delhi Public School, Sector-4, Bokaro",
  subject: "Science",
  grade: "8th",
  dueDate: "",
  durationMinutes: 45,
  questionTypes: DEFAULT_QUESTION_TYPES,
  instructions: "Generate a question paper for CBSE Grade 8 Science based on NCERT electricity chapters.",
  sourceText: ""
};

export function VedaApp() {
  const {
    records,
    selectedId,
    view,
    socketStatus,
    error,
    isSubmitting,
    load,
    connectRealtime,
    openCreate,
    openList,
    selectAssignment,
    deleteAssignment,
    submitAssignment,
    regenerate
  } = useAssignmentStore();

  useEffect(() => {
    void load();
    connectRealtime();
  }, [connectRealtime, load]);

  const selected = records.find((item) => item.id === selectedId) ?? records[0] ?? null;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [view, selectedId]);

  return (
    <main className="app-shell">
      <Sidebar active={view} count={records.length} onCreate={openCreate} onList={openList} />
      <section className="workspace">
        <MobileHeader />
        {view === "create" || (view !== "empty" && view !== "output") ? (
          <MobileTitleBar title={view === "create" ? "Create Assignment" : "Assignments"} onBack={openList} />
        ) : null}
        <TopBar title={view === "create" ? "Create Assignment" : view === "output" ? "Create New" : "Assignment"} onBack={openList} />
        {error ? <div className="inline-error">{error}</div> : null}

        {view === "create" ? (
          <AssignmentForm isSubmitting={isSubmitting} onCancel={openList} onSubmit={submitAssignment} />
        ) : view === "output" && selected ? (
          <OutputPage record={selected} socketStatus={socketStatus} onBack={openList} onRegenerate={regenerate} />
        ) : records.length > 0 ? (
          <AssignmentList records={records} onCreate={openCreate} onSelect={selectAssignment} onDelete={deleteAssignment} />
        ) : (
          <EmptyState onCreate={openCreate} />
        )}
      </section>
      <BottomNav active={view} onCreate={openCreate} onList={openList} />
    </main>
  );
}

function Brand() {
  return (
    <div className="brand" aria-label="VedaAI">
      <img className="brand-mark" src="/assets/veda/veda-logo.png" alt="" aria-hidden="true" />
      <span>VedaAI</span>
    </div>
  );
}

function Sidebar({
  active,
  count,
  onCreate,
  onList
}: {
  active: string;
  count: number;
  onCreate: () => void;
  onList: () => void;
}) {
  const nav = [
    { label: "Home", icon: "home" },
    { label: "My Groups", icon: "groups" },
    { label: "Assignments", icon: "assignments", active: true },
    { label: "AI Teacher's Toolkit", icon: "toolkit" },
    { label: "My Library", icon: "library" }
  ];

  return (
    <aside className="sidebar">
      <Brand />
      <button className="create-pill" type="button" onClick={onCreate}>
        <AssetIcon name="sparkle" />
        AI Teacher&apos;s Toolkit
      </button>
      <nav className="side-nav" aria-label="Primary">
        {nav.map((item) => {
          return (
            <button
              key={item.label}
              className={`side-link ${item.active ? "is-active" : ""}`}
              type="button"
              onClick={item.label === "Assignments" ? onList : undefined}
            >
              <AssetIcon name={item.icon} />
              <span>{item.label}</span>
              {item.label === "Assignments" && count > 0 ? <strong>{count}</strong> : null}
            </button>
          );
        })}
      </nav>
      <div className="sidebar-footer">
        <button className="side-link" type="button">
          <AssetIcon name="settings" />
          <span>Settings</span>
        </button>
        <div className="school-card">
          <img className="school-avatar" src="/assets/veda/school-crest.png" alt="" />
          <div>
            <strong>Delhi Public School</strong>
            <span>Bokaro Steel City</span>
          </div>
        </div>
      </div>
    </aside>
  );
}

function MobileHeader() {
  return (
    <header className="mobile-header">
      <Brand />
      <div className="mobile-actions">
        <button className="icon-button" type="button" aria-label="Notifications">
          <Bell size={20} />
          <span className="notify-dot" />
        </button>
        <img className="avatar" src="/assets/veda/avatar.png" alt="John Doe" />
        <button className="icon-button" type="button" aria-label="Menu">
          <Menu size={22} />
        </button>
      </div>
    </header>
  );
}

function MobileTitleBar({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="mobile-title-bar">
      <button className="round-button" type="button" onClick={onBack} aria-label="Back">
        <ArrowLeft size={22} />
      </button>
      <strong>{title}</strong>
      <span aria-hidden="true" />
    </div>
  );
}

function TopBar({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button className="round-button" type="button" onClick={onBack} aria-label="Back">
          <ArrowLeft size={22} />
        </button>
        <AssetIcon name="home topbar-grid" />
        <span>{title}</span>
      </div>
      <div className="topbar-right">
        <button className="icon-button" type="button" aria-label="Notifications">
          <Bell size={22} />
          <span className="notify-dot" />
        </button>
        <img className="avatar" src="/assets/veda/avatar.png" alt="John Doe" />
        <strong>John Doe</strong>
        <ChevronDown size={18} />
      </div>
    </header>
  );
}

function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="center-stage">
      <EmptyIllustration />
      <h1>No assignments yet</h1>
      <p>Create your first assignment to start collecting and grading student submissions. You can set up rubrics, define marking criteria, and let AI assist with grading.</p>
      <button className="black-button" type="button" onClick={onCreate}>
        <Plus size={20} />
        Create Your First Assignment
      </button>
    </div>
  );
}

function EmptyIllustration() {
  return (
    <span className="empty-illustration" aria-hidden="true">
      <img className="empty-art" src="/assets/veda/empty-assignments.png" alt="" />
    </span>
  );
}

function AssignmentList({
  records,
  onCreate,
  onSelect,
  onDelete
}: {
  records: AssignmentRecord[];
  onCreate: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => Promise<void>;
}) {
  const [query, setQuery] = useState("");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const filtered = records.filter((record) => record.input.title.toLowerCase().includes(query.toLowerCase()));

  return (
    <section className="list-view">
      <div className="section-heading">
        <span className="green-dot" />
        <div>
          <h1>Assignments</h1>
          <p>Manage and create assignments for your classes.</p>
        </div>
      </div>

      <div className="filter-bar">
        <button type="button" className="filter-button">
          <Filter size={18} />
          <span>
            Filter<span className="desktop-only-text"> By</span>
          </span>
        </button>
        <label className="search-box">
          <Search size={19} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search Assignment" />
        </label>
      </div>

      <div className="assignment-grid">
        {filtered.map((record) => (
          <article className="assignment-card" key={record.id}>
            <button
              className="card-menu"
              type="button"
              aria-label={`Open actions for ${record.input.title}`}
              onClick={(event) => {
                event.stopPropagation();
                setOpenMenuId((current) => (current === record.id ? null : record.id));
              }}
            >
              <MoreVertical size={22} strokeWidth={2.8} />
            </button>
            {openMenuId === record.id ? (
              <div className="card-dropdown" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenuId(null);
                    onSelect(record.id);
                  }}
                >
                  View Assignment
                </button>
                <button
                  className="danger"
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenuId(null);
                    void onDelete(record.id);
                  }}
                >
                  Delete
                </button>
              </div>
            ) : null}
            <button className="assignment-title-button" type="button" onClick={() => onSelect(record.id)}>
              <h2>{record.input.title}</h2>
            </button>
            <div className="assignment-meta">
              <span>
                <strong>Assigned on :</strong> {formatDate(record.createdAt)}
              </span>
              <span>
                <strong>Due :</strong> {formatDate(record.input.dueDate)}
              </span>
            </div>
          </article>
        ))}
      </div>

      <button className="floating-create" type="button" onClick={onCreate}>
        <Plus size={20} />
        Create Assignment
      </button>
    </section>
  );
}

function AssetIcon({ name }: { name: string }) {
  return <span className={`asset-icon ${name}`} aria-hidden="true" />;
}

function AssignmentForm({
  isSubmitting,
  onCancel,
  onSubmit
}: {
  isSubmitting: boolean;
  onCancel: () => void;
  onSubmit: (input: AssignmentInput) => Promise<void>;
}) {
  const [form, setForm] = useState<AssignmentInput>(defaultInput);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dateInputRef = useRef<HTMLInputElement>(null);

  const totals = useMemo(
    () => ({
      questions: totalQuestions(form.questionTypes),
      marks: totalMarks(form.questionTypes)
    }),
    [form.questionTypes]
  );

  function patch<K extends keyof AssignmentInput>(key: K, value: AssignmentInput[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function updateType(id: string, patchValue: Partial<QuestionTypeConfig>) {
    setForm((current) => ({
      ...current,
      questionTypes: current.questionTypes.map((item) => (item.id === id ? { ...item, ...patchValue } : item))
    }));
  }

  function addType() {
    const next = QUESTION_OPTIONS.find((item) => !form.questionTypes.some((type) => type.type === item)) ?? "Short Questions";
    setForm((current) => ({
      ...current,
      questionTypes: [...current.questionTypes, { id: makeId(), type: next, count: 1, marks: 1 }]
    }));
  }

  function removeType(id: string) {
    setForm((current) => ({
      ...current,
      questionTypes: current.questionTypes.length === 1 ? current.questionTypes : current.questionTypes.filter((item) => item.id !== id)
    }));
  }

  async function handleFile(file: File | null) {
    if (!file) return;
    const isText = file.type.startsWith("text/") || file.name.endsWith(".txt");
    const sourceText = isText ? await file.text() : "";
    setForm((current) => ({ ...current, fileName: file.name, sourceText }));
  }

  async function handleSubmit() {
    const nextErrors = validate(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    await onSubmit({ ...form, dueDate: normalizeDueDate(form.dueDate) ?? form.dueDate });
  }

  return (
    <section className="form-view">
      <div className="section-heading">
        <span className="green-dot" />
        <div>
          <h1>Create Assignment</h1>
          <p>Set up a new assignment for your students</p>
        </div>
      </div>

      <div className="stepper" aria-hidden="true">
        <span />
        <span />
      </div>

      <div className="form-card">
        <div className="card-heading">
          <h2>Assignment Details</h2>
          <p>Basic information about your assignment</p>
        </div>

        <button
          className="upload-box"
          type="button"
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            void handleFile(event.dataTransfer.files.item(0));
          }}
        >
          <CloudUpload size={28} />
          <strong>{form.fileName ?? "Choose a file or drag & drop it here"}</strong>
          <span>JPEG, PNG, upto 10MB</span>
          <em>Browse Files</em>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,text/plain,image/png,image/jpeg"
            onChange={(event) => void handleFile(event.target.files?.item(0) ?? null)}
          />
        </button>
        <p className="upload-note">Upload images of your preferred document/image</p>

        <div className="split-grid">
          <Field label="Due Date" error={errors.dueDate}>
            <div
              className="input-with-icon date-picker-field"
              onClick={() => {
                try {
                  dateInputRef.current?.showPicker?.();
                } catch {
                  dateInputRef.current?.focus();
                }
              }}
            >
              <input
                ref={dateInputRef}
                className="date-native-input"
                type="date"
                value={normalizeDueDate(form.dueDate) ?? ""}
                onChange={(event) => patch("dueDate", event.target.value)}
                aria-label="Due Date"
              />
              <span className={`date-display ${form.dueDate ? "" : "is-placeholder"}`}>
                {form.dueDate ? formatDate(form.dueDate) : "DD-MM-YYYY"}
              </span>
              <Calendar size={19} />
            </div>
          </Field>
        </div>

        <div className="question-head">
          <span>Question Type</span>
          <span>No. of Questions</span>
          <span>Marks</span>
        </div>

        <div className="question-list">
          {form.questionTypes.map((item) => (
            <div className="question-row" key={item.id}>
              <select value={item.type} onChange={(event) => updateType(item.id, { type: event.target.value as QuestionTypeName })}>
                {QUESTION_OPTIONS.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
              <Stepper label="No. of Questions" value={item.count} onChange={(value) => updateType(item.id, { count: value })} />
              <Stepper label="Marks" value={item.marks} onChange={(value) => updateType(item.id, { marks: value })} />
              <button type="button" className="remove-button" onClick={() => removeType(item.id)} aria-label="Remove question type">
                <X size={18} />
              </button>
            </div>
          ))}
        </div>
        {errors.questionTypes ? <p className="field-error">{errors.questionTypes}</p> : null}

        <button className="add-type" type="button" onClick={addType}>
          <Plus size={20} />
          Add Question Type
        </button>

        <div className="totals">
          <span>Total Questions : {totals.questions}</span>
          <span>Total Marks : {totals.marks}</span>
        </div>

        <Field label="Additional Information (For better output)" error={errors.instructions}>
          <div className="textarea-wrap">
            <textarea
              value={form.instructions}
              onChange={(event) => patch("instructions", event.target.value)}
              placeholder="e.g Generate a question paper for 3 hour exam duration..."
            />
            <Mic size={18} />
          </div>
        </Field>
      </div>

      <div className="form-actions">
        <button className="white-button" type="button" onClick={onCancel}>
          <ArrowLeft size={19} />
          Previous
        </button>
        <button className="black-button" type="button" onClick={() => void handleSubmit()} disabled={isSubmitting}>
          {isSubmitting ? "Generating..." : "Next"}
          <ArrowLeft className="flip" size={19} />
        </button>
      </div>
    </section>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {error ? <small>{error}</small> : null}
    </label>
  );
}

function Stepper({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <div className="stepper-control">
      <span className="stepper-label">{label}</span>
      <button type="button" onClick={() => onChange(Math.max(1, value - 1))} aria-label="Decrease">
        <Minus size={16} />
      </button>
      <span>{value}</span>
      <button type="button" onClick={() => onChange(value + 1)} aria-label="Increase">
        <Plus size={16} />
      </button>
    </div>
  );
}

function OutputPage({
  record,
  socketStatus,
  onBack,
  onRegenerate
}: {
  record: AssignmentRecord;
  socketStatus: string;
  onBack: () => void;
  onRegenerate: () => Promise<void>;
}) {
  const [pdfError, setPdfError] = useState<string | null>(null);
  const paper = record.paper;

  async function downloadPdf() {
    setPdfError(null);
    try {
      await downloadAssignmentPdf(record);
    } catch (error) {
      setPdfError(error instanceof Error ? error.message : "Unable to download PDF");
    }
  }

  return (
    <section className="output-view">
      <div className="output-action-bar">
        <div>
          <strong>Certainly, Lakshay! Here are customized Question Papers for your {record.input.grade} {record.input.subject} classes.</strong>
          <span>Realtime: {socketStatus}</span>
        </div>
        <div className="output-actions">
          <button type="button" onClick={() => void downloadPdf()}>
            <Download size={17} />
            Download as PDF
          </button>
          <button type="button" onClick={() => void onRegenerate()}>
            <RefreshCw size={17} />
            Regenerate
          </button>
        </div>
      </div>

      {pdfError ? <div className="inline-error">{pdfError}</div> : null}

      {!paper ? (
        <GenerationPanel record={record} onBack={onBack} />
      ) : (
        <article className="paper-card" id="paper">
          <header className="paper-header">
            <h1>{paper.schoolName}</h1>
            <p>Subject: {paper.subject}</p>
            <p>Class: {paper.grade}</p>
          </header>
          <div className="paper-meta">
            <span>Time Allowed: {paper.durationMinutes} minutes</span>
            <span>Maximum Marks: {paper.maximumMarks}</span>
          </div>
          <ul className="general-instructions">
            {paper.generalInstructions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>

          <div className="student-info">
            <label>
              Name:
              <span />
            </label>
            <label>
              Roll Number:
              <span />
            </label>
            <label>
              Section:
              <span />
            </label>
          </div>

          {paper.sections.map((section) => (
            <section className="paper-section" key={section.id}>
              <h2>{section.title}</h2>
              <div className="section-instruction">
                <strong>{section.questions[0]?.type ?? "Questions"}</strong>
                <em>{section.instruction}</em>
              </div>
              <ol>
                {section.questions.map((question) => (
                  <li key={question.id}>
                    <p>
                      <strong className="difficulty-inline">[{labelDifficulty(question.difficulty)}]</strong> {question.text}{" "}
                      <strong className="marks-inline">[{question.marks} Marks]</strong>
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          ))}

          <strong className="end-paper">End of Question Paper</strong>
          <section className="answer-key">
            <h2>Answer Key:</h2>
            <ol>
              {paper.sections.flatMap((section) => section.questions).map((question) => (
                <li key={`answer-${question.id}`}>{question.answer}</li>
              ))}
            </ol>
          </section>
        </article>
      )}
    </section>
  );
}

function GenerationPanel({ record, onBack }: { record: AssignmentRecord; onBack: () => void }) {
  return (
    <div className="generation-card">
      <div>
        <span className="loader-ring" />
        <h1>{record.status === "failed" ? "Generation failed" : "Generating your question paper"}</h1>
        <p>{record.statusMessage}</p>
      </div>
      <div className="progress-track">
        <span style={{ width: `${record.progress}%` }} />
      </div>
      <strong>{record.progress}%</strong>
      {record.status === "failed" ? (
        <button className="white-button" type="button" onClick={onBack}>
          Back to Assignments
        </button>
      ) : null}
    </div>
  );
}

function BottomNav({ active, onCreate, onList }: { active: string; onCreate: () => void; onList: () => void }) {
  return (
    <nav className="bottom-nav" aria-label="Mobile">
      <button className={active === "empty" ? "is-active" : ""} type="button" onClick={onList}>
        <AssetIcon name="home" />
        Home
      </button>
      <button className={active === "list" || active === "output" ? "is-active" : ""} type="button" onClick={onList}>
        <AssetIcon name="assignments" />
        Assignments
      </button>
      <button type="button">
        <AssetIcon name="library" />
        Library
      </button>
      <button className={active === "create" ? "is-active" : ""} type="button" onClick={onCreate}>
        <AssetIcon name="sparkle" />
        AI Toolkit
      </button>
    </nav>
  );
}

function validate(form: AssignmentInput) {
  const errors: Record<string, string> = {};
  if (!form.title.trim()) errors.title = "Title is required";
  if (!form.schoolName.trim()) errors.schoolName = "School is required";
  if (!form.subject.trim()) errors.subject = "Subject is required";
  if (!form.grade.trim()) errors.grade = "Class is required";
  if (!form.dueDate.trim()) errors.dueDate = "Due date is required";
  else if (!normalizeDueDate(form.dueDate)) errors.dueDate = "Use DD-MM-YYYY";
  if (form.durationMinutes <= 0) errors.durationMinutes = "Duration must be positive";
  if (!form.instructions.trim()) errors.instructions = "Instructions are required";
  if (form.questionTypes.some((item) => item.count <= 0 || item.marks <= 0)) {
    errors.questionTypes = "Question count and marks must be positive";
  }
  return errors;
}

function normalizeDueDate(value: string) {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const dashed = /^(\d{2})-(\d{2})-(\d{4})$/.exec(trimmed);
  const slashed = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  const parts = dashed ?? slashed;
  if (!parts) return null;
  const [, day, month, year] = parts;
  const date = new Date(`${year}-${month}-${day}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  return `${year}-${month}-${day}`;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value || "DD-MM-YYYY";
  return new Intl.DateTimeFormat("en-GB").format(date).replaceAll("/", "-");
}

function labelDifficulty(value: string) {
  if (value === "hard") return "Challenging";
  if (value === "medium") return "Moderate";
  return "Easy";
}

function makeId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `type_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
