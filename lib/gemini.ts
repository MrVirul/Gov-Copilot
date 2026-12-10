import fs from 'node:fs';
import path from 'node:path';
import {
  GoogleGenAI,
  ThinkingLevel,
  type GenerateContentParameters,
  type GenerateContentResponse,
} from '@google/genai';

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
