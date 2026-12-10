import { NextRequest, NextResponse } from 'next/server';
import { Type } from '@google/genai';
import {
  getGeminiClient,
  generateContentResilient,
  formatGeminiApiError,
} from '@/lib/gemini';
import { FORM_PRESETS, LANGUAGE_OPTIONS } from '@/lib/presets';
import type { FormAnalysis, LanguageCode } from '@/lib/types';

export const maxDuration = 60;

interface AnalyzeFormPayload {
  language: LanguageCode;
  presetId?: string;
  fileData?: string;
  mimeType?: string;
  fileName?: string;
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

// Cache preset analyses per (presetId + language) to avoid repeated API calls
const presetAnalysisCache = new Map<string, FormAnalysis>();

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as AnalyzeFormPayload;
    const langOption =
      LANGUAGE_OPTIONS.find((l) => l.code === body.language) ??
      LANGUAGE_OPTIONS[0];

    if (!body.presetId && !body.fileData) {
      return NextResponse.json(
        { error: 'Please upload a form file or choose a demo preset.' },
        { status: 400 }
      );
    }

    const ai = getGeminiClient();

    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [];

    if (body.fileData && body.mimeType) {
      if (!ALLOWED_MIME_TYPES.has(body.mimeType)) {
        return NextResponse.json(
          {
            error:
              'Unsupported file type. Please upload a JPG, PNG, WebP, or PDF form.',
          },
          { status: 400 }
        );
      }

      parts.push({
        inlineData: {
          mimeType: body.mimeType,
          data: body.fileData,
        },
      });

      parts.push({
        text: `Analyze this uploaded Sri Lankan government form (filename: "${body.fileName || 'uploaded_form'}").
Read every visible section, instruction, cage/box, and attestation block carefully.
If the uploaded image/PDF is a general document or non-Sri-Lankan form, still provide the most helpful plain-language form breakdown possible while noting clearly what document it appears to be.

Language requirement for ALL user-facing string fields (plainLanguageSummary, estimatedOfficeTime, fieldsExplained items, requiredDocuments docName & whyNeeded):
${langOption.promptInstruction}

Keep "id" values for requiredDocuments as short URL-safe lowercase English slugs like "birth-cert", "nic-copy", "photo-slip", "utility-bill".
Provide 6 to 8 of the trickiest, most error-prone fields in fieldsExplained, and 4 to 6 accurate supporting documents in requiredDocuments.`,
      });
    } else if (body.presetId) {
      const preset = FORM_PRESETS.find((p) => p.id === body.presetId);
      if (!preset) {
        return NextResponse.json(
          { error: 'Unknown preset selected.' },
          { status: 400 }
        );
      }

      const cacheKey = `${preset.id}:${langOption.code}`;
      const cached = presetAnalysisCache.get(cacheKey);
      if (cached) {
        return NextResponse.json(cached);
      }

      parts.push({
        text: `Generate a thorough, accurate, citizen-friendly breakdown for this official Sri Lankan government form based on the specification below:

${preset.promptContext}

Language requirement for ALL user-facing string fields (formTitle can keep the official code in parentheses, issuingDepartment, plainLanguageSummary, estimatedOfficeTime, fieldsExplained items, requiredDocuments docName & whyNeeded):
${langOption.promptInstruction}

Keep "id" values for requiredDocuments as short URL-safe lowercase English slugs like "birth-cert", "nic-copy", "photo-slip", "utility-bill", "police-report".
Provide 6 to 8 of the trickiest, most commonly misunderstood fields in fieldsExplained, and 4 to 6 accurate required supporting documents in requiredDocuments.`,
      });
    }

    const response = await generateContentResilient(ai, {
      contents: { parts },
      config: {
        systemInstruction:
          'You are Gov-Copilot, an authoritative, empathetic Sri Lankan civic-tech copilot helping everyday citizens prepare government forms accurately on the first visit. Be practical, accurate about Sri Lankan administrative procedures (Grama Niladhari, Divisional Secretariat, DRP, Immigration & Emigration), and concise. Never invent fake laws or fees.',
        responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              formTitle: {
                type: Type.STRING,
                description:
                  'Official name and form number of the government form.',
              },
              issuingDepartment: {
                type: Type.STRING,
                description:
                  'Sri Lankan government department or ministry handling this form.',
              },
              plainLanguageSummary: {
                type: Type.STRING,
                description:
                  'Warm, clear 2-4 sentence summary explaining what this form is for and the main steps to submit it, written in the requested language.',
              },
              estimatedOfficeTime: {
                type: Type.STRING,
                description:
                  'Realistic estimate of office visit duration (e.g. "45–90 mins (Normal) / 3–4 hrs (One-Day)") in the requested language.',
              },
              fieldsExplained: {
                type: Type.ARRAY,
                description:
                  '6 to 8 trickiest or most error-prone fields on the form.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    fieldName: {
                      type: Type.STRING,
                      description: 'Name or box label of the form field.',
                    },
                    whatToWrite: {
                      type: Type.STRING,
                      description:
                        'Exact, easy-to-follow guidance on what to write in this field.',
                    },
                    commonMistake: {
                      type: Type.STRING,
                      description:
                        'Specific common mistake that causes rejection at the counter.',
                    },
                  },
                  required: ['fieldName', 'whatToWrite', 'commonMistake'],
                },
              },
              requiredDocuments: {
                type: Type.ARRAY,
                description:
                  'Supporting documents the citizen must bring to the office.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: {
                      type: Type.STRING,
                      description:
                        'Short unique lowercase slug identifier (e.g., "birth-cert", "nic-copy").',
                    },
                    docName: {
                      type: Type.STRING,
                      description:
                        'Clear document name in the requested language.',
                    },
                    whyNeeded: {
                      type: Type.STRING,
                      description:
                        'Brief explanation of why the officer requires this document.',
                    },
                    isMandatory: {
                      type: Type.BOOLEAN,
                      description:
                        'True if required for virtually every applicant, false if conditional/optional.',
                    },
                  },
                  required: ['id', 'docName', 'whyNeeded', 'isMandatory'],
                },
              },
            },
            required: [
              'formTitle',
              'issuingDepartment',
              'plainLanguageSummary',
              'estimatedOfficeTime',
              'fieldsExplained',
              'requiredDocuments',
            ],
          },
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      throw new Error('Empty response received from Gemini.');
    }

    const parsed = JSON.parse(rawText) as FormAnalysis;
    if (body.presetId && !body.fileData) {
      presetAnalysisCache.set(`${body.presetId}:${langOption.code}`, parsed);
    }
    return NextResponse.json(parsed);
  } catch (error) {
    const { status, message } = formatGeminiApiError(error);
    console.warn(`[analyze-form] ${status}: ${message}`);
    return NextResponse.json({ error: message }, { status });
  }
}
