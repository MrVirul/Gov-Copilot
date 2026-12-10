import { NextRequest, NextResponse } from 'next/server';
import { Type } from '@google/genai';
import {
  getGeminiClient,
  generateContentResilient,
  formatGeminiApiError,
} from '@/lib/gemini';
import { LANGUAGE_OPTIONS } from '@/lib/presets';
import type {
  ConsistencyWarning,
  DocumentVerificationResult,
  LanguageCode,
  ObservedEntities,
  PreviousVerifiedDoc,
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
  previousVerifiedDocs?: PreviousVerifiedDoc[];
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

    const previousDocs = Array.isArray(body.previousVerifiedDocs)
      ? body.previousVerifiedDocs.filter(
          (doc) =>
            doc &&
            typeof doc.docName === 'string' &&
            doc.docName.trim().length > 0
        )
      : [];

    const previousDocsSummary =
      previousDocs.length > 0
        ? previousDocs
            .map(
              (doc) =>
                `- Document: "${doc.docName}" | Name: ${doc.observedName ? `"${doc.observedName}"` : 'null'} | Address: ${doc.observedAddress ? `"${doc.observedAddress}"` : 'null'} | Date: ${doc.observedDate ? `"${doc.observedDate}"` : 'null'}`
            )
            .join('\n')
        : 'None (this is the first supporting document uploaded in this session).';

    const todayIso = new Date().toISOString().slice(0, 10);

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
Today's date: ${todayIso}.

Required documents checklist:
${checklistSummary}

${targetHint}

Previously verified documents in this session (for cross-document consistency checking):
${previousDocsSummary}

Inspect the uploaded image/PDF carefully for:
1. Document type match (is it actually a birth certificate, NIC, utility bill, studio receipt, police report, marriage certificate, etc.?).
2. Readability & visual quality (is it blurry, cut off, dark, glare-obscured, or unreadable?).
3. Sri Lankan administrative readiness (e.g., official stamps/seals, recent billing date within the last 3-6 months for utility bills, both sides of NIC if needed).
4. Entity extraction ("observedEntities"): Extract the citizen's visible Name ("observedName"), Address ("observedAddress"), and key Date ("observedDate" — such as Date of Birth on NIC/Birth Certificate, or Bill Issue Date on CEB/NWSDB utility bills) from this newly uploaded document. Return null for any field not clearly visible.
5. Cross-document consistency check ("consistencyWarnings"): Compare the extracted entities against every entry in the previously verified documents list above. Specifically flag Sri Lankan counter-rejection triggers:
   - NAME: Spelling differences, mismatched initials (e.g., "A.B. Silva" vs "A.C. Silva"), missing middle initials, or different surnames across NIC, Birth Certificate, GN letter, or utility bill.
   - ADDRESS: Conflicting residential addresses across NIC, Grama Niladhari letters, and CEB/NWSDB utility bills.
   - DATE: Mismatched Date of Birth across identity documents, or expired/outdated utility bills (older than 3-6 months from ${todayIso}).
   If there are no previously verified documents and no inconsistencies, return an empty array [] for "consistencyWarnings". Do not invent warnings when values genuinely match or when a field is missing/not visible.

Status definitions:
- "VERIFIED": Clearly matches a required document, is legible, appears suitable to bring to the office, AND has no HIGH severity consistencyWarnings.
- "NEEDS_ATTENTION": Matches the right document type, BUT has an issue such as blurriness, cropped edges, missing back side, outdated bill date (older than 3-6 months), missing seal/certification, low readability, OR any HIGH severity cross-document consistency warning.
- "WRONG_DOCUMENT": Does not match the target requirement (or does not match any item in the checklist at all).

Write BOTH "feedback" and every "consistencyWarnings[].explanation" strictly in this language:
${langOption.promptInstruction}
Keep "feedback" concise (1-3 clear, practical sentences) and each warning "explanation" clear and specific to Sri Lankan government counter rules.`,
          },
        ],
      },
      config: {
        systemInstruction:
          'You are RajaSeva (Gov-Copilot) Document Readiness Verifier for Sri Lankan government applications. Be honest, practical, and accurate when inspecting document photos. Never approve blurry, unreadable, outdated, or mismatched documents as VERIFIED. Always check for common Sri Lankan counter-rejection triggers: (1) name or initial spelling mismatches (e.g., "A.B. Silva" vs "A.C. Silva" or missing middle initials), (2) address mismatches across NIC, Grama Niladhari letters, and CEB/NWSDB utility bills, and (3) date of birth mismatches or expired/outdated utility bills older than 3-6 months.',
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
            observedEntities: {
              type: Type.OBJECT,
              description:
                'Key identity entities extracted from the newly uploaded document image.',
              properties: {
                observedName: {
                  type: Type.STRING,
                  nullable: true,
                  description:
                    'Full name or name with initials visible on this document, or null if not visible.',
                },
                observedAddress: {
                  type: Type.STRING,
                  nullable: true,
                  description:
                    'Residential address visible on this document, or null if not visible.',
                },
                observedDate: {
                  type: Type.STRING,
                  nullable: true,
                  description:
                    'Key date visible on this document (e.g., Date of Birth or Bill Issue Date), or null if not visible.',
                },
              },
              required: ['observedName', 'observedAddress', 'observedDate'],
            },
            consistencyWarnings: {
              type: Type.ARRAY,
              description:
                'List of cross-document discrepancies found when comparing this document against previously verified documents.',
              items: {
                type: Type.OBJECT,
                properties: {
                  field: {
                    type: Type.STRING,
                    enum: ['NAME', 'ADDRESS', 'DATE'],
                    description: 'Entity field that has a discrepancy.',
                  },
                  severity: {
                    type: Type.STRING,
                    enum: ['HIGH', 'MEDIUM'],
                    description:
                      'HIGH if likely to cause counter rejection; MEDIUM if minor or resolvable with a note.',
                  },
                  conflictingDocName: {
                    type: Type.STRING,
                    description:
                      'Name of the previously verified document this clashes with.',
                  },
                  currentValue: {
                    type: Type.STRING,
                    description:
                      'Value observed on the newly uploaded document.',
                  },
                  previousValue: {
                    type: Type.STRING,
                    description:
                      'Conflicting value from the previously verified document.',
                  },
                  explanation: {
                    type: Type.STRING,
                    description:
                      'Localized explanation of the mismatch and why a Sri Lankan government counter may reject it.',
                  },
                },
                required: [
                  'field',
                  'severity',
                  'conflictingDocName',
                  'currentValue',
                  'previousValue',
                  'explanation',
                ],
              },
            },
          },
          required: [
            'matchedRequirementId',
            'status',
            'feedback',
            'observedEntities',
            'consistencyWarnings',
          ],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      throw new Error('Empty verification response received from Gemini.');
    }

    const parsed = JSON.parse(rawText) as Partial<DocumentVerificationResult>;

    const observedEntities: ObservedEntities = {
      observedName: parsed.observedEntities?.observedName ?? null,
      observedAddress: parsed.observedEntities?.observedAddress ?? null,
      observedDate: parsed.observedEntities?.observedDate ?? null,
    };

    const consistencyWarnings: ConsistencyWarning[] = Array.isArray(
      parsed.consistencyWarnings
    )
      ? parsed.consistencyWarnings
      : [];

    const hasHighSeverityWarning = consistencyWarnings.some(
      (w) => w.severity === 'HIGH'
    );

    const status =
      parsed.status === 'VERIFIED' && hasHighSeverityWarning
        ? 'NEEDS_ATTENTION'
        : (parsed.status ?? 'NEEDS_ATTENTION');

    const result: DocumentVerificationResult = {
      matchedRequirementId: parsed.matchedRequirementId ?? 'none',
      status,
      feedback: parsed.feedback ?? '',
      observedEntities,
      consistencyWarnings,
    };

    return NextResponse.json(result);
  } catch (error) {
    const { status, message } = formatGeminiApiError(error);
    console.warn(`[verify-document] ${status}: ${message}`);
    return NextResponse.json({ error: message }, { status });
  }
}
