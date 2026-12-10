import { NextRequest, NextResponse } from 'next/server';
import { Type } from '@google/genai';
import {
  getGeminiClient,
  generateContentResilient,
  formatGeminiApiError,
} from '@/lib/gemini';
import { LANGUAGE_OPTIONS } from '@/lib/presets';
import type {
  FormAnalysis,
  FormFieldExplanation,
  RequiredDocument,
} from '@/lib/types';

export const maxDuration = 60;

const MAX_REQUEST_BYTES = 200_000;
const MAX_FIELDS = 30;
const MAX_DOCUMENTS = 30;

interface TranslatedAnalysisText {
  formTitle: string;
  issuingDepartment: string;
  plainLanguageSummary: string;
  estimatedOfficeTime: string;
  fieldsExplained: FormFieldExplanation[];
  requiredDocuments: Array<Pick<RequiredDocument, 'docName' | 'whyNeeded'>>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isText(value: unknown, maxLength: number): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    value.length <= maxLength
  );
}

function isSourceAnalysis(value: unknown): value is FormAnalysis {
  if (!isRecord(value)) return false;
  if (
    !isText(value.formTitle, 500) ||
    !isText(value.issuingDepartment, 500) ||
    !isText(value.plainLanguageSummary, 10_000) ||
    !isText(value.estimatedOfficeTime, 1_000) ||
    !Array.isArray(value.fieldsExplained) ||
    value.fieldsExplained.length === 0 ||
    value.fieldsExplained.length > MAX_FIELDS ||
    !Array.isArray(value.requiredDocuments) ||
    value.requiredDocuments.length === 0 ||
    value.requiredDocuments.length > MAX_DOCUMENTS
  ) {
    return false;
  }

  const validFields = value.fieldsExplained.every(
    (field: unknown) =>
      isRecord(field) &&
      isText(field.fieldName, 1_000) &&
      isText(field.whatToWrite, 4_000) &&
      isText(field.commonMistake, 4_000)
  );
  const validDocuments = value.requiredDocuments.every(
    (document: unknown) =>
      isRecord(document) &&
      isText(document.id, 200) &&
      isText(document.docName, 1_000) &&
      isText(document.whyNeeded, 4_000) &&
      typeof document.isMandatory === 'boolean'
  );

  return validFields && validDocuments;
}

function isTranslatedAnalysisText(
  value: unknown,
  source: FormAnalysis
): value is TranslatedAnalysisText {
  if (
    !isRecord(value) ||
    !isText(value.formTitle, 500) ||
    !isText(value.issuingDepartment, 500) ||
    !isText(value.plainLanguageSummary, 10_000) ||
    !isText(value.estimatedOfficeTime, 1_000) ||
    !Array.isArray(value.fieldsExplained) ||
    value.fieldsExplained.length !== source.fieldsExplained.length ||
    !Array.isArray(value.requiredDocuments) ||
    value.requiredDocuments.length !== source.requiredDocuments.length
  ) {
    return false;
  }

  return (
    value.fieldsExplained.every(
      (field: unknown) =>
        isRecord(field) &&
        isText(field.fieldName, 1_000) &&
        isText(field.whatToWrite, 4_000) &&
        isText(field.commonMistake, 4_000)
    ) &&
    value.requiredDocuments.every(
      (document: unknown) =>
        isRecord(document) &&
        isText(document.docName, 1_000) &&
        isText(document.whyNeeded, 4_000)
    )
  );
}

export async function POST(req: NextRequest) {
  try {
    const contentLength = Number(req.headers.get('content-length'));
    if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
      return NextResponse.json(
        { error: 'The analysis is too large to translate.' },
        { status: 413 }
      );
    }

    const body: unknown = await req.json();
    if (!isRecord(body)) {
      return NextResponse.json(
        { error: 'Please provide a valid analysis and target language.' },
        { status: 400 }
      );
    }

    const serializedBody = JSON.stringify(body);
    if (
      !serializedBody ||
      Buffer.byteLength(serializedBody, 'utf8') > MAX_REQUEST_BYTES ||
      typeof body.language !== 'string' ||
      !isSourceAnalysis(body.analysis)
    ) {
      return NextResponse.json(
        { error: 'Please provide a valid analysis and target language.' },
        { status: 400 }
      );
    }

    const langOption = LANGUAGE_OPTIONS.find(
      (option) => option.code === body.language
    );
    if (!langOption) {
      return NextResponse.json(
        { error: 'Unsupported target language.' },
        { status: 400 }
      );
    }

    const source = body.analysis;
    const sourceText = {
      formTitle: source.formTitle,
      issuingDepartment: source.issuingDepartment,
      plainLanguageSummary: source.plainLanguageSummary,
      estimatedOfficeTime: source.estimatedOfficeTime,
      fieldsExplained: source.fieldsExplained,
      requiredDocuments: source.requiredDocuments.map(
        ({ docName, whyNeeded }) => ({ docName, whyNeeded })
      ),
    };

    const ai = getGeminiClient();
    const response = await generateContentResilient(ai, {
      contents: {
        parts: [
          {
            text: `Translate the supplied form breakdown into ${langOption.label}.
${langOption.promptInstruction}
Translate all user-facing text faithfully. Do not add, remove, summarize, or reinterpret information. Preserve official form codes, names, numbers, dates, and durations as faithfully as possible. Return the same number and order of fields and documents as the input.

Text to translate:
${JSON.stringify(sourceText)}`,
          },
        ],
      },
      config: {
        systemInstruction:
          'You are a careful translator for Sri Lankan government form guidance. Translate only the supplied text. Preserve its meaning and structure; do not invent administrative requirements or alter numeric details.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            formTitle: { type: Type.STRING },
            issuingDepartment: { type: Type.STRING },
            plainLanguageSummary: { type: Type.STRING },
            estimatedOfficeTime: { type: Type.STRING },
            fieldsExplained: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  fieldName: { type: Type.STRING },
                  whatToWrite: { type: Type.STRING },
                  commonMistake: { type: Type.STRING },
                },
                required: ['fieldName', 'whatToWrite', 'commonMistake'],
              },
            },
            requiredDocuments: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  docName: { type: Type.STRING },
                  whyNeeded: { type: Type.STRING },
                },
                required: ['docName', 'whyNeeded'],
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
      throw new Error('Empty translation response received.');
    }

    const translated: unknown = JSON.parse(rawText);
    if (!isTranslatedAnalysisText(translated, source)) {
      throw new Error('The translation response did not match the analysis.');
    }

    const result: FormAnalysis = {
      formTitle: translated.formTitle,
      issuingDepartment: translated.issuingDepartment,
      plainLanguageSummary: translated.plainLanguageSummary,
      estimatedOfficeTime: translated.estimatedOfficeTime,
      fieldsExplained: translated.fieldsExplained,
      requiredDocuments: source.requiredDocuments.map((document, index) => ({
        ...translated.requiredDocuments[index],
        id: document.id,
        isMandatory: document.isMandatory,
      })),
    };

    return NextResponse.json(result);
  } catch (error) {
    const { status, message } = formatGeminiApiError(error);
    console.warn(`[translate-analysis] ${status}: ${message}`);
    return NextResponse.json({ error: message }, { status });
  }
}
