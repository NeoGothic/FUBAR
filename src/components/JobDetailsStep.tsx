import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  Folder,
  Info,
  Link2,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import type { JobInput, WorkspaceFolders } from '../types';
import { buildApplicationFolderName } from '../utils/folderName';
import { detectJobSourceFromUrl, sanitizeHttpUrl } from '../utils/jobUrl';
import type { ProcessTrackerState } from '../utils/processProgress';
import { AuditProgressTracker } from './AuditProgressTracker';

export interface UrlFetchStatus {
  kind: 'info' | 'success';
  message: string;
}

interface JobDetailsStepProps {
  jobInput: JobInput;
  errors: Record<string, string>;
  folders: WorkspaceFolders;
  activeCvCount: number;
  activeWritingCount: number;
  isAuditing: boolean;
  processTracker: ProcessTrackerState | null;
  includeBritishBanter: boolean;
  isFetchingUrl: boolean;
  urlFetchStatus: UrlFetchStatus | null;
  isSandbox: boolean;
  onChangeJobInput: (next: JobInput) => void;
  onFetchJobUrl: (url: string) => Promise<void>;
  onSubmitAudit: () => void;
  onLoadSampleJob?: () => void;
  onOpenVault: () => void;
}

export function JobDetailsStep({
  jobInput,
  errors,
  folders,
  activeCvCount,
  activeWritingCount,
  isAuditing,
  processTracker,
  includeBritishBanter,
  isFetchingUrl,
  urlFetchStatus,
  isSandbox,
  onChangeJobInput,
  onFetchJobUrl,
  onSubmitAudit,
  onLoadSampleJob,
  onOpenVault,
}: JobDetailsStepProps) {
  const folderPreview = buildApplicationFolderName(
    jobInput.jobTitle,
    jobInput.date,
    jobInput.jobSource
  );
  const validJobUrl = sanitizeHttpUrl(jobInput.jobUrl ?? '');

  const handleJobUrlChange = (nextUrl: string) => {
    const trimmedSource = jobInput.jobSource.trim();
    const detectedSource = !trimmedSource ? detectJobSourceFromUrl(nextUrl) : null;
    onChangeJobInput({
      ...jobInput,
      jobUrl: nextUrl,
      ...(detectedSource ? { jobSource: detectedSource } : {}),
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitAudit();
  };

  return (
    <section aria-labelledby="step-a-heading" className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-accent-700">Step 1 of 3 · Job Details</p>
          <h1 id="step-a-heading" className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
            Target Role &amp; Job Description
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Enter the role metadata and paste the complete job description. F.U.B.A.R. will audit
            your CV and Verified Career Notes for timeline gaps and unverified requirements before
            writing anything.
          </p>
        </div>

        {isSandbox && onLoadSampleJob && !isAuditing && (
          <button
            type="button"
            onClick={onLoadSampleJob}
            className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Fill Sample IT Manager Role
          </button>
        )}
      </div>

      {isAuditing && processTracker?.mode === 'audit' ? (
        <AuditProgressTracker
          tracker={processTracker}
          includeBritishBanter={includeBritishBanter}
        />
      ) : (
        <>
          {activeCvCount === 0 && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
            >
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <p>
                  No active master CV is selected in <strong>Current CV</strong>. Upload or enable
                  at least one CV file before running a fact-checked audit.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenVault}
                className="rounded-md border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0"
              >
                Manage CV Files
              </button>
            </div>
          )}

          <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-lg border border-slate-200 bg-white p-6 space-y-6"
      >
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label htmlFor="job-title-input" className="block text-xs font-semibold text-slate-800">
              Job Title
            </label>
            <input
              id="job-title-input"
              type="text"
              value={jobInput.jobTitle}
              onChange={(e) =>
                onChangeJobInput({ ...jobInput, jobTitle: e.target.value })
              }
              placeholder="e.g. IT Manager"
              aria-invalid={Boolean(errors.jobTitle)}
              className={`mt-1.5 w-full rounded-md border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                errors.jobTitle
                  ? 'border-red-400 focus:border-red-600 focus:ring-red-600/20'
                  : 'border-slate-300 focus:border-accent-700 focus:ring-accent-700/20'
              }`}
            />
            {errors.jobTitle && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.jobTitle}</span>
              </p>
            )}
          </div>

          <div>
            <label htmlFor="job-date-input" className="block text-xs font-semibold text-slate-800">
              Date (Month Year)
            </label>
            <input
              id="job-date-input"
              type="text"
              value={jobInput.date}
              onChange={(e) =>
                onChangeJobInput({ ...jobInput, date: e.target.value })
              }
              placeholder="e.g. June 2026"
              aria-invalid={Boolean(errors.date)}
              className={`mt-1.5 w-full rounded-md border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                errors.date
                  ? 'border-red-400 focus:border-red-600 focus:ring-red-600/20'
                  : 'border-slate-300 focus:border-accent-700 focus:ring-accent-700/20'
              }`}
            />
            {errors.date && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.date}</span>
              </p>
            )}
          </div>

          <div>
            <label htmlFor="job-source-input" className="block text-xs font-semibold text-slate-800">
              Job Source
            </label>
            <input
              id="job-source-input"
              type="text"
              value={jobInput.jobSource}
              onChange={(e) =>
                onChangeJobInput({ ...jobInput, jobSource: e.target.value })
              }
              placeholder="e.g. Indeed, LinkedIn, Company Website"
              aria-invalid={Boolean(errors.jobSource)}
              className={`mt-1.5 w-full rounded-md border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                errors.jobSource
                  ? 'border-red-400 focus:border-red-600 focus:ring-red-600/20'
                  : 'border-slate-300 focus:border-accent-700 focus:ring-accent-700/20'
              }`}
            />
            {errors.jobSource && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.jobSource}</span>
              </p>
            )}
          </div>
        </div>

        {/* Job Posting URL Input + Auto-detect Job Source + Fetch Details + Open Link */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="job-url-input" className="block text-xs font-semibold text-slate-800">
              Job Posting URL{' '}
              <span className="font-normal text-slate-500">(Optional)</span>
            </label>
            <span className="text-[11px] text-slate-500">
              Auto-detects Job Source &amp; saves a reference link in your Drive folder
            </span>
          </div>

          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-stretch">
            <div className="relative flex-1 min-w-0">
              <Link2
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="job-url-input"
                type="url"
                value={jobInput.jobUrl ?? ''}
                onChange={(e) => handleJobUrlChange(e.target.value)}
                placeholder="https://www.indeed.co.uk/viewjob?jk=..."
                className="w-full rounded-md border border-slate-300 bg-white py-2.5 pl-9 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-accent-700 focus:outline-none focus:ring-2 focus:ring-accent-700/20"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={!validJobUrl || isFetchingUrl}
                onClick={() => {
                  if (validJobUrl) void onFetchJobUrl(validJobUrl);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {isFetchingUrl ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Fetching...</span>
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Fetch Details</span>
                  </>
                )}
              </button>

              {validJobUrl && (
                <a
                  href={validJobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open original job posting link"
                  title="Open original job posting in a new tab"
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-accent-200 bg-accent-50/70 px-3.5 py-2.5 text-xs font-semibold text-accent-700 hover:bg-accent-100/70 whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Open Link</span>
                </a>
              )}
            </div>
          </div>

          {urlFetchStatus && (
            <div
              role="status"
              data-testid="job-url-fetch-status"
              className={`mt-2.5 flex items-start gap-2 rounded-md border px-3.5 py-2.5 text-xs leading-relaxed ${
                urlFetchStatus.kind === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  : 'border-amber-200 bg-amber-50/80 text-amber-950'
              }`}
            >
              {urlFetchStatus.kind === 'success' ? (
                <CheckCircle2
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
              ) : (
                <Info
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700"
                  aria-hidden="true"
                />
              )}
              <span>{urlFetchStatus.message}</span>
            </div>
          )}
        </div>

        {/* Live Google Drive Folder Name Preview */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Folder className="h-4 w-4 text-accent-700 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500">
                Google Drive destination folder preview
              </p>
              <p
                data-testid="folder-name-preview"
                className="truncate font-mono text-xs font-medium text-slate-900"
              >
                {folders.rootFolderName} / {folderPreview}
              </p>
            </div>
          </div>
          <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
            {validJobUrl
              ? 'Exports CV, Cover Letter & Application Details link'
              : 'Exports editable Google Docs for CV & Cover Letter'}
          </span>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="job-description-input"
              className="block text-xs font-semibold text-slate-800"
            >
              Full Job Description
            </label>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
              {jobInput.jobDescription.trim().length} chars
            </span>
          </div>
          <textarea
            id="job-description-input"
            rows={11}
            value={jobInput.jobDescription}
            onChange={(e) =>
              onChangeJobInput({ ...jobInput, jobDescription: e.target.value })
            }
            placeholder="Paste the complete job advert, responsibilities, and essential/desirable criteria here..."
            aria-invalid={Boolean(errors.jobDescription)}
            className={`mt-1.5 w-full rounded-md border px-3.5 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
              errors.jobDescription
                ? 'border-red-400 focus:border-red-600 focus:ring-red-600/20'
                : 'border-slate-300 focus:border-accent-700 focus:ring-accent-700/20'
            }`}
          />
          {errors.jobDescription && (
            <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.jobDescription}</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5">
          <p className="text-xs text-slate-600">
            Audit inputs: <strong className="text-slate-900 tabular-nums">{activeCvCount}</strong>{' '}
            active CV file(s) ·{' '}
            <strong className="text-slate-900 tabular-nums">{activeWritingCount}</strong> writing
            example(s) · <strong className="text-slate-900">Verified Career Notes</strong>
          </p>

          <button
            type="submit"
            disabled={isAuditing || activeCvCount === 0}
            className="inline-flex items-center gap-2 rounded-md bg-accent-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-700 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <span>Audit CV &amp; Timeline</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>
        </>
      )}
    </section>
  );
}
