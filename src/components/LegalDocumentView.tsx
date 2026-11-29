import { ArrowLeft, FileText, ShieldCheck } from 'lucide-react';
import type { LegalPage } from '../utils/legalRoutes';
import { BrandLogo } from './BrandLogo';

interface LegalDocumentViewProps {
  page: Exclude<LegalPage, null>;
  onNavigate: (target: LegalPage) => void;
}

export function LegalDocumentView({ page, onNavigate }: LegalDocumentViewProps) {
  const isPrivacy = page === 'privacy';

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    target: LegalPage
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onNavigate(target);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Minimal Header with Back Navigation */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex min-h-16 max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, null)}
            aria-label="F.U.B.A.R. — Back to home"
            className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-700"
          >
            <BrandLogo variant="compact" />
          </a>

          <div className="flex items-center gap-2 sm:gap-3">
            <a
              href={isPrivacy ? '/TOS' : '/Privacy'}
              onClick={(e) => handleLinkClick(e, isPrivacy ? 'tos' : 'privacy')}
              className="rounded-md px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-950 whitespace-nowrap"
            >
              {isPrivacy ? 'Terms of Service' : 'Privacy Policy'}
            </a>
            <button
              type="button"
              data-testid="legal-back-top"
              onClick={() => onNavigate(null)}
              className="inline-flex items-center gap-1.5 rounded-md bg-accent-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-accent-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-700 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to F.U.B.A.R.</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Legal Document Body */}
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <article
          data-testid={isPrivacy ? 'privacy-policy-page' : 'tos-page'}
          className="rounded-lg border border-slate-200 bg-white p-6 sm:p-10 shadow-xs"
        >
          {/* Document Header */}
          <div className="border-b border-slate-200 pb-6">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent-700">
              {isPrivacy ? (
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{isPrivacy ? 'Privacy & Data Handling' : 'Legal Terms'}</span>
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              {isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
            </h1>
            <p className="mt-1.5 text-sm font-medium text-slate-700">
              F.U.B.A.R. — Formatted Uniquely to Beat Automated Recruiters
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-500">
              <span>
                <strong className="font-semibold text-slate-700">Effective Date:</strong> 29
                November 2026
              </span>
              <span>
                <strong className="font-semibold text-slate-700">Website:</strong>{' '}
                <a
                  href="https://fubar.made-a-thing.co.uk"
                  className="font-mono text-accent-700 underline underline-offset-2 hover:text-accent-900"
                >
                  https://fubar.made-a-thing.co.uk
                </a>
              </span>
              <span>
                <strong className="font-semibold text-slate-700">Contact:</strong>{' '}
                <a
                  href="mailto:richard.lowery69@gmail.com"
                  className="text-accent-700 underline underline-offset-2 hover:text-accent-900"
                >
                  richard.lowery69@gmail.com
                </a>
              </span>
            </div>
          </div>

          {/* Document Sections */}
          {isPrivacy ? <PrivacyPolicyContent /> : <TermsOfServiceContent />}

          {/* Bottom Navigation Bar */}
          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6">
            <button
              type="button"
              data-testid="legal-back-bottom"
              onClick={() => onNavigate(null)}
              className="inline-flex items-center gap-2 rounded-md bg-accent-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-accent-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-700 whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to F.U.B.A.R.</span>
            </button>

            <a
              href={isPrivacy ? '/TOS' : '/Privacy'}
              onClick={(e) => handleLinkClick(e, isPrivacy ? 'tos' : 'privacy')}
              className="text-xs font-semibold text-accent-700 underline underline-offset-2 hover:text-accent-900"
            >
              {isPrivacy ? 'Read Terms of Service →' : 'Read Privacy Policy →'}
            </a>
          </div>
        </article>
      </main>

      {/* Subtle Footer */}
      <footer className="mt-auto border-t border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-4xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <span>F.U.B.A.R. — Formatted Uniquely to Beat Automated Recruiters</span>
          <div className="flex items-center gap-4">
            <a
              href="/Privacy"
              onClick={(e) => handleLinkClick(e, 'privacy')}
              className={
                isPrivacy
                  ? 'font-semibold text-slate-900'
                  : 'hover:text-slate-900 underline underline-offset-2'
              }
            >
              Privacy Policy
            </a>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <a
              href="/TOS"
              onClick={(e) => handleLinkClick(e, 'tos')}
              className={
                !isPrivacy
                  ? 'font-semibold text-slate-900'
                  : 'hover:text-slate-900 underline underline-offset-2'
              }
            >
              Terms of Service
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function PrivacyPolicyContent() {
  return (
    <div className="mt-6 space-y-6 text-sm leading-relaxed text-slate-700">
      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-950">
          1. Overview &amp; 100% Client-Side Architecture
        </h2>
        <p>
          <strong>F.U.B.A.R. — Formatted Uniquely to Beat Automated Recruiters</strong> (hosted at{' '}
          <span className="font-mono text-xs text-slate-900">https://fubar.made-a-thing.co.uk</span>
          ) is built as a 100% client-side static web application. F.U.B.A.R. operates with{' '}
          <strong>no backend server, no central database, and no user account storage</strong>. We
          do not collect, store, inspect, sell, or transmit your CVs, cover letters, career notes,
          or personal details to any server controlled by us.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-950">
          2. Google Drive Access &amp; Restricted <code className="font-mono text-xs">drive.file</code> Scope
        </h2>
        <p>
          To store your master CV(s), writing samples, verified career notes, and tailored Google
          Docs directly inside your own Google Drive, F.U.B.A.R. authenticates directly from your
          browser via Google Identity Services using only the restricted{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-900">
            https://www.googleapis.com/auth/drive.file
          </code>{' '}
          OAuth scope.
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-slate-700">
          <li>
            <strong>App-created files only:</strong> The{' '}
            <code className="font-mono text-xs text-slate-900">drive.file</code> permission allows
            F.U.B.A.R. only to create its own workspace folders (such as{' '}
            <span className="font-medium text-slate-900">Current CV</span>,{' '}
            <span className="font-medium text-slate-900">Writing Examples</span>,{' '}
            <span className="font-medium text-slate-900">Career Notes</span>, and per-application
            subfolders) and to read or edit files created or uploaded directly through the app.
          </li>
          <li>
            <strong>No access to unrelated files:</strong> F.U.B.A.R. cannot browse, list, or read
            unrelated personal documents in your Google Drive.
          </li>
          <li>
            <strong>Minimal profile display:</strong> Your Google account email address is read
            from Google Drive&apos;s{' '}
            <code className="font-mono text-xs text-slate-900">about</code> endpoint purely to
            display your active connection status inside your browser session.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-950">
          3. Google Gemini API &amp; Direct Browser Requests
        </h2>
        <p>
          F.U.B.A.R. requires you to supply your own Google Gemini API key from{' '}
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-accent-700 underline underline-offset-2 hover:text-accent-900"
          >
            Google AI Studio
          </a>
          . When you run a Fact &amp; Gap Audit or generate tailored application documents, your
          browser sends the prompt (containing your selected CV text, writing examples, career
          notes, and target job description) directly to Google&apos;s Gemini API endpoints using
          your API key.
        </p>
        <p>
          No F.U.B.A.R. middleman server ever intercepts, logs, or stores your prompts or API key.
          Data sent to Google&apos;s Gemini API is processed directly by Google in accordance with
          the{' '}
          <a
            href="https://ai.google.dev/gemini-api/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-accent-700 underline underline-offset-2 hover:text-accent-900"
          >
            Google Gemini API Additional Terms of Service
          </a>{' '}
          and Google&apos;s Privacy Policy.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-950">
          4. Local Browser Storage (<code className="font-mono text-xs">localStorage</code> &amp;{' '}
          <code className="font-mono text-xs">sessionStorage</code>)
        </h2>
        <p>
          To keep your workspace convenient across visits without any remote database, F.U.B.A.R.
          stores settings exclusively in your local browser storage:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>
              <code className="font-mono text-xs text-slate-900">localStorage</code>:
            </strong>{' '}
            Your Gemini API key, chosen Gemini model, linked Google Drive folder IDs, active
            CV/writing file selections, spelling locale (e.g., UK/US English), optional custom
            OAuth Client ID override, loading banter preference, and recent application export
            links.
          </li>
          <li>
            <strong>
              <code className="font-mono text-xs text-slate-900">sessionStorage</code>:
            </strong>{' '}
            Your temporary short-lived Google OAuth access token for the current browser session.
          </li>
        </ul>
        <p>
          None of this browser storage is ever transmitted to F.U.B.A.R. You can clear it at any
          time by signing out or clearing site data in your browser settings.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-950">
          5. Google API Services User Data Policy Compliance
        </h2>
        <p>
          F.U.B.A.R.&apos;s use and transfer to any other app of information received from Google
          APIs will adhere to the{' '}
          <a
            href="https://developers.google.com/terms/api-services-user-data-policy"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-accent-700 underline underline-offset-2 hover:text-accent-900"
          >
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements. Specifically:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Google Drive data is accessed solely to provide the user-facing CV and cover letter
            tailoring functionality requested by the user.
          </li>
          <li>
            Google user data is never transferred to third parties for advertising, data brokering,
            creditworthiness, or unrelated AI model training by F.U.B.A.R.
          </li>
          <li>
            Because F.U.B.A.R. has no backend infrastructure, human operators of F.U.B.A.R. have no
            access to your Google Drive documents.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-950">
          6. Your Rights, Retention &amp; Revoking Access
        </h2>
        <p>
          You remain in complete control of your data at all times. You may delete any files or
          folders created by F.U.B.A.R. directly inside Google Drive, revoke F.U.B.A.R.&apos;s
          access at any time via your{' '}
          <a
            href="https://myaccount.google.com/permissions"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-accent-700 underline underline-offset-2 hover:text-accent-900"
          >
            Google Account Permissions
          </a>{' '}
          page, and revoke or delete your Gemini API key in Google AI Studio.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-950">7. Contact</h2>
        <p>
          If you have any questions about this Privacy Policy or how F.U.B.A.R. handles data,
          please contact{' '}
          <a
            href="mailto:richard.lowery69@gmail.com"
            className="font-semibold text-accent-700 underline underline-offset-2 hover:text-accent-900"
          >
            richard.lowery69@gmail.com
          </a>
          .
        </p>
      </section>
    </div>
  );
}

function TermsOfServiceContent() {
  return (
    <div className="mt-6 space-y-6 text-sm leading-relaxed text-slate-700">
      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-950">1. Acceptance of Terms</h2>
        <p>
          By accessing or using{' '}
          <strong>F.U.B.A.R. — Formatted Uniquely to Beat Automated Recruiters</strong> at{' '}
          <span className="font-mono text-xs text-slate-900">https://fubar.made-a-thing.co.uk</span>
          , you agree to be bound by these Terms of Service. If you do not agree with these terms,
          please do not use the application.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-950">
          2. User-Supplied Google Accounts &amp; Gemini API Keys
        </h2>
        <p>
          F.U.B.A.R. is a 100% client-side application that connects directly from your browser to
          third-party Google services using credentials you provide:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            You are responsible for maintaining the security of your own Google account, browser
            environment, and Google AI Studio Gemini API key.
          </li>
          <li>
            Your use of Google Drive and the Google Gemini API is subject to Google&apos;s own
            Terms of Service, rate limits, and usage policies.
          </li>
          <li>
            While F.U.B.A.R. is compatible with Google&apos;s free Gemini API tier, you are solely
            responsible for any API charges or billing incurred if you connect a paid or
            billing-enabled Gemini API key.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-950">
          3. User Responsibility to Review AI-Generated Content
        </h2>
        <p>
          Although F.U.B.A.R. is specifically designed with honesty-first prompts and a Fact &amp;
          Gap Audit gate to discourage fabrication, large language models can still make mistakes,
          misinterpret dates, omit nuances, or produce imperfect phrasing.
        </p>
        <p>
          <strong>
            You are solely responsible for carefully reviewing, fact-checking, and editing every
            tailored CV, cover letter, and career note before submitting it to any employer,
            recruiter, or job board.
          </strong>{' '}
          F.U.B.A.R. does not guarantee interview invitations, ATS pass rates, or job offers.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-950">
          4. Ownership of Your Google Drive Documents
        </h2>
        <p>
          You retain full ownership and all intellectual property rights in every document you
          upload, edit, or export through F.U.B.A.R., including your master CVs, writing samples,
          Verified Career Notes, and generated Google Docs stored in your Google Drive. F.U.B.A.R.
          claims no ownership, licence, or rights over your personal documents or generated outputs.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-950">5. Acceptable Use</h2>
        <p>When using F.U.B.A.R., you agree that you will not:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Use the application for any unlawful, fraudulent, deceptive, or harmful purpose,
            including knowingly falsifying qualifications or employment history.
          </li>
          <li>
            Attempt to bypass rate limits, scrape websites in violation of applicable law or site
            terms, or disrupt third-party Google APIs.
          </li>
          <li>
            Interfere with, reverse-engineer for malicious purposes, or compromise the hosting
            infrastructure of{' '}
            <span className="font-mono text-xs text-slate-900">fubar.made-a-thing.co.uk</span>.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-950">
          6. Disclaimer of Warranties (&ldquo;AS IS&rdquo;) &amp; Limitation of Liability
        </h2>
        <p>
          F.U.B.A.R. is provided strictly on an <strong>&ldquo;AS IS&rdquo;</strong> and{' '}
          <strong>&ldquo;AS AVAILABLE&rdquo;</strong> basis without warranties of any kind, whether
          express, implied, or statutory, including implied warranties of merchantability, fitness
          for a particular purpose, accuracy, or non-infringement.
        </p>
        <p>
          We do not warrant that F.U.B.A.R. will be uninterrupted, error-free, or compatible with
          future changes to Google Drive or Google Gemini APIs. To the maximum extent permitted by
          applicable law, the creator and operator of F.U.B.A.R. shall not be liable for any
          indirect, incidental, consequential, or special damages, loss of employment opportunity,
          data loss, or API charges arising from your use of the application.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-950">
          7. Changes to Terms &amp; Governing Law
        </h2>
        <p>
          We may update these Terms of Service from time to time by posting a revised version at{' '}
          <span className="font-mono text-xs text-slate-900">/TOS</span> with an updated effective
          date. Continued use of F.U.B.A.R. after changes take effect constitutes acceptance of the
          updated terms.
        </p>
        <p>
          These Terms of Service and any dispute or claim arising out of or in connection with them
          shall be governed by and construed in accordance with the{' '}
          <strong>laws of England and Wales</strong>, and the courts of England and Wales shall have
          exclusive jurisdiction. For questions, contact{' '}
          <a
            href="mailto:richard.lowery69@gmail.com"
            className="font-semibold text-accent-700 underline underline-offset-2 hover:text-accent-900"
          >
            richard.lowery69@gmail.com
          </a>
          .
        </p>
      </section>
    </div>
  );
}
