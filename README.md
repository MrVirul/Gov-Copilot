# RajaSeva — Sri Lankan GovForm Copilot

**RajaSeva** is a civic-tech web application designed to help Sri Lankan citizens—including non-technical users and Sinhala, Tamil, and Singlish speakers—understand complex government forms, verify their supporting documents before visiting a government office, and export an office-ready checklist.

---

## Core Workflow

1. **Step 1 — Select or Upload a Government Form**
   - Drag-and-drop any JPG, PNG, WebP, or PDF government form, or launch one of three instant Sri Lankan presets:
     - *Sri Lankan Passport Application (Form K - 35A)* — Department of Immigration & Emigration
     - *National Identity Card (NIC) Renewal / Duplicate (Form D.R.P / 1 / 7 / 8)* — Department for Registration of Persons
     - *Grama Niladhari Character / Residence Certificate (Form DS 04)* — Divisional Secretariat / Grama Niladhari Division
2. **Step 2 — AI Form Breakdown (Multimodal + Structured JSON)**
   - Uses `gemini-4-hydrogen` with a strict `responseSchema` (`application/json`) to produce a plain-language summary, estimated office visit duration, 6–8 tricky fields (what to write + common mistakes to avoid), and a mandatory/optional supporting documents list in **English, සිංහල, தமிழ், or Singlish**.
   - Includes a browser-native **Read Aloud** control (`window.speechSynthesis`) for accessibility.
3. **Step 3 — Supporting Document Readiness Checker**
   - Citizens upload photos of supporting documents (e.g., birth certificate, CEB/water utility bill, NIC, ICAO studio receipt) either into the auto-match dropzone or directly onto a specific checklist item.
   - `gemini-4-hydrogen` inspects the document image against the active checklist and returns structured JSON (`matchedRequirementId`, `status`: `VERIFIED | NEEDS_ATTENTION | WRONG_DOCUMENT`, and localized `feedback`).
   - Updates a live **Trip Readiness Score (0%–100%)** and generates a printable/downloadable **Office Visit Checklist**.
4. **Quick Singlish / Sinhala / Tamil Voice & Text Helper**
   - A slide-over drawer supporting typed questions and Web Speech API microphone input, returning grounded answers based on the currently loaded form and document verification state.

---

## Architecture Overview

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide React icons, and `motion/react`.
- **Server-Side Gemini Proxy (`@google/genai`)**:
  - `lib/gemini.ts` initializes the official `@google/genai` SDK on the server using `process.env.GEMINI_API_KEY` (never exposed to the client) with automatic retry logic and user-friendly error mapping.
  - `POST /api/analyze-form`: Multimodal form/PDF or preset breakdown using `gemini-4-hydrogen` with strict structured JSON schema (`Type.OBJECT`).
  - `POST /api/verify-document`: Multimodal vision verification of uploaded supporting documents against the active checklist using `gemini-4-hydrogen`.
  - `POST /api/ask-helper`: Context-grounded follow-up Q&A in English, Sinhala, Tamil, or Singlish using `gemini-4-hydrogen`.
- **Privacy-First Design**:
  - No login or authentication required.
  - Uploaded form images and supporting documents are processed strictly in-memory for Gemini inference and are never written to a database or persistent server storage.

---

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (copy `.env.example` to `.env` or `.env.local` in the project root and set your key):
   ```bash
   GEMINI_API_KEY="your_gemini_api_key"
   ```
3. Run the development server on port `3000`:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   npm start
   ```
