import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  FolderOpen,
  Link2,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import type { ExportedDocsResult, JobCompatibility, TailoredOutput } from '../types';
import { computeCompatibilityDelta } from '../utils/compatibilityScore';
import {
  coverLetterToPlainText,
  cvToPlainText,
  detectBannedCliches,
} from '../utils/docFormatter';
import { sanitizeHttpUrl } from '../utils/jobUrl';
import { JobCompatibilityCard } from './JobCompatibilityCard';

interface GeneratedOutputStepProps {
  output: TailoredOutput;
  initialCompatibility?: JobCompatibility;
  exportedDocs: ExportedDocsResult | null;
  onStartNewApplication: () => void;
  onBackToAudit: () => void;
}

type PreviewTab = 'cv' | 'cover_letter' | 'honesty_report';

export function GeneratedOutputStep({
  output,
  initialCompatibility,
  exportedDocs,
  onStartNewApplication,
  onBackToAudit,
}: GeneratedOutputStepProps) {
  const [activeTab, setActiveTab] = useState<PreviewTab>('cv');
  const [copiedTarget, setCopiedTarget] = useState<'cv' | 'cover_letter' | null>(null);

  const letterPlain = coverLetterToPlainText(output.coverLetter);
  const cvPlain = cvToPlainText(output.cv);
  const clicheScan = detectBannedCliches(letterPlain);

  const handleCopy = async (target: 'cv' | 'cover_letter') => {
    const text = target === 'cv' ? cvPlain : letterPlain;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      window.setTimeout(() => setCopiedTarget(null), 2200);
    } catch {
      // Fallback copy if clipboard API unavailable
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedTarget(target);
      window.setTimeout(() => setCopiedTarget(null), 2200);
    }
  };

  return (
    <section aria-labelledby="step-c-heading" className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-emerald-700">
            Step 3 of 3 · Tailored &amp; Fact-Checked
          </p>
          <h1 id="step-c-heading" className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
            Ready to Review &amp; Edit in Google Docs
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Both documents are formatted with clean headings and bullet lists for ATS readability
            and strictly bounded to your verified facts.
          </p>
          {output.completedByModel && (
            <p className="mt-2 text-xs text-slate-500">
              Generated with{' '}
              <span className="font-mono font-semibold text-slate-700">
                {output.completedByModel}
              </span>
              {output.fallbackFromModel && (
                <span>
                  {' '}
                  (automatic fallback from{' '}
                  <span className="font-mono text-slate-600">{output.fallbackFromModel}</span>)
                </span>
              )}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToAudit}
            className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Review Clarifications
          </button>
          <button
            type="button"
            onClick={onStartNewApplication}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Application</span>
          </button>
        </div>
      </div>

      {/* Prominent Google Docs Export Banner */}
      {exportedDocs && (
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <FolderOpen className="h-4 w-4 text-accent-700 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">
                  {exportedDocs.isSandbox
                    ? 'Local Preview Export Folder (connect Google Drive to save real Google Docs)'
                    : 'Saved as editable Google Docs inside Google Drive'}
                </p>
                <p className="truncate font-mono text-xs font-semibold text-slate-900">
                  {exportedDocs.folderName}
                </p>
              </div>
            </div>

            {exportedDocs.folderLink && !exportedDocs.isSandbox && (
              <a
                href={exportedDocs.folderLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-700 hover:underline whitespace-nowrap shrink-0"
              >
                <span>Open Drive Folder</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* CV Google Doc CTA */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50/70 p-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-950">
                  {exportedDocs.cvDocName}
                </p>
                <p className="text-xs text-slate-500">Editable Google Doc · ATS-optimised CV</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopy('cv')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  {copiedTarget === 'cv' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy CV</span>
                    </>
                  )}
                </button>
                <a
                  href={exportedDocs.cvDocLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md bg-accent-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-accent-800 whitespace-nowrap shrink-0"
                >
                  <span>Open in Google Docs</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>

            {/* Cover Letter Google Doc CTA */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50/70 p-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-950">
                  {exportedDocs.coverLetterDocName}
                </p>
                <p className="text-xs text-slate-500">Editable Google Doc · Voice-matched letter</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopy('cover_letter')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  {copiedTarget === 'cover_letter' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy Letter</span>
                    </>
                  )}
                </button>
                <a
                  href={exportedDocs.coverLetterDocLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md bg-accent-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-accent-800 whitespace-nowrap shrink-0"
                >
                  <span>Open in Google Docs</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>

          {(sanitizeHttpUrl(exportedDocs.jobUrl) || exportedDocs.detailsDocLink) && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Link2 className="h-4 w-4 text-accent-700 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900">
                    {exportedDocs.detailsDocName || 'Application Details'} saved in folder
                  </p>
                  {sanitizeHttpUrl(exportedDocs.jobUrl) && (
                    <p className="truncate font-mono text-[11px] text-slate-500">
                      {sanitizeHttpUrl(exportedDocs.jobUrl)}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold shrink-0">
                {sanitizeHttpUrl(exportedDocs.jobUrl) && (
                  <a
                    href={sanitizeHttpUrl(exportedDocs.jobUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-accent-700 hover:underline whitespace-nowrap"
                  >
                    <span>Open Job Advert</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
                {exportedDocs.detailsDocLink && (
                  <a
                    href={exportedDocs.detailsDocLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-950 hover:underline whitespace-nowrap"
                  >
                    <span>Application Details Doc</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Verified Job Compatibility Score Card (prominently above CV & Cover Letter tabs) */}
      <JobCompatibilityCard
        compatibility={output.compatibility}
        stageLabel="Verified Job Compatibility Score"
        stageHint="Recalculated strictly from your master CV, Verified Career Notes, and confirmed session clarifications. Skipped requirements are never counted."
        previousScore={initialCompatibility?.score}
      />

      {/* Segmented Document Preview Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Generated document views"
          className="inline-flex max-w-full overflow-x-auto items-center gap-1 rounded-lg bg-slate-200/70 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cv'}
            onClick={() => setActiveTab('cv')}
            className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'cv'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            ATS-Optimised CV
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cover_letter'}
            onClick={() => setActiveTab('cover_letter')}
            className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'cover_letter'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Cover Letter
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'honesty_report'}
            onClick={() => setActiveTab('honesty_report')}
            className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'honesty_report'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            ATS Keyword &amp; Honesty Report
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-600">
          <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
          <span>
            {clicheScan.length === 0
              ? 'Anti-cliché check passed (0 banned AI phrases)'
              : `Flagged phrasing: ${clicheScan.join(', ')}`}
          </span>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'cv' && (
        <article className="rounded-lg border border-slate-200 bg-white p-8 sm:p-10 font-serif text-slate-900">
          <header className="border-b border-slate-200 pb-5">
            <h2 className="font-sans text-2xl font-bold tracking-tight text-slate-950">
              {output.cv.fullName}
            </h2>
            {output.cv.headline && (
              <p className="mt-1 font-sans text-sm font-semibold text-accent-700">
                {output.cv.headline}
              </p>
            )}
            {output.cv.contactLine && (
              <p className="mt-1 font-sans text-xs text-slate-600">{output.cv.contactLine}</p>
            )}
          </header>

          <div className="mt-6 space-y-7">
            <div>
              <h3 className="font-sans text-xs font-bold tracking-wide text-slate-500 border-b border-slate-200 pb-1.5">
                Professional Profile
              </h3>
              <p className="mt-3 text-[15px] leading-relaxed text-slate-800">
                {output.cv.professionalSummary}
              </p>
            </div>

            {output.cv.coreCompetencies.length > 0 && (
              <div>
                <h3 className="font-sans text-xs font-bold tracking-wide text-slate-500 border-b border-slate-200 pb-1.5">
                  Core Competencies
                </h3>
                <ul className="mt-3 grid grid-cols-1 gap-x-8 gap-y-1.5 sm:grid-cols-2 list-disc pl-5 text-sm text-slate-800">
                  {output.cv.coreCompetencies.map((comp) => (
                    <li key={comp}>{comp}</li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <h3 className="font-sans text-xs font-bold tracking-wide text-slate-500 border-b border-slate-200 pb-1.5">
                Professional Experience
              </h3>
              <div className="mt-4 space-y-6">
                {output.cv.experience.map((exp, index) => (
                  <div key={`${exp.organisation}-${exp.role}-${index}`}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 className="font-sans text-base font-semibold text-slate-950">
                        {exp.role}
                      </h4>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {exp.dates}
                      </span>
                    </div>
                    <p className="font-sans text-xs font-medium text-slate-600">
                      {exp.organisation}
                      {exp.location ? ` · ${exp.location}` : ''}
                    </p>
                    {exp.summary && (
                      <p className="mt-2 text-sm leading-relaxed text-slate-800">{exp.summary}</p>
                    )}
                    {exp.achievements.length > 0 && (
                      <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-800">
                        {exp.achievements.map((ach, i) => (
                          <li key={i}>{ach}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {output.cv.education.length > 0 && (
              <div>
                <h3 className="font-sans text-xs font-bold tracking-wide text-slate-500 border-b border-slate-200 pb-1.5">
                  Education
                </h3>
                <div className="mt-3 space-y-2.5">
                  {output.cv.education.map((ed, idx) => (
                    <div
                      key={`${ed.institution}-${idx}`}
                      className="flex flex-wrap items-baseline justify-between gap-2 text-sm"
                    >
                      <div>
                        <span className="font-sans font-semibold text-slate-950">
                          {ed.qualification}
                        </span>
                        <span className="text-slate-600"> — {ed.institution}</span>
                        {ed.details && <p className="text-xs text-slate-500">{ed.details}</p>}
                      </div>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {ed.dates}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {output.cv.certifications.length > 0 && (
              <div>
                <h3 className="font-sans text-xs font-bold tracking-wide text-slate-500 border-b border-slate-200 pb-1.5">
                  Certifications &amp; Training
                </h3>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-800">
                  {output.cv.certifications.map((cert) => (
                    <li key={cert}>{cert}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </article>
      )}

      {activeTab === 'cover_letter' && (
        <article className="rounded-lg border border-slate-200 bg-white p-8 sm:p-10 font-serif text-slate-900">
          <div className="max-w-2xl space-y-4">
            <div className="font-sans text-xs text-slate-600 space-y-1 border-b border-slate-100 pb-4">
              <p className="font-semibold text-slate-900">{output.coverLetter.senderLine}</p>
              <p>{output.coverLetter.dateLine}</p>
              <p>{output.coverLetter.recipientLine}</p>
            </div>

            {output.coverLetter.subjectLine && (
              <p className="pt-2 font-sans text-sm font-semibold text-slate-950">
                {output.coverLetter.subjectLine}
              </p>
            )}

            <p className="pt-1 text-[15px]">{output.coverLetter.salutation}</p>

            {output.coverLetter.paragraphs.map((para, idx) => (
              <p key={idx} className="text-[15px] leading-7 text-slate-800">
                {para}
              </p>
            ))}

            <div className="pt-3 text-[15px]">
              <p>{output.coverLetter.signOff}</p>
              <p className="mt-1 font-sans font-semibold text-slate-950">
                {output.coverLetter.signatureName}
              </p>
            </div>
          </div>
        </article>
      )}

      {activeTab === 'honesty_report' && (
        <div className="space-y-6">
          {/* Compatibility Breakdown at Top of ATS Match & Honesty Report */}
          {(() => {
            const comp = output.compatibility;
            const delta = computeCompatibilityDelta(initialCompatibility?.score, comp.score);
            return (
              <div
                data-testid="honesty-report-compatibility-summary"
                className="rounded-lg border border-slate-200 bg-white p-5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-950">
                      ATS Match &amp; Compatibility Breakdown
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Honest role suitability calculated solely from verified facts included in your
                      application.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                    <span className="font-bold text-slate-950">
                      {comp.score}% · {comp.verdictLabel}
                    </span>
                    {delta !== null && delta !== 0 && (
                      <span
                        className={
                          delta > 0 ? 'font-semibold text-emerald-700' : 'font-semibold text-amber-700'
                        }
                      >
                        ({delta > 0 ? `+${delta}%` : `${delta}%`} vs baseline)
                      </span>
                    )}
                  </div>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-700">{comp.summary}</p>
                <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3.5 text-xs sm:grid-cols-3">
                  <div className="flex items-center justify-between sm:block">
                    <dt className="text-slate-500">Core Skills &amp; Tech</dt>
                    <dd className="mt-0.5 font-mono text-sm font-bold text-slate-950 tabular-nums">
                      {comp.breakdown.coreSkillsAndTech}%
                    </dd>
                  </div>
                  <div className="flex items-center justify-between sm:block">
                    <dt className="text-slate-500">Experience &amp; Seniority</dt>
                    <dd className="mt-0.5 font-mono text-sm font-bold text-slate-950 tabular-nums">
                      {comp.breakdown.experienceAndSeniority}%
                    </dd>
                  </div>
                  <div className="flex items-center justify-between sm:block">
                    <dt className="text-slate-500">Qualifications &amp; Certs</dt>
                    <dd className="mt-0.5 font-mono text-sm font-bold text-slate-950 tabular-nums">
                      {comp.breakdown.qualificationsAndCerts}%
                    </dd>
                  </div>
                </dl>
              </div>
            );
          })()}

          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-700 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-emerald-950">Verification Statement</h2>
                <p className="mt-1 text-sm leading-relaxed text-emerald-900">
                  {output.report.honestyStatement}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Matched ATS Keywords */}
            <section className="rounded-lg border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-950">
                Matched ATS Keywords ({output.report.matchedKeywords.length})
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Every matched keyword is backed by concrete evidence from your CV or Career Notes.
              </p>
              <div className="mt-4 divide-y divide-slate-100">
                {output.report.matchedKeywords.map((item) => (
                  <div key={item.keyword} className="py-3">
                    <p className="text-sm font-semibold text-slate-900">{item.keyword}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                      {item.evidenceInCv}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Honest Omissions */}
            <section className="rounded-lg border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-950">
                Honest Omissions ({output.report.honestOmissions.length})
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Requirements from the job advert intentionally left off your CV because they were
                unverified or skipped.
              </p>
              {output.report.honestOmissions.length === 0 ? (
                <p className="mt-4 text-sm text-slate-600">
                  No major requirements had to be omitted.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {output.report.honestOmissions.map((item) => (
                    <div key={item.requirement} className="py-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">{item.requirement}</p>
                        <span className="text-xs font-medium capitalize text-amber-700 shrink-0">
                          {item.importance}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                        {item.reasonOmitted}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Interview Talking Points */}
            <section className="rounded-lg border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-950">
                Suggested Interview Talking Points
              </h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
                {output.report.interviewTalkingPoints.map((point, idx) => (
                  <li key={idx}>{point}</li>
                ))}
              </ul>
            </section>

            {/* Authentic Voice Calibration */}
            <section className="rounded-lg border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-accent-700" aria-hidden="true" />
                <h2 className="text-base font-semibold text-slate-950">
                  Writing Voice Calibration
                </h2>
              </div>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
                {output.report.voiceObservations.map((obs, idx) => (
                  <li key={idx}>{obs}</li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}
    </section>
  );
}
