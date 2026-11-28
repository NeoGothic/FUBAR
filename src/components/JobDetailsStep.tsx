import { AlertCircle, ArrowRight, Folder, Loader2, ShieldAlert } from 'lucide-react';
import type { JobInput, WorkspaceFolders } from '../types';
import { buildApplicationFolderName } from '../utils/folderName';

interface JobDetailsStepProps {
  jobInput: JobInput;
  errors: Record<string, string>;
  folders: WorkspaceFolders;
  activeCvCount: number;
  activeWritingCount: number;
  isAuditing: boolean;
  isSandbox: boolean;
  onChangeJobInput: (next: JobInput) => void;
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
  isSandbox,
  onChangeJobInput,
  onSubmitAudit,
  onLoadSampleJob,
  onOpenVault,
}: JobDetailsStepProps) {
  const folderPreview = buildApplicationFolderName(
    jobInput.jobTitle,
    jobInput.date,
    jobInput.jobSource
  );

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

        {isSandbox && onLoadSampleJob && (
          <button
            type="button"
            onClick={onLoadSampleJob}
            className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Fill Sample IT Manager Role
          </button>
        )}
      </div>

      {activeCvCount === 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <p>
              No active master CV is selected in <strong>Current CV</strong>. Upload or enable at
              least one CV file before running a fact-checked audit.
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
            Exports editable Google Docs for CV &amp; Cover Letter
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
            {isAuditing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Auditing CV &amp; Timeline...</span>
              </>
            ) : (
              <>
                <span>Run Fact &amp; Gap Audit</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
