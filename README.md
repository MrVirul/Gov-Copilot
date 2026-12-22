# Gov-Copilot — Sri Lankan GovForm Copilot

**Gov-Copilot** is a civic-tech web application designed to help Sri Lankan citizens—including non-technical users and Sinhala and Tamil speakers—understand complex government forms, verify their supporting documents before visiting a government office, and export an office-ready checklist.

---

## Project Structure

- [`backend/`](./backend) — **Go (Golang) Fiber v3 API server** (`google.golang.org/genai`, multi-key rotation, cooldown failover, Search Grounding, structured JSON schemas, `log/slog`, graceful shutdown)
- [`frontend/`](./frontend) — **Next.js 15 / React 19 web UI** (Tailwind CSS v4, Lucide icons, `motion/react`, Web Speech API, proxying `/api/*` to the Go backend)

---

## Core Workflow

1. **Step 1 — Select or Upload a Government Form**
   - Drag-and-drop any JPG, PNG, WebP, or PDF government form, or launch one of three instant Sri Lankan presets:
     - *Sri Lankan Passport Application (Form K - 35A)* — Department of Immigration & Emigration
     - *National Identity Card (NIC) Renewal / Duplicate (Form D.R.P / 1 / 7 / 8)* — Department for Registration of Persons
     - *Grama Niladhari Character / Residence Certificate (Form DS 04)* — Divisional Secretariat / Grama Niladhari Division
2. **Step 2 — AI Form Breakdown (Multimodal + Structured JSON)**
   - Uses `gemini-4-hydrogen` with a strict `responseSchema` (`application/json`) to produce a plain-language summary, estimated office visit duration, 6–8 tricky fields (what to write + common mistakes to avoid), and a mandatory/optional supporting documents list in **English, සිංහල, or தமிழ்**.
   - Includes a browser-native **Read Aloud** control (`window.speechSynthesis`) for accessibility.
3. **Step 3 — Supporting Document Readiness Checker**
   - Citizens upload photos of supporting documents (e.g., birth certificate, CEB/water utility bill, NIC, ICAO studio receipt) either into the auto-match dropzone or directly onto a specific checklist item.
   - `gemini-4-hydrogen` inspects the document image against the active checklist and returns structured JSON (`matchedRequirementId`, `status`: `VERIFIED | NEEDS_ATTENTION | WRONG_DOCUMENT`, cross-document `consistencyWarnings`, and localized `feedback`).
   - Updates a live **Trip Readiness Score (0%–100%)** and generates a printable/downloadable **Office Visit Checklist**.
4. **Quick English / Sinhala / Tamil Voice & Text Helper**
   - A slide-over drawer supporting typed questions, completed form reviews, and Web Speech API microphone input, returning grounded answers based on the currently loaded form and document verification state.

---

## Backend API Endpoints (`backend/`)

- `GET /health` — Health check
- `POST /api/validate-ood` — Fast Out-of-Distribution document relevance pre-check
- `POST /api/analyze-form` — Multimodal form/PDF or preset breakdown
- `POST /api/verify-document` — Multimodal supporting document verification & cross-document consistency checks
- `POST /api/ask-helper` — Context-grounded Q&A, completed-form review, and Google Search Grounding

---

## Local Setup

### 1. Run the Go Fiber Backend (`backend/`)
Configure `GEMINI_API_KEY` (and optional `PORT`, `LOG_LEVEL`, etc.) in `backend/.env`:
```bash
cd backend
go run ./cmd/server
```
The API server starts on `http://localhost:8080` by default (configurable via `PORT`).

Run backend tests:
```bash
cd backend
go test -race ./...
```

### 2. Run the Next.js Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev
```
The frontend runs on `http://localhost:3000` and automatically proxies `/api/*` requests to `GO_BACKEND_URL` (default `http://localhost:8080`).
