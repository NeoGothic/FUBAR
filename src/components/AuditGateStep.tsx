import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  HelpCircle,
  Loader2,
  ShieldCheck,
  Slash,
} from 'lucide-react';
import type {
  AuditQuestion,
  AuditResult,
  QuestionResponse,
} from '../types';
import type { ProcessTrackerState } from '../utils/processProgress';
import { AuditProgressTracker } from './AuditProgressTracker';
import { JobCompatibilityCard } from './JobCompatibilityCard';

interface AuditGateStepProps {
  auditResult: AuditResult;
  responses: Record<string, QuestionResponse>;
  isGenerating: boolean;
  processTracker: ProcessTrackerState | null;
  includeBritishBanter: boolean;
  onUpdateResponse: (questionId: string, next: Partial<QuestionResponse>) => void;
  onBackToJobDetails: () => void;
  onProceedToGenerate: () => void;
}

function getCategoryMeta(category: AuditQuestion['category']) {
  switch (category) {
    case 'timeline_gap':
      return {
        label: 'Employment Timeline Gap',
        icon: CalendarClock,
        colorClass: 'text-amber-700',
      };
    case 'missing_requirement':
      return {
        label: 'Unverified Job Requirement',
        icon: ShieldCheck,
        colorClass: 'text-slate-700',
      };
    case 'ambiguous_scope':
      return {
        label: 'Scope & Scale Clarification',
        icon: HelpCircle,
        colorClass: 'text-accent-700',
      };
  }
}

export function AuditGateStep({
  auditResult,
  responses,
  isGenerating,
  processTracker,
  includeBritishBanter,
  onUpdateResponse,
  onBackToJobDetails,
  onProceedToGenerate,
}: AuditGateStepProps) {
  const totalQuestions = auditResult.questions.length;
  const answeredCount = auditResult.questions.filter((q) => {
    const r = responses[q.id];
    return r && !r.skipped && r.answer.trim().length > 0;
  }).length;
  const skippedCount = auditResult.questions.filter((q) => responses[q.id]?.skipped).length;
  const remainingCount = totalQuestions - answeredCount - skippedCount;

  return (
    <section aria-labelledby="step-b-heading" className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-accent-700">
            Step 2 of 3 · Pre-Generation Fact &amp; Gap Audit
          </p>
          <h1 id="step-b-heading" className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
            Clarification &amp; Honesty Gate
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Confirm any timeline gaps, missing skills, or ambiguous scope below. Confirmed answers
            are appended to your{' '}
            <span className="font-semibold text-slate-800">Verified Career Notes</span> Google Doc
            automatically. Skipped items are honestly left off your CV.
          </p>
          {auditResult.completedByModel && (
            <p className="mt-2 text-xs text-slate-500">
              Audit completed by{' '}
              <span className="font-mono font-semibold text-slate-700">
                {auditResult.completedByModel}
              </span>
              {auditResult.fallbackFromModel && (
                <span>
                  {' '}
                  (automatic fallback from{' '}
                  <span className="font-mono text-slate-600">{auditResult.fallbackFromModel}</span>)
                </span>
              )}
            </p>
          )}
        </div>

        {!isGenerating && (
          <button
            type="button"
            onClick={onBackToJobDetails}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit Job Details</span>
          </button>
        )}
      </div>

      {isGenerating && processTracker?.mode === 'generate' ? (
        <AuditProgressTracker
          tracker={processTracker}
          includeBritishBanter={includeBritishBanter}
        />
      ) : (
        <>
          {/* Initial Baseline Job Compatibility Score */}
          <JobCompatibilityCard
            compatibility={auditResult.compatibility}
            stageLabel="Initial Job Compatibility Score (Baseline)"
            stageHint="Based strictly on verified facts currently in your master CV and Verified Career Notes — before answering gap questions below."
          />

          {/* Verified Baseline Summary */}
          <div className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-950">
              Verified Baseline · {auditResult.candidateName}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 font-mono tabular-nums">
            <span>{auditResult.detectedGapsCount} timeline gap(s)</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>{auditResult.missingRequirementsCount} unverified skill(s)</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>{auditResult.ambiguousItemsCount} scope item(s)</span>
          </div>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate-700">{auditResult.verifiedSummary}</p>
      </div>

      {/* Clarification Q&A Panel */}
      {totalQuestions === 0 ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-700 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-emerald-950">
                No unexplained gaps or unverified claims detected
              </h2>
              <p className="mt-1 text-sm text-emerald-900/90">
                Your master CV and Verified Career Notes already provide clean factual coverage for
                this role. You can proceed straight to tailored CV and cover letter generation.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {auditResult.questions.map((item, idx) => {
            const response = responses[item.id] ?? {
              questionId: item.id,
              answer: '',
              skipped: false,
            };
            const meta = getCategoryMeta(item.category);
            const Icon = meta.icon;
            const isAnswered = !response.skipped && response.answer.trim().length > 0;

            return (
              <article
                key={item.id}
                className={`rounded-lg border p-5 transition-colors ${
                  response.skipped
                    ? 'border-slate-200 bg-slate-50/80'
                    : isAnswered
                      ? 'border-emerald-200 bg-white'
                      : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs">
                    <Icon className={`h-4 w-4 shrink-0 ${meta.colorClass}`} aria-hidden="true" />
                    <span className={`font-semibold ${meta.colorClass}`}>
                      0{idx + 1}. {meta.label}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="capitalize text-slate-500">{item.severity}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateResponse(item.id, {
                        skipped: !response.skipped,
                        answer: !response.skipped ? '' : response.answer,
                      })
                    }
                    aria-pressed={response.skipped}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                      response.skipped
                        ? 'border-slate-400 bg-slate-800 text-white hover:bg-slate-700'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Slash className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {response.skipped ? 'Skipped (Will leave off CV)' : 'Skip / Leave off CV'}
                    </span>
                  </button>
                </div>

                <h3 className="mt-2.5 text-base font-semibold text-slate-950">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{item.question}</p>
                {item.contextFromSource && (
                  <p className="mt-2 font-mono text-xs text-slate-500">
                    Reference: {item.contextFromSource}
                  </p>
                )}

                {!response.skipped && (
                  <div className="mt-4">
                    <label
                      htmlFor={`answer-${item.id}`}
                      className="block text-xs font-semibold text-slate-800"
                    >
                      Your verified factual clarification (saved to Verified Career Notes)
                    </label>
                    <textarea
                      id={`answer-${item.id}`}
                      rows={2}
                      value={response.answer}
                      onChange={(e) =>
                        onUpdateResponse(item.id, {
                          answer: e.target.value,
                          skipped: false,
                        })
                      }
                      placeholder="Provide accurate context, dates, or scope — or click 'Skip / Leave off CV' above if not applicable."
                      className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-accent-700 focus:outline-none focus:ring-2 focus:ring-accent-700/20"
                    />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white px-6 py-4">
        <div className="text-xs text-slate-600 tabular-nums">
          {totalQuestions > 0 ? (
            <>
              <strong className="text-emerald-700">{answeredCount}</strong> answered ·{' '}
              <strong className="text-slate-800">{skippedCount}</strong> skipped ·{' '}
              <strong className="text-amber-700">{remainingCount}</strong> unanswered (unanswered
              items are treated as skipped so nothing is fabricated)
            </>
          ) : (
            <span>Ready to generate your tailored CV, Cover Letter, and Honesty Report.</span>
          )}
        </div>

        <button
          type="button"
          onClick={onProceedToGenerate}
          disabled={isGenerating}
          className="inline-flex items-center gap-2 rounded-md bg-accent-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-700 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Generating Tailored CV &amp; Cover Letter...</span>
            </>
          ) : (
            <>
              <span>
                {answeredCount > 0
                  ? 'Save Notes & Generate Tailored CV & Cover Letter'
                  : 'Generate Tailored CV & Cover Letter'}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </div>
        </>
      )}
    </section>
  );
}
