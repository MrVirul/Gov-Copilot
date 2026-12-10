import { NextRequest, NextResponse } from 'next/server';
import { formatGeminiApiError, validateDocumentOOD } from '@/lib/gemini';
import type { LanguageCode, OodValidationMode } from '@/lib/types';

export const maxDuration = 30;

interface ValidateOodPayload {
  fileData?: string;
  mimeType?: string;
  fileName?: string;
  mode?: OodValidationMode;
  language?: LanguageCode;
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const ALLOWED_MODES = new Set<OodValidationMode>([
  'GOV_FORM',
  'SUPPORTING_DOC',
]);

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ValidateOodPayload;

    if (!body.fileData || !body.mimeType) {
      return NextResponse.json(
        { error: 'File data and MIME type are required for validation.' },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(body.mimeType)) {
      return NextResponse.json(
        {
          error:
            'Unsupported file type. Please upload a JPG, PNG, WebP, or PDF file.',
        },
        { status: 400 }
      );
    }

    const mode: OodValidationMode =
      body.mode && ALLOWED_MODES.has(body.mode) ? body.mode : 'GOV_FORM';
    const language: LanguageCode = body.language ?? 'en';

    const result = await validateDocumentOOD(
      {
        fileData: body.fileData,
        mimeType: body.mimeType,
        fileName: body.fileName,
      },
      mode,
      language
    );

    return NextResponse.json(result);
  } catch (error) {
    const { status, message } = formatGeminiApiError(error);
    console.warn(`[validate-ood] ${status}: ${message}`);
    return NextResponse.json({ error: message }, { status });
  }
}
