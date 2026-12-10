import { NextRequest, NextResponse } from 'next/server';
import { Type } from '@google/genai';
import {
  getGeminiClient,
  generateContentResilient,
  formatGeminiApiError,
} from '@/lib/gemini';
import { LANGUAGE_OPTIONS } from '@/lib/presets';
import type {
  DocumentVerificationResult,
  LanguageCode,
  RequiredDocument,
} from '@/lib/types';

export const maxDuration = 60;

interface VerifyDocumentPayload {
  language: LanguageCode;
  formTitle: string;
  requiredDocuments: RequiredDocument[];
  targetRequirementId?: string;
  fileData: string;
  mimeType: string;
  fileName?: string;
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as VerifyDocumentPayload;

    if (!body.fileData || !body.mimeType || !body.requiredDocuments?.length) {
      return NextResponse.json(
        { error: 'Document image and required checklist are both required.' },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(body.mimeType)) {
      return NextResponse.json(
        {
          error:
            'Unsupported document format. Please upload a JPG, PNG, WebP, or PDF.',
        },
        { status: 400 }
      );
    }

    const langOption =
      LANGUAGE_OPTIONS.find((l) => l.code === body.language) ??
      LANGUAGE_OPTIONS[0];

    const checklistSummary = body.requiredDocuments
      .map(
        (doc) =>
          `- id: "${doc.id}" | name: "${doc.docName}" | mandatory: ${doc.isMandatory} | purpose: "${doc.whyNeeded}"`
      )
      .join('\n');

    const targetHint = body.targetRequirementId
      ? `The user uploaded this file specifically for checklist item id "${body.targetRequirementId}". Check if the image genuinely fulfills that item; if it clearly matches a DIFFERENT item on the checklist instead, return that item's id or mark WRONG_DOCUMENT if it does not match any required document.`
      : `Automatically determine which checklist item id this uploaded document corresponds to. If it does not match any item on the checklist (e.g., an unrelated photo, selfie, random object, or wrong document type), set status to "WRONG_DOCUMENT" and set matchedRequirementId to the closest id or "none".`;

    const ai = getGeminiClient();

    const response = await generateContentResilient(ai, {
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: body.mimeType,
              data: body.fileData,
            },
          },
          {
            text: `You are verifying a supporting document uploaded by a Sri Lankan citizen for the form: "${body.formTitle}".

Required documents checklist:
${checklistSummary}

${targetHint}

Inspect the uploaded image/PDF carefully for:
1. Document type match (is it actually a birth certificate, NIC, utility bill, studio receipt, police report, marriage certificate, etc.?).
2. Readability & visual quality (is it blurry, cut off, dark, glare-obscured, or unreadable?).
3. Sri Lankan administrative readiness (e.g., official stamps/seals, recent billing date for utility bills, matching address/name reminders, both sides of NIC if needed).

Status definitions:
- "VERIFIED": Clearly matches a required document, is legible, and appears suitable to bring to the office (you may still include one helpful reminder).
- "NEEDS_ATTENTION": Matches the right document type, BUT has an issue such as blurriness, cropped edges, missing back side, outdated bill date, missing seal/certification, or low readability.
- "WRONG_DOCUMENT": Does not match the target requirement (or does not match any item in the checklist at all).

Write the "feedback" strictly in this language:
${langOption.promptInstruction}
Keep feedback concise (1-3 clear, practical sentences).`,
          },
        ],
      },
      config: {
        systemInstruction:
          'You are Gov-Copilot Document Readiness Verifier. Be honest, practical, and accurate when inspecting document photos. Never approve blurry, unreadable, or mismatched documents as VERIFIED.',
        responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              matchedRequirementId: {
                type: Type.STRING,
                description:
                  'Exact id from the requiredDocuments list that this document matches, or "none" if completely unrelated.',
              },
              status: {
                type: Type.STRING,
                enum: ['VERIFIED', 'NEEDS_ATTENTION', 'WRONG_DOCUMENT'],
                description: 'Verification outcome for this supporting document.',
              },
              feedback: {
                type: Type.STRING,
                description:
                  'Actionable 1-3 sentence explanation in the requested language.',
              },
            },
            required: ['matchedRequirementId', 'status', 'feedback'],
          },
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      throw new Error('Empty verification response received from Gemini.');
    }

    const parsed = JSON.parse(rawText) as DocumentVerificationResult;
    return NextResponse.json(parsed);
  } catch (error) {
    const { status, message } = formatGeminiApiError(error);
    console.warn(`[verify-document] ${status}: ${message}`);
    return NextResponse.json({ error: message }, { status });
  }
}
