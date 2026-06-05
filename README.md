# VedaAI Assessment Creator

Full-stack AI assessment creator built for the VedaAI hiring assignment. The app lets a teacher create an assignment, queue AI-style question generation, receive realtime progress over WebSockets, view a structured exam-paper output, regenerate it, and download a formatted PDF.

## Tech Stack

- Frontend: Next.js, TypeScript, Zustand, WebSocket client, responsive CSS
- Backend: Node.js, Express, TypeScript
- Storage: MongoDB via Mongoose, with in-memory fallback for quick demos
- Jobs: Redis + BullMQ worker, with inline fallback when Redis is not configured
- Realtime: `ws` WebSocket server
- PDF: PDFKit server-side export
- AI: OpenAI-compatible chat endpoint support, with deterministic structured fallback

## Architecture

```mermaid
flowchart LR
  UI["Next.js Teacher UI"] --> API["Express API"]
  API --> Store["MongoDB / Memory Store"]
  API --> Queue["BullMQ Queue / Inline Runner"]
  Queue --> Worker["Generation Worker"]
  Worker --> AI["LLM Provider / Structured Fallback"]
  Worker --> Store
  API --> WS["WebSocket Hub"]
  WS --> UI
  API --> PDF["PDFKit Export"]
```

## Project Structure

```text
apps/web          Next.js teacher dashboard and assessment UI
apps/api          Express API, WebSocket server, queue, PDF export
packages/shared   Shared TypeScript types and mark/total helpers
docker-compose.yml MongoDB and Redis for full-services mode
```

## Approach

The implementation keeps the teacher-facing workflow close to the supplied Figma screens while separating UI state, API state, background generation, and output rendering.

- The frontend stores assignment state in Zustand and listens to WebSocket events for queued, generating, completed, and failed job states.
- The backend validates assignment input with Zod, stores assignment records, and queues question-paper generation.
- The generator converts form input into a structured prompt and normalizes the model output into typed sections, questions, difficulty levels, marks, and answers.
- The UI never renders raw model text. It renders the normalized `QuestionPaper` object into an exam-paper layout.
- MongoDB, Redis, and BullMQ are used when configured. In-memory and inline fallbacks are available so reviewers can run the project quickly without external services.

## Flow

1. Teacher fills the assignment form.
2. Frontend validates required fields and positive question counts/marks.
3. API stores the assignment and adds a generation job.
4. Worker builds a structured prompt, generates normalized JSON, stores the paper, and updates status.
5. WebSocket pushes realtime progress/completion to the frontend.
6. Output page renders structured sections, difficulty tags, marks, student info lines, answer key, and PDF download.

## Setup Instructions

### Quick Demo Mode

```bash
npm install
npm run dev
```

Open:

```text
http://127.0.0.1:3000
```

The app runs without MongoDB, Redis, or an LLM key by using safe local fallbacks.

### Full Services Mode

```bash
cp .env.example .env
docker compose up -d
npm run dev:full
```

Set these in `.env` for full service mode:

```text
MONGODB_URI=mongodb://localhost:27017/vedaai
REDIS_URL=redis://localhost:6379
NEXT_PUBLIC_API_URL=http://127.0.0.1:4000/api
NEXT_PUBLIC_WS_URL=ws://127.0.0.1:4000/ws
```

Optional OpenAI-compatible provider:

```text
LLM_API_URL=https://api.openai.com/v1/chat/completions
LLM_API_KEY=your_key
LLM_MODEL=gpt-4o-mini
```

## Bonus Features Implemented

- PDF export through a backend `PDFKit` renderer.
- Regenerate action bar on the output page.
- Redis-backed caching for assignment lookup when `REDIS_URL` is configured.
- Figma-style difficulty labels on each question.
- Mobile responsive screens for assignment list, creation, and output.
- Polished UI assets, typography, spacing, and sidebar/output interactions based on the supplied Figma references.

## Useful Commands

```bash
npm run typecheck
npm run build
npm run dev
npm run dev:full
```

## API

- `GET /health`
- `GET /api/assignments`
- `POST /api/assignments`
- `GET /api/assignments/:id`
- `POST /api/assignments/:id/regenerate`
- `GET /api/assignments/:id/pdf`
- `WS /ws`

## Assignment Highlights

- Figma-inspired desktop sidebar and mobile bottom navigation
- Assignment list, empty state, create form, and output paper screens
- Zustand state management
- WebSocket lifecycle and reconnect handling
- Structured prompt construction and normalized question-paper rendering
- No raw LLM response rendering
- Server-side PDF generation
- Redis caching/job-state support through BullMQ
- MongoDB persistence with fallback for evaluator convenience

## Submission Notes

- Submit this repository folder as `VedaAI`.
- Add deployment environment variables from `.env.example`.
- For the strongest AI demo, configure an OpenAI-compatible provider with `LLM_API_URL`, `LLM_API_KEY`, and `LLM_MODEL`.
