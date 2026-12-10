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
const KEY_COOLDOWN_MS = 60_000; // 60s cooldown matches Gemini's 1-minute RPM window
const GROUNDING_COOLDOWN_MS = 10 * 60_000; // 10m cooldown for keys without Search Grounding quota

const clientPool = new Map<string, GoogleGenAI>();
const cooldownByKeyAndModel = new Map<string, number>();
const groundingCooldownByKey = new Map<string, number>();
let roundRobinCursor = 0;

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

function addCandidateKeys(raw: string | undefined, sink: Set<string>): void {
  if (!raw) return;
  for (const part of raw.split(',')) {
    const cleaned = parseEnvValue(part);
    if (cleaned && cleaned !== PLACEHOLDER_KEY && !cleaned.startsWith('MY_GEMINI_')) {
      sink.add(cleaned);
    }
  }
}

function readGeminiApiKeysFromEnvFiles(): string[] {
  const keys = new Set<string>();
  const candidatePaths = [
    path.resolve(process.cwd(), '.env.local'),
    path.resolve(process.cwd(), '.env'),
    // Fallback when running from Next.js standalone output (.next/standalone)
    path.resolve(process.cwd(), '..', '..', '.env.local'),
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
        const match =
          /^(?:export\s+)?(GEMINI_API_KEYS|GEMINI_API_KEY(?:_\d+)?)\s*=\s*(.*)$/.exec(
            line
          );
        if (match) {
          addCandidateKeys(parseEnvValue(match[2]), keys);
        }
      }
    } catch {
      // Ignore unreadable candidate path and try the next one
    }
  }

  return Array.from(keys);
}

export function getGeminiApiKeys(): string[] {
  const keys = new Set<string>();

  addCandidateKeys(process.env.GEMINI_API_KEYS, keys);
  addCandidateKeys(process.env.GEMINI_API_KEY, keys);

  // Also collect numbered env vars (GEMINI_API_KEY_1 .. GEMINI_API_KEY_10)
  for (const [envName, envVal] of Object.entries(process.env)) {
    if (/^GEMINI_API_KEY_\d+$/.test(envName)) {
      addCandidateKeys(envVal, keys);
    }
  }

  // Merge any keys defined in root .env / .env.local (supports hot-editing .env locally)
  for (const fileKey of readGeminiApiKeysFromEnvFiles()) {
    keys.add(fileKey);
  }

  const list = Array.from(keys);
  if (list.length === 0) {
    throw new GeminiConfigError(
      'Gemini API key is not configured on the server. Please set GEMINI_API_KEY (or GEMINI_API_KEY_2..4) in the root .env file.'
    );
  }

  return list;
}

export function getGeminiApiKey(): string {
  return getGeminiApiKeys()[0];
}

function getOrCreateClient(apiKey: string): GoogleGenAI {
  let client = clientPool.get(apiKey);
  if (!client) {
    client = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    clientPool.set(apiKey, client);
  }
  return client;
}

export function getGeminiClient(): GoogleGenAI {
  const keys = getGeminiApiKeys();
  const idx = roundRobinCursor % keys.length;
  roundRobinCursor = (roundRobinCursor + 1) % keys.length;
  return getOrCreateClient(keys[idx]);
}

export class GeminiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GeminiConfigError';
  }
}

function isRateLimitError(error: unknown): boolean {
  const message = (error instanceof Error ? error.message : String(error)).toLowerCase();
  const status =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : 0;

  return (
    status === 429 ||
    message.includes('429') ||
    message.includes('resource_exhausted') ||
    message.includes('quota')
  );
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

function stripThinkingConfig(
  config: GenerateContentParameters['config']
): GenerateContentParameters['config'] {
  if (!config) return undefined;
  const copy = { ...config };
  if ('thinkingConfig' in copy) {
    delete copy.thinkingConfig;
  }
  return copy;
}

function hasGoogleSearchTool(
  config: GenerateContentParameters['config']
): boolean {
  const tools = config?.tools;
  if (!Array.isArray(tools)) return false;
  return tools.some(
    (tool) =>
      typeof tool === 'object' && tool !== null && 'googleSearch' in tool
  );
}

function stripToolsConfig(
  config: GenerateContentParameters['config']
): GenerateContentParameters['config'] {
  if (!config) return undefined;
  const copy = { ...config };
  if ('tools' in copy) {
    delete copy.tools;
  }
  return copy;
}

function getOrderedKeyIndices(totalKeys: number, model: string): number[] {
  const now = Date.now();
  const start = roundRobinCursor % totalKeys;
  roundRobinCursor = (roundRobinCursor + 1) % totalKeys;

  const healthy: number[] = [];
  const cooling: number[] = [];

  for (let offset = 0; offset < totalKeys; offset++) {
    const idx = (start + offset) % totalKeys;
    const until = cooldownByKeyAndModel.get(`${idx}:${model}`) ?? 0;
    if (now >= until) {
      healthy.push(idx);
    } else {
      cooling.push(idx);
    }
  }

  // Try all healthy keys first; if every key is cooling, try the one closest to expiry
  if (healthy.length > 0) {
    return healthy;
  }
  cooling.sort(
    (a, b) =>
      (cooldownByKeyAndModel.get(`${a}:${model}`) ?? 0) -
      (cooldownByKeyAndModel.get(`${b}:${model}`) ?? 0)
  );
  return cooling.slice(0, 1);
}

export async function generateContentResilient(
  ai: GoogleGenAI,
  params: Omit<GenerateContentParameters, 'model'>,
  options?: { preferFastModel?: boolean }
): Promise<GenerateContentResponse> {
  const keys = getGeminiApiKeys();
  const modelOrder = options?.preferFastModel
    ? [GEMINI_FALLBACK_MODEL, GEMINI_MODEL]
    : [GEMINI_MODEL, GEMINI_FALLBACK_MODEL];

  const callWithClient = async (
    client: GoogleGenAI,
    model: string,
    callParams: Omit<GenerateContentParameters, 'model'>
  ): Promise<GenerateContentResponse> => {
    const isPrimary = model === GEMINI_MODEL;
    return await client.models.generateContent({
      ...callParams,
      model,
      config: isPrimary
        ? {
            ...callParams.config,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          }
        : stripThinkingConfig(callParams.config),
    });
  };

  let lastError: unknown;

  // If Google Search Grounding is requested, attempt it on the primary model only
  // using keys not in grounding cooldown. Grounding quota failures (429) are
  // isolated from the main key cooldown pool and fall back to ungrounded generation.
  if (hasGoogleSearchTool(params.config)) {
    const groundingDisabled =
      process.env.ENABLE_GEMINI_SEARCH_GROUNDING?.trim().toLowerCase() ===
      'false';

    if (!groundingDisabled) {
      const primaryModel = modelOrder[0];
      const now = Date.now();
      const groundedCandidates = getOrderedKeyIndices(
        keys.length,
        primaryModel
      ).filter((keyIdx) => (groundingCooldownByKey.get(keys[keyIdx]) ?? 0) <= now);

      for (let i = 0; i < groundedCandidates.length; i++) {
        const keyIdx = groundedCandidates[i];
        const apiKey = keys[keyIdx];
        const client = keys.length > 1 ? getOrCreateClient(apiKey) : ai;

        try {
          return await callWithClient(client, primaryModel, params);
        } catch (error) {
          lastError = error;
          const rateLimited = isRateLimitError(error);
          const transient = isTransientUnavailableError(error);

          if (rateLimited) {
            groundingCooldownByKey.set(apiKey, Date.now() + GROUNDING_COOLDOWN_MS);
            console.warn(
              `[gemini] Key #${keyIdx + 1} hit grounding quota/429 on ${primaryModel}; cooling grounding for 10m.`
            );
            continue;
          }

          if (transient) {
            if (i < groundedCandidates.length - 1) {
              await new Promise((resolve) => setTimeout(resolve, 450));
            }
            continue;
          }

          // Non-quota tool error: break out and fall back to ungrounded generation
          console.warn(
            `[gemini] Grounded call failed on ${primaryModel}; falling back to ungrounded generation.`
          );
          break;
        }
      }
    }

    // Fall back to ungrounded generation without tools
    params = {
      ...params,
      config: stripToolsConfig(params.config),
    };
  }

  for (const model of modelOrder) {
    const candidateIndices = getOrderedKeyIndices(keys.length, model);

    for (let i = 0; i < candidateIndices.length; i++) {
      const keyIdx = candidateIndices[i];
      const client = keys.length > 1 ? getOrCreateClient(keys[keyIdx]) : ai;

      try {
        return await callWithClient(client, model, params);
      } catch (error) {
        lastError = error;
        const rateLimited = isRateLimitError(error);
        const transient = isTransientUnavailableError(error);

        if (!rateLimited && !transient) {
          throw error;
        }

        if (rateLimited) {
          cooldownByKeyAndModel.set(
            `${keyIdx}:${model}`,
            Date.now() + KEY_COOLDOWN_MS
          );
          console.warn(
            `[gemini] Key #${keyIdx + 1} hit 429 on ${model}; rotating to next key/model.`
          );
          continue;
        }

        // Transient 500/503: brief pause before trying next key/model
        if (i < candidateIndices.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 450));
        }
      }
    }
  }

  throw lastError;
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

const oodValidationCache = new Map<string, OodValidationResult>();

export async function validateDocumentOOD(
  file: OodValidationFileInput,
  mode: OodValidationMode,
  selectedLanguage: LanguageCode
): Promise<OodValidationResult> {
  const cacheKey = `${mode}:${selectedLanguage}:${file.mimeType}:${file.fileData.length}:${file.fileData.slice(0, 48)}:${file.fileData.slice(-48)}`;
  const cached = oodValidationCache.get(cacheKey);
  if (cached) {
    return cached;
  }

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

  const response = await generateContentResilient(
    ai,
    {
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
    },
    { preferFastModel: true }
  );

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Empty OOD validation response received from Gemini.');
  }

  const parsed = JSON.parse(rawText) as OodValidationResult;
  const clampedConfidence = Number.isFinite(parsed.confidence)
    ? Math.min(1, Math.max(0, Number(parsed.confidence)))
    : 0;

  const result: OodValidationResult = {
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

  if (oodValidationCache.size > 40) {
    oodValidationCache.clear();
  }
  oodValidationCache.set(cacheKey, result);
  return result;
}
