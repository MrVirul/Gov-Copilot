import fs from 'node:fs';
import path from 'node:path';
import {
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type GenerateContentParameters,
  type GenerateContentResponse,
} from '@google/genai';
import { LANGUAGE_OPTIONS } from './presets';
import type {
  LanguageCode,
  OodValidationFileInput,
  OodValidationMode,
  OodValidationResult,
} from './types';

export const GEMINI_MODEL = 'gemini-4-hydrogen';
export const GEMINI_FALLBACK_MODEL = 'gemini-3.5-flash-lite';

const PLACEHOLDER_KEY = 'MY_GEMINI_API_KEY';

function parseEnvValue(rawValue: string): string {
  const trimmed = rawValue.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2)
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed.replace(/\s+#.*$/, '').trim();
}

function readGeminiApiKeyFromRootEnv(): string | undefined {
  const candidatePaths = [
    path.resolve(process.cwd(), '.env'),
    // Fallback when running from Next.js standalone output (.next/standalone)
    path.resolve(process.cwd(), '..', '..', '.env'),
  ];

  for (const envPath of candidatePaths) {
    if (!fs.existsSync(envPath)) {
      continue;
    }

    try {
      const content = fs.readFileSync(envPath, 'utf8');
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) {
          continue;
        }
        const match = /^(?:export\s+)?GEMINI_API_KEY\s*=\s*(.*)$/.exec(line);
        if (match) {
          const parsed = parseEnvValue(match[1]);
          if (parsed && parsed !== PLACEHOLDER_KEY) {
            return parsed;
          }
        }
      }
    } catch {
      // Ignore unreadable candidate path and try the next one
    }
  }

  return undefined;
}

export function getGeminiApiKey(): string {
  let apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey || apiKey === PLACEHOLDER_KEY) {
    const rootEnvKey = readGeminiApiKeyFromRootEnv();
    if (rootEnvKey) {
      process.env.GEMINI_API_KEY = rootEnvKey;
      apiKey = rootEnvKey;
    }
  }

  if (!apiKey || apiKey === PLACEHOLDER_KEY) {
    throw new GeminiConfigError(
      'Gemini API key is not configured on the server. Please set GEMINI_API_KEY in the root .env file.'
    );
  }

  return apiKey;
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export class GeminiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GeminiConfigError';
  }
}

function isTransientUnavailableError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  const status =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : 0;

  return (
    status === 503 ||
    status === 500 ||
    message.includes('503') ||
    message.includes('500') ||
    message.includes('UNAVAILABLE') ||
    message.includes('high demand') ||
    message.includes('ETIMEDOUT') ||
    message.includes('fetch failed')
  );
}

export async function generateContentResilient(
  ai: GoogleGenAI,
  params: Omit<GenerateContentParameters, 'model'>
): Promise<GenerateContentResponse> {
  // Primary attempt: gemini-4-hydrogen with brief retry on transient 5xx/503
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await ai.models.generateContent({
        ...params,
        model: GEMINI_MODEL,
        config: {
          ...params.config,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
    } catch (error) {
      if (!isTransientUnavailableError(error)) {
        throw error;
      }
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 650));
      }
    }
  }

  // Fallback on sustained 503 high-demand spikes: gemini-3.5-flash-lite
  const fallbackConfig = params.config ? { ...params.config } : undefined;
  if (fallbackConfig && 'thinkingConfig' in fallbackConfig) {
    delete fallbackConfig.thinkingConfig;
  }

  return await ai.models.generateContent({
    ...params,
    model: GEMINI_FALLBACK_MODEL,
    config: fallbackConfig,
  });
}

export function formatGeminiApiError(error: unknown): {
  status: number;
  message: string;
} {
  if (error instanceof GeminiConfigError) {
    return { status: 500, message: error.message };
  }

  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('403') ||
    lower.includes('401')
  ) {
    return {
      status: 403,
      message:
        'The configured Gemini API key was rejected. Please verify GEMINI_API_KEY in the root .env file.',
    };
  }

  if (
    lower.includes('resource_exhausted') ||
    lower.includes('429') ||
    lower.includes('quota')
  ) {
    return {
      status: 429,
      message:
        'Gemini API rate limit reached. Please wait a few seconds and try again.',
    };
  }

  if (
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand')
  ) {
    return {
      status: 503,
      message:
        'Gemini is experiencing temporary high demand right now. Please retry in a few seconds.',
    };
  }

  if (lower.includes('400') || lower.includes('invalid_argument')) {
    return {
      status: 400,
      message:
        'Could not process this file format. Please upload a clear JPG, PNG, WebP, or PDF file.',
    };
  }

  return {
    status: 500,
    message:
      'Something went wrong while analyzing with Gemini. Please try again in a moment.',
  };
}

export async function validateDocumentOOD(
  file: OodValidationFileInput,
  mode: OodValidationMode,
  selectedLanguage: LanguageCode
): Promise<OodValidationResult> {
  const ai = getGeminiClient();
  const langOption =
    LANGUAGE_OPTIONS.find((l) => l.code === selectedLanguage) ??
    LANGUAGE_OPTIONS[0];

  const modeRules =
    mode === 'GOV_FORM'
      ? `Mode: "GOV_FORM" (Main Government Form Upload)
- ACCEPT (isAllowed = true): Sri Lankan or general government forms, official applications, permits, certificates, gazettes, public-sector letters, tax/registration/licensing paperwork, including handwritten, scanned, photographed, or Sinhala/Tamil/English documents.
- REJECT (isAllowed = false): Unrelated items such as selfies, personal casual photos, memes, food photos, restaurant/commercial shopping receipts, random app/chat screenshots, landscapes, pets, or blank/unrecognizable images.`
      : `Mode: "SUPPORTING_DOC" (Supporting Document Upload)
- ACCEPT (isAllowed = true): Official IDs (NIC, passport, driving license), birth/marriage/death certificates, utility bills (CEB electricity, Water Board, telecom), bank statements, studio photo receipts (ICAO slips), police reports, official letters, or formal passport-style ID photos.
- REJECT (isAllowed = false): Unrelated casual photos, selfies, memes, food, commercial restaurant/retail receipts, random screenshots, landscapes, or pets.`;

  const response = await generateContentResilient(ai, {
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: file.mimeType,
            data: file.fileData,
          },
        },
        {
          text: `Perform a fast Out-of-Distribution (OOD) document relevance pre-check on this uploaded file (filename: "${file.fileName || 'uploaded_file'}").

${modeRules}

Return JSON strictly matching the schema:
- isAllowed: true if the upload matches the accepted category for this mode, false otherwise.
- confidence: number between 0 and 1 indicating your confidence in this classification.
- documentTypeDetected: short, clear English label describing what was detected (e.g., "Sri Lankan Passport Form", "CEB Utility Bill", "Restaurant Receipt", "Random Selfie", "Meme Image").
- warningTitle: short warning heading written strictly in this language: ${langOption.promptInstruction} (if isAllowed is true, still provide a brief confirmation or neutral title in that language).
- warningMessage: friendly 1-2 sentence explanation written strictly in this language: ${langOption.promptInstruction} clearly stating what was detected and why it was flagged (or why it looks valid if allowed).`,
        },
      ],
    },
    config: {
      systemInstruction:
        'You are Gov-Copilot OOD Document Validation Gate, a fast, accurate pre-check classifier for a Sri Lankan civic-tech copilot. Distinguish genuine government forms and official supporting documents from unrelated or casual uploads. Be fair to slightly blurry or handwritten official scans while reliably flagging clearly unrelated images.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isAllowed: {
            type: Type.BOOLEAN,
            description:
              'True if the uploaded document is relevant and allowed for the specified mode; false otherwise.',
          },
          confidence: {
            type: Type.NUMBER,
            description:
              'Confidence score between 0 and 1 for the classification decision.',
          },
          documentTypeDetected: {
            type: Type.STRING,
            description:
              'Short label of what was detected (e.g., "Sri Lankan Passport Form", "Restaurant Receipt", "Random Selfie").',
          },
          warningTitle: {
            type: Type.STRING,
            description:
              'Short, citizen-friendly warning heading in the requested language.',
          },
          warningMessage: {
            type: Type.STRING,
            description:
              'Friendly 1-2 sentence explanation in the requested language stating what was detected and why it was flagged.',
          },
        },
        required: [
          'isAllowed',
          'confidence',
          'documentTypeDetected',
          'warningTitle',
          'warningMessage',
        ],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Empty OOD validation response received from Gemini.');
  }

  const parsed = JSON.parse(rawText) as OodValidationResult;
  const clampedConfidence = Number.isFinite(parsed.confidence)
    ? Math.min(1, Math.max(0, Number(parsed.confidence)))
    : 0;

  return {
    isAllowed: Boolean(parsed.isAllowed),
    confidence: clampedConfidence,
    documentTypeDetected:
      parsed.documentTypeDetected?.trim() || 'Unrecognized Upload',
    warningTitle:
      parsed.warningTitle?.trim() || 'Document May Not Be Supported',
    warningMessage:
      parsed.warningMessage?.trim() ||
      'This file does not appear to be a valid government document.',
  };
}
