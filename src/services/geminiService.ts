import { GoogleGenAI, Type, type GenerateContentResponse } from '@google/genai';
import type {
  AuditResult,
  CareerNoteEntry,
  GeminiModelOption,
  JobInput,
  ParsedSourceDocument,
  SpellingLocale,
  TailoredOutput,
} from '../types';
import { BANNED_AI_CLICHES, getLocaleLabel } from '../utils/docFormatter';
import {
  DEFAULT_GEMINI_MODEL,
  filterGenerateContentModels,
  isModelNotFoundError,
  normalizeModelId,
  pickBestFlashModel,
  type RawGoogleModelEntry,
} from '../utils/geminiModels';

export const GEMINI_MODEL = DEFAULT_GEMINI_MODEL;

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({ apiKey: apiKey.trim() });
}

type ContentPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

function buildSourceParts(label: string, docs: ParsedSourceDocument[]): ContentPart[] {
  const parts: ContentPart[] = [];
  if (docs.length === 0) {
    parts.push({ text: `[${label}: None provided]` });
    return parts;
  }

  for (const doc of docs) {
    if (doc.kind === 'pdf_base64' && doc.base64Data) {
      parts.push({ text: `--- Begin ${label} PDF Document: ${doc.name} ---` });
      parts.push({
        inlineData: {
          mimeType: 'application/pdf',
          data: doc.base64Data,
        },
      });
      parts.push({ text: `--- End ${label} PDF Document: ${doc.name} ---` });
    } else if (doc.text) {
      parts.push({
        text: `--- Begin ${label} Document: ${doc.name} ---\n${doc.text}\n--- End ${label} Document: ${doc.name} ---`,
      });
    }
  }
  return parts;
}

/**
 * Step 1 of two-step API key validation:
 * Calls GET https://generativelanguage.googleapis.com/v1beta/models?key={apiKey}
 * to validate the API key and return all available models supporting `generateContent`.
 */
export async function fetchAvailableGeminiModels(
  apiKey: string
): Promise<GeminiModelOption[]> {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    throw new Error('No Gemini API key configured.');
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(trimmed)}`
  );

  if (!res.ok) {
    let apiMessage = `Gemini API returned HTTP ${res.status}.`;
    try {
      const errJson = (await res.json()) as { error?: { message?: string; status?: string } };
      if (errJson?.error?.message) {
        apiMessage = errJson.error.message;
      }
    } catch {
      // Keep default status text
    }

    if (res.status === 400 || res.status === 401 || res.status === 403) {
      throw new Error(
        `Invalid or restricted Gemini API key (${apiMessage}). Check your key at aistudio.google.com/apikey.`
      );
    }
    if (res.status === 429) {
      throw new Error(
        'Gemini free-tier rate limit reached momentarily. Please wait a moment and retry.'
      );
    }
    throw new Error(apiMessage);
  }

  const data = (await res.json()) as { models?: RawGoogleModelEntry[] };
  return filterGenerateContentModels(data.models ?? []);
}

/**
 * Runs `ai.models.generateContent` against the requested model.
 * If a 404 / NOT_FOUND error occurs, dynamically discovers available models from
 * `/v1beta/models`, picks the newest available `flash` model, and retries once.
 */
async function generateContentWithFallback(
  apiKey: string,
  requestedModel: string,
  request: {
    contents: string | { parts: ContentPart[] };
    config?: Record<string, unknown>;
  },
  onModelFallback?: (resolvedModel: string, discoveredModels: GeminiModelOption[]) => void
): Promise<{ response: GenerateContentResponse; resolvedModel: string }> {
  const ai = createGeminiClient(apiKey);
  const targetModel = normalizeModelId(requestedModel) || DEFAULT_GEMINI_MODEL;

  try {
    const response = await ai.models.generateContent({
      model: targetModel,
      contents: request.contents,
      config: request.config,
    });
    return { response, resolvedModel: targetModel };
  } catch (err) {
    if (!isModelNotFoundError(err)) {
      throw err;
    }

    // Automatic 404 fallback via /v1beta/models
    const discoveredModels = await fetchAvailableGeminiModels(apiKey);
    const fallbackCandidates = discoveredModels.filter((m) => m.id !== targetModel);
    const fallbackModel = pickBestFlashModel(fallbackCandidates, DEFAULT_GEMINI_MODEL);

    if (!fallbackModel || fallbackModel === targetModel) {
      throw err;
    }

    const retryResponse = await ai.models.generateContent({
      model: fallbackModel,
      contents: request.contents,
      config: request.config,
    });

    onModelFallback?.(fallbackModel, discoveredModels);
    return { response: retryResponse, resolvedModel: fallbackModel };
  }
}

export interface GeminiVerificationResult {
  valid: boolean;
  detail: string;
  resolvedModel: string;
  availableModels: GeminiModelOption[];
}

/**
 * Two-step API key validation and automatic model discovery:
 * 1. Fetches `GET /v1beta/models?key={apiKey}` to validate the key and list `generateContent` models.
 * 2. Uses `preferredModel` (default `gemini-3.8-flash`) if available, or falls back to the newest
 *    available `flash` model, and confirms live generation via `@google/genai`.
 */
export async function verifyGeminiApiKey(
  apiKey: string,
  preferredModel: string = DEFAULT_GEMINI_MODEL
): Promise<GeminiVerificationResult> {
  const trimmed = apiKey.trim();
  const normalizedPreferred = normalizeModelId(preferredModel) || DEFAULT_GEMINI_MODEL;

  if (!trimmed) {
    return {
      valid: false,
      detail: 'No Gemini API key configured.',
      resolvedModel: normalizedPreferred,
      availableModels: [],
    };
  }

  let availableModels: GeminiModelOption[] = [];
  try {
    availableModels = await fetchAvailableGeminiModels(trimmed);
  } catch (err) {
    return {
      valid: false,
      detail: err instanceof Error ? err.message : 'Unable to verify Gemini API key.',
      resolvedModel: normalizedPreferred,
      availableModels: [],
    };
  }

  const initialModel = pickBestFlashModel(availableModels, normalizedPreferred);
  const fellBackBeforeTest = initialModel !== normalizedPreferred;

  try {
    let finalModel = initialModel;
    const { response, resolvedModel } = await generateContentWithFallback(
      trimmed,
      initialModel,
      { contents: 'Respond with the single word READY.' },
      (fallback) => {
        finalModel = fallback;
      }
    );
    finalModel = resolvedModel;

    const text = (response.text ?? '').trim();
    if (!text) {
      return {
        valid: false,
        detail: `Gemini API returned an empty response from ${finalModel}.`,
        resolvedModel: finalModel,
        availableModels,
      };
    }

    return {
      valid: true,
      detail:
        fellBackBeforeTest || finalModel !== normalizedPreferred
          ? `Connected · ${finalModel} (auto-selected newest available Flash model)`
          : `Connected · ${finalModel}`,
      resolvedModel: finalModel,
      availableModels,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to verify Gemini API key.';
    if (msg.includes('API_KEY_INVALID') || msg.includes('400') || msg.includes('403')) {
      return {
        valid: false,
        detail: 'Invalid or restricted Gemini API key. Check your key at aistudio.google.com/apikey.',
        resolvedModel: initialModel,
        availableModels,
      };
    }
    if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
      return {
        valid: false,
        detail: 'Gemini free-tier rate limit reached momentarily. Please wait a moment and retry.',
        resolvedModel: initialModel,
        availableModels,
      };
    }
    return {
      valid: false,
      detail: msg,
      resolvedModel: initialModel,
      availableModels,
    };
  }
}

/**
 * Step B: Strict Anti-Hallucination Pre-Generation Fact & Gap Audit.
 */
export async function runFactAndGapAudit(
  apiKey: string,
  params: {
    model?: string;
    cvDocs: ParsedSourceDocument[];
    careerNotesText: string;
    jobInput: JobInput;
    spellingLocale: SpellingLocale;
    onModelFallback?: (resolvedModel: string, discoveredModels: GeminiModelOption[]) => void;
  }
): Promise<AuditResult> {
  const systemInstruction = `You are a rigorous, strictly honest career auditor preparing a candidate's application.
Spelling locale: ${getLocaleLabel(params.spellingLocale)}.

STRICT ANTI-HALLUCINATION RULES:
1. Never assume, fabricate, inflate, or extrapolate experience, job titles, qualifications, certifications, budgets, or team sizes not explicitly supported by the candidate's CV(s) or Verified Career Notes.
2. Carefully inspect employment dates in chronological order. Flag ANY employment timeline gap of 2 months or more that is not already explained in Verified Career Notes. Write timeline gap questions in a clear, helpful tone, e.g.: "Your CV shows you left Company X in June 2024 and started Company Y in October 2024. Is this accurate, or is there an interim role, project, or reason you would like noted? Automated CV screeners often flag unexplained gaps."
3. Compare the Job Description's essential and desirable requirements against the CV and Verified Career Notes. For requirements NOT clearly evidenced, ask a direct, honest confirmation question so the candidate can either provide real experience or skip/leave it off the CV.
4. Detect ambiguous dates, vague scope, missing team sizes, or unclear budget/system scale where a quick clarification would make the CV factually stronger without exaggeration.
5. Do NOT ask questions that are already answered in Verified Career Notes.
6. Return 0 to 8 high-signal, non-redundant questions in strict JSON matching the schema.`;

  const parts: ContentPart[] = [
    ...buildSourceParts('Candidate Master CV', params.cvDocs),
    {
      text: `--- Verified Career Notes ---\n${
        params.careerNotesText.trim() || '(No verified notes recorded yet.)'
      }\n--- End Verified Career Notes ---`,
    },
    {
      text: `--- Target Job Application ---
Job Title: ${params.jobInput.jobTitle}
Application Date: ${params.jobInput.date}
Job Source: ${params.jobInput.jobSource}

Full Job Description:
${params.jobInput.jobDescription}
--- End Target Job Application ---

Perform the Fact & Gap Audit now and return structured JSON.`,
    },
  ];

  const { response } = await generateContentWithFallback(
    apiKey,
    params.model || DEFAULT_GEMINI_MODEL,
    {
      contents: { parts },
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            candidateName: {
              type: Type.STRING,
              description: 'Full name extracted from the candidate CV.',
            },
            verifiedSummary: {
              type: Type.STRING,
              description:
                'Concise 2-3 sentence factual summary of the candidate profile verified directly from CV and Career Notes.',
            },
            detectedGapsCount: {
              type: Type.INTEGER,
              description: 'Number of unexplained employment timeline gaps found.',
            },
            missingRequirementsCount: {
              type: Type.INTEGER,
              description: 'Number of essential or desirable job requirements not evidenced in CV.',
            },
            ambiguousItemsCount: {
              type: Type.INTEGER,
              description: 'Number of ambiguous dates, scope, or team sizes found.',
            },
            readyWithoutQuestions: {
              type: Type.BOOLEAN,
              description: 'True only if zero clarification questions are needed.',
            },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    description: 'One of: timeline_gap, missing_requirement, ambiguous_scope',
                  },
                  severity: {
                    type: Type.STRING,
                    description: 'One of: essential, desirable, clarification',
                  },
                  title: {
                    type: Type.STRING,
                    description: 'Short plain-text heading describing the gap or item.',
                  },
                  question: {
                    type: Type.STRING,
                    description: 'Specific, honest question to ask the candidate.',
                  },
                  contextFromSource: {
                    type: Type.STRING,
                    description: 'Exact brief quote or date reference from the CV or Job Description.',
                  },
                },
                required: ['id', 'category', 'severity', 'title', 'question', 'contextFromSource'],
              },
            },
          },
          required: [
            'candidateName',
            'verifiedSummary',
            'detectedGapsCount',
            'missingRequirementsCount',
            'ambiguousItemsCount',
            'readyWithoutQuestions',
            'questions',
          ],
        },
      },
    },
    params.onModelFallback
  );

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty audit response. Please retry.');
  }

  const parsed = JSON.parse(rawText) as AuditResult;
  const normalizedQuestions = (parsed.questions ?? []).map((q, index) => ({
    ...q,
    id: q.id || `audit-q-${index + 1}`,
    category:
      q.category === 'timeline_gap' ||
      q.category === 'missing_requirement' ||
      q.category === 'ambiguous_scope'
        ? q.category
        : 'ambiguous_scope',
    severity:
      q.severity === 'essential' ||
      q.severity === 'desirable' ||
      q.severity === 'clarification'
        ? q.severity
        : 'clarification',
  }));

  return {
    candidateName: parsed.candidateName || 'Candidate',
    verifiedSummary: parsed.verifiedSummary || '',
    detectedGapsCount: normalizedQuestions.filter((q) => q.category === 'timeline_gap').length,
    missingRequirementsCount: normalizedQuestions.filter(
      (q) => q.category === 'missing_requirement'
    ).length,
    ambiguousItemsCount: normalizedQuestions.filter((q) => q.category === 'ambiguous_scope').length,
    questions: normalizedQuestions,
    readyWithoutQuestions: normalizedQuestions.length === 0,
  };
}

/**
 * Step C: Tailored ATS CV, Human-Sounding Cover Letter, and Honesty Report Generation.
 */
export async function generateTailoredApplication(
  apiKey: string,
  params: {
    model?: string;
    cvDocs: ParsedSourceDocument[];
    writingExampleDocs: ParsedSourceDocument[];
    careerNotesText: string;
    confirmedAnswers: CareerNoteEntry[];
    skippedQuestions: Array<{ title: string; question: string }>;
    jobInput: JobInput;
    spellingLocale: SpellingLocale;
    onModelFallback?: (resolvedModel: string, discoveredModels: GeminiModelOption[]) => void;
  }
): Promise<TailoredOutput> {
  const systemInstruction = `You are an executive career writer who produces strictly honest, ATS-optimised CVs and authentically human cover letters.

SPELLING & LOCALE:
- Strictly use ${getLocaleLabel(params.spellingLocale)} throughout every section.

STRICT ANTI-HALLUCINATION CONTRACT:
1. Every job title, employer name, employment date, qualification, certification, technical tool, and metric in the tailored CV MUST come directly from the candidate's Master CV(s), Verified Career Notes, or the Confirmed Answers provided in this session.
2. NEVER invent experience, inflate job titles, fabricate percentages/metrics, or claim requirements from the job description that the candidate skipped or does not possess.
3. Any job description requirement that was skipped ("Leave off CV") or lacks evidence MUST be intentionally omitted from the CV and transparently listed in \`report.honestOmissions\`.
4. ATS optimisation means naturally weaving verified keywords and terminology from the job description into truthful descriptions, using clean standard headings, clear reverse-chronological dates, and measurable achievements already evidenced by the candidate.

AUTHENTIC VOICE & ANTI-CLICHÉ RULES FOR COVER LETTER:
1. Carefully study the candidate's Writing Examples (if provided) to replicate their real sentence rhythm, directness, phrasing, paragraph length, formality level, and sign-off habits.
2. STRICTLY BANNED WORDS AND PHRASES (NEVER USE ANY OF THESE): ${BANNED_AI_CLICHES.join(', ')}.
3. Write like a grounded, capable human addressing a hiring manager — concrete, concise, specific to the organisation and role, with zero flattery or robotic filler.`;

  const confirmedBlock =
    params.confirmedAnswers.length > 0
      ? params.confirmedAnswers
          .map((item) => `- ${item.questionTitle}: ${item.answer}`)
          .join('\n')
      : 'None added in this session.';

  const skippedBlock =
    params.skippedQuestions.length > 0
      ? params.skippedQuestions
          .map((item) => `- ${item.title} (${item.question}) -> INTENTIONALLY OMITTED BY CANDIDATE`)
          .join('\n')
      : 'None skipped.';

  const parts: ContentPart[] = [
    ...buildSourceParts('Candidate Master CV', params.cvDocs),
    ...buildSourceParts('Candidate Writing Example', params.writingExampleDocs),
    {
      text: `--- Verified Career Notes ---\n${
        params.careerNotesText.trim() || '(None recorded)'
      }\n--- End Verified Career Notes ---`,
    },
    {
      text: `--- Session Clarification Responses ---
Confirmed Facts Added Today:
${confirmedBlock}

Explicitly Skipped / Leave Off CV (DO NOT CLAIM THESE):
${skippedBlock}
--- End Session Clarification Responses ---`,
    },
    {
      text: `--- Target Job ---
Job Title: ${params.jobInput.jobTitle}
Application Date: ${params.jobInput.date}
Job Source: ${params.jobInput.jobSource}

Full Job Description:
${params.jobInput.jobDescription}
--- End Target Job ---

Generate the ATS-Optimised Tailored CV, authentic Human-Sounding Cover Letter, and ATS Keyword & Honesty Report as strict JSON.`,
    },
  ];

  const { response } = await generateContentWithFallback(
    apiKey,
    params.model || DEFAULT_GEMINI_MODEL,
    {
      contents: { parts },
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            cv: {
              type: Type.OBJECT,
              properties: {
                fullName: { type: Type.STRING },
                headline: { type: Type.STRING },
                contactLine: { type: Type.STRING },
                professionalSummary: { type: Type.STRING },
                coreCompetencies: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                experience: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      role: { type: Type.STRING },
                      organisation: { type: Type.STRING },
                      location: { type: Type.STRING },
                      dates: { type: Type.STRING },
                      summary: { type: Type.STRING },
                      achievements: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                    },
                    required: [
                      'role',
                      'organisation',
                      'location',
                      'dates',
                      'summary',
                      'achievements',
                    ],
                  },
                },
                education: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      qualification: { type: Type.STRING },
                      institution: { type: Type.STRING },
                      dates: { type: Type.STRING },
                      details: { type: Type.STRING },
                    },
                    required: ['qualification', 'institution', 'dates'],
                  },
                },
                certifications: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: [
                'fullName',
                'headline',
                'contactLine',
                'professionalSummary',
                'coreCompetencies',
                'experience',
                'education',
                'certifications',
              ],
            },
            coverLetter: {
              type: Type.OBJECT,
              properties: {
                senderLine: { type: Type.STRING },
                dateLine: { type: Type.STRING },
                recipientLine: { type: Type.STRING },
                subjectLine: { type: Type.STRING },
                salutation: { type: Type.STRING },
                paragraphs: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                signOff: { type: Type.STRING },
                signatureName: { type: Type.STRING },
              },
              required: [
                'senderLine',
                'dateLine',
                'recipientLine',
                'subjectLine',
                'salutation',
                'paragraphs',
                'signOff',
                'signatureName',
              ],
            },
            report: {
              type: Type.OBJECT,
              properties: {
                matchedKeywords: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      keyword: { type: Type.STRING },
                      evidenceInCv: { type: Type.STRING },
                    },
                    required: ['keyword', 'evidenceInCv'],
                  },
                },
                honestOmissions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      requirement: { type: Type.STRING },
                      importance: {
                        type: Type.STRING,
                        description: 'essential or desirable',
                      },
                      reasonOmitted: { type: Type.STRING },
                    },
                    required: ['requirement', 'importance', 'reasonOmitted'],
                  },
                },
                interviewTalkingPoints: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                voiceObservations: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                honestyStatement: { type: Type.STRING },
              },
              required: [
                'matchedKeywords',
                'honestOmissions',
                'interviewTalkingPoints',
                'voiceObservations',
                'honestyStatement',
              ],
            },
          },
          required: ['cv', 'coverLetter', 'report'],
        },
      },
    },
    params.onModelFallback
  );

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty generation response. Please retry.');
  }

  return JSON.parse(rawText) as TailoredOutput;
}
