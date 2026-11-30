import { useEffect } from 'react';
import {
  FolderKanban,
  HardDrive,
  HelpCircle,
  KeyRound,
  ShieldCheck,
  X,
} from 'lucide-react';

interface WhatIsFubarModalProps {
  open: boolean;
  onClose: () => void;
}

const WORKFLOW_STEPS = [
  {
    number: '1',
    title: 'Set Up Your Source Folders',
    description:
      'Connect your Google Drive once and upload your master CV(s) into Current CV and samples of your natural writing (past cover letters, emails, or an AI-generated style guide) into Writing Examples.',
  },
  {
    number: '2',
    title: 'Enter Target Role Details',
    description:
      'Paste the job title, date, job source (e.g., Indeed, LinkedIn), optional job URL, and full job description.',
  },
  {
    number: '3',
    title: 'Fact & Gap Audit (Zero Lying)',
    description:
      'Before writing anything, F.U.B.A.R. compares your CV and Career Notes against the job advert. If it spots an unexplained date gap or a requested qualification not on your CV, it pauses and asks you directly—saving your confirmed answers to Career Notes so it never asks twice.',
  },
  {
    number: '4',
    title: 'Tailored Google Docs Export',
    description:
      'F.U.B.A.R. creates a dedicated subfolder ({job_title}-{date}-{job_source}) inside your FUBAR-Jobs Drive folder and saves your tailored CV and Cover Letter as editable Google Docs, alongside an ATS Match & Honesty Report.',
  },
] as const;

const APP_SECTIONS = [
  {
    name: 'Setup & Connection Check',
    detail:
      'Verifies your Google Drive sign-in, folder links, and Gemini API key on startup so you only configure things once.',
  },
  {
    name: 'Target Role & Job Description',
    detail:
      'Where you enter the advert details, preview the Drive folder name that will be created, and launch the audit.',
  },
  {
    name: 'Clarification Q&A Gate',
    detail:
      'Interactive questions where you verify timeline gaps or missing skills before generation (or choose to leave them off).',
  },
  {
    name: 'Settings',
    detail:
      'Lets you switch Gemini models (free or paid tier), manage active CV/writing files, relink your FUBAR-Jobs Drive folder, edit Career Notes, or toggle the British loading banter.',
  },
] as const;

const DRIVE_FOLDERS = [
  {
    name: 'Current CV',
    detail: 'Holds your master CV(s) used as the factual source of truth.',
  },
  {
    name: 'Writing Examples',
    detail:
      'Holds your writing samples so the AI mirrors your real tone, cadence, and UK/US spelling.',
  },
  {
    name: 'Career Notes',
    detail:
      'Stores your Verified Career Notes Google Doc containing confirmed answers from past audits.',
  },
  {
    name: '{job_title}-{date}-{job_source}',
    detail:
      'Created automatically for each application to store your tailored CV, Cover Letter, and job URL reference.',
  },
] as const;

export function WhatIsFubarModal({ open, onClose }: WhatIsFubarModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      data-testid="what-is-fubar-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="what-is-fubar-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xl">
        {/* Sticky Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4 shrink-0">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent-50 text-accent-700 border border-accent-200">
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="what-is-fubar-title" className="text-lg font-bold text-slate-950">
                What is F.U.B.A.R.?
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Plain-English guide to how F.U.B.A.R. works, its Drive folders, and your privacy.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 shrink-0"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-7">
          {/* Section 1: What F.U.B.A.R. Does */}
          <section aria-labelledby="fubar-guide-section-1" className="rounded-lg border border-slate-200 bg-slate-50/70 p-5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-accent-700">
              Overview
            </p>
            <h3
              id="fubar-guide-section-1"
              className="mt-1 text-base font-bold text-slate-950 sm:text-lg"
            >
              F.U.B.A.R. — Formatted Uniquely to Beat Automated Recruiters
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
              F.U.B.A.R. is an honest, privacy-first CV and cover letter tailoring assistant that
              runs 100% in your browser. Instead of inventing fake experience or spitting out
              generic AI clichés, it cross-checks your real career history against a job
              description and asks you directly about any employment gaps or missing details. Once
              verified, it generates an ATS-optimised CV and a human-sounding cover letter written
              in your own natural voice.
            </p>
          </section>

          {/* Section 2: How It Works (Step-by-Step Workflow) */}
          <section aria-labelledby="fubar-guide-section-2">
            <h3 id="fubar-guide-section-2" className="text-sm font-bold text-slate-950">
              How It Works (Step-by-Step Workflow)
            </h3>
            <ol className="mt-3 space-y-3">
              {WORKFLOW_STEPS.map((step) => (
                <li
                  key={step.number}
                  className="flex items-start gap-3.5 rounded-lg border border-slate-200 bg-white p-4"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-700 font-mono text-xs font-bold text-white mt-0.5">
                    {step.number}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-950">{step.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {step.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {/* Section 3: What Each Section & Folder Does */}
          <section aria-labelledby="fubar-guide-section-3" className="space-y-4">
            <h3 id="fubar-guide-section-3" className="text-sm font-bold text-slate-950">
              What Each Section &amp; Folder Does
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {APP_SECTIONS.map((item) => (
                <div
                  key={item.name}
                  className="rounded-lg border border-slate-200 bg-white p-3.5"
                >
                  <p className="text-xs font-semibold text-slate-950">{item.name}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.detail}</p>
                </div>
              ))}
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-950">
                <FolderKanban className="h-4 w-4 text-accent-700 shrink-0" aria-hidden="true" />
                <span>Google Drive Folders (inside FUBAR-Jobs)</span>
              </div>
              <dl className="mt-3 divide-y divide-slate-200/80 text-xs">
                {DRIVE_FOLDERS.map((folder) => (
                  <div
                    key={folder.name}
                    className="py-2.5 first:pt-0 last:pb-0 flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-3"
                  >
                    <dt className="font-mono font-semibold text-slate-900 shrink-0 sm:w-56">
                      {folder.name}
                    </dt>
                    <dd className="leading-relaxed text-slate-600">{folder.detail}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          {/* Section 4: Why F.U.B.A.R. Needs Google Drive & the Gemini API */}
          <section aria-labelledby="fubar-guide-section-4" className="space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <h3 id="fubar-guide-section-4" className="text-sm font-bold text-slate-950">
                Why F.U.B.A.R. Needs Google Drive &amp; the Gemini API
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Google Drive Privacy Card */}
              <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5">
                <div className="flex items-center gap-2">
                  <HardDrive className="h-4 w-4 text-accent-700 shrink-0" aria-hidden="true" />
                  <h4 className="text-xs font-bold text-slate-950">
                    Why It Needs Google Drive Access (
                    <code className="font-mono text-[11px] text-accent-800">drive.file</code> scope
                    only)
                  </h4>
                </div>
                <ul className="list-disc space-y-2 pl-4 text-xs leading-relaxed text-slate-600">
                  <li>
                    F.U.B.A.R. has no backend server or database of its own—your Google Drive{' '}
                    <em>is</em> your storage.
                  </li>
                  <li>
                    It uses restricted{' '}
                    <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-slate-900">
                      drive.file
                    </code>{' '}
                    access, meaning F.U.B.A.R. can <strong>only</strong> create its own{' '}
                    <span className="font-mono font-medium text-slate-800">FUBAR-Jobs</span> root
                    folder (<span className="font-medium text-slate-800">Current CV</span>,{' '}
                    <span className="font-medium text-slate-800">Writing Examples</span>,{' '}
                    <span className="font-medium text-slate-800">Career Notes</span>, and job
                    application folders) and read or edit files created or uploaded directly through
                    the app. It cannot browse or access your unrelated personal Drive files.
                  </li>
                </ul>
              </div>

              {/* Gemini API Privacy Card */}
              <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-accent-700 shrink-0" aria-hidden="true" />
                  <h4 className="text-xs font-bold text-slate-950">
                    Why It Needs Your Own Gemini API Key
                  </h4>
                </div>
                <ul className="list-disc space-y-2 pl-4 text-xs leading-relaxed text-slate-600">
                  <li>
                    Because F.U.B.A.R. runs entirely in your browser as a static web app, there is
                    no middleman server reading your CV or paying for shared AI traffic.
                  </li>
                  <li>
                    Connecting your own free API key from{' '}
                    <a
                      href="https://aistudio.google.com/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-accent-700 underline underline-offset-2 hover:text-accent-900"
                    >
                      Google AI Studio ↗
                    </a>{' '}
                    sends your CV and job description directly from your browser to Google&apos;s
                    Gemini API—giving you full privacy, your own rate limits, zero cost on the free
                    tier, and access to higher-tier models if you have a paid key.
                  </li>
                </ul>
              </div>
            </div>
          </section>
        </div>

        {/* Sticky Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/80 px-6 py-4 shrink-0">
          <p className="text-xs text-slate-500">
            100% client-side · Your CV, Career Notes, and API key never pass through a third-party
            server.
          </p>
          <button
            type="button"
            data-testid="what-is-fubar-close-btn"
            onClick={onClose}
            className="rounded-md bg-accent-700 px-5 py-2 text-xs font-semibold text-white hover:bg-accent-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-700 whitespace-nowrap shrink-0"
          >
            Okay, got it
          </button>
        </div>
      </div>
    </div>
  );
}
