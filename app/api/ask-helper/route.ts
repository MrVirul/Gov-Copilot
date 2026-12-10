import { NextRequest, NextResponse } from 'next/server';
import {
  getGeminiClient,
  generateContentResilient,
  formatGeminiApiError,
} from '@/lib/gemini';
import { LANGUAGE_OPTIONS } from '@/lib/presets';
import type {
  DocumentVerificationResult,
  FormAnalysis,
  HelperMessage,
  LanguageCode,
} from '@/lib/types';

export const maxDuration = 45;

interface AskHelperPayload {
  question: string;
  language: LanguageCode;
  formContext: FormAnalysis | null;
  verifications?: Record<string, DocumentVerificationResult>;
  history?: HelperMessage[];
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as AskHelperPayload;
    const question = body.question?.trim();

    if (!question) {
      return NextResponse.json(
        { error: 'Please enter or speak a question first.' },
        { status: 400 }
      );
    }

    const langOption =
      LANGUAGE_OPTIONS.find((l) => l.code === body.language) ??
      LANGUAGE_OPTIONS[0];

    const verificationSummary =
      body.formContext && body.verifications
        ? body.formContext.requiredDocuments
            .map((doc) => {
              const v = body.verifications?.[doc.id];
              return `- ${doc.docName} (${doc.isMandatory ? 'Mandatory' : 'Optional'}): ${v ? `${v.status} (${v.feedback})` : 'Not uploaded yet'}`;
            })
            .join('\n')
        : 'No documents checked yet.';

    const formBlock = body.formContext
      ? `Currently loaded government form:
Title: ${body.formContext.formTitle}
Department: ${body.formContext.issuingDepartment}
Estimated Office Time: ${body.formContext.estimatedOfficeTime}
Summary: ${body.formContext.plainLanguageSummary}
Fields explained: ${body.formContext.fieldsExplained
          .map((f) => `${f.fieldName}: ${f.whatToWrite}`)
          .join(' | ')}
Supporting documents & verification state:
${verificationSummary}`
      : 'No specific form is loaded yet. Answer general Sri Lankan government form questions and encourage selecting or uploading a form on Step 1.';

    const recentHistory = (body.history ?? [])
      .slice(-6)
      .map((m) => `${m.role === 'user' ? 'Citizen' : 'Gov-Copilot'}: ${m.text}`)
      .join('\n');

    const ai = getGeminiClient();

    const response = await generateContentResilient(ai, {
      contents: `${formBlock}

${recentHistory ? `Recent conversation:\n${recentHistory}\n` : ''}
Citizen's question: ${question}

Reply in: ${langOption.promptInstruction}
Keep your answer warm, practical, grounded in the loaded form, and concise (under 110 words, using short bullet points only when helpful). If the citizen asks in English, Sinhala, or Tamil, match their selected language naturally.`,
      config: {
        systemInstruction:
          'You are Gov-Copilot Quick Helper, a knowledgeable Sri Lankan civic-service assistant. Give accurate, reassuring, concise answers about Sri Lankan government forms (Passport Form K-35A, NIC DRP forms, Grama Niladhari DS 04 certificates, etc.). Never invent fake fees; advise confirming exact current stamp fees at the Divisional Secretariat or official department website when fees are asked.',
      },
    });

    const answer = (response.text ?? '').trim();
    if (!answer) {
      throw new Error('Empty response received from Gemini.');
    }

    return NextResponse.json({ answer });
  } catch (error) {
    const { status, message } = formatGeminiApiError(error);
    console.warn(`[ask-helper] ${status}: ${message}`);
    return NextResponse.json({ error: message }, { status });
  }
}
