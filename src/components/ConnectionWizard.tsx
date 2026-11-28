import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { CheckState, ConnectionStatus } from '../types';
import {
  buildModelDropdownOptions,
  DEFAULT_GEMINI_MODEL,
  normalizeModelId,
} from '../utils/geminiModels';
import { BrandLogo } from './BrandLogo';

interface ConnectionWizardProps {
  connectionStatus: ConnectionStatus;
  initialClientId: string;
  initialGeminiKey: string;
  selectedGeminiModel: string;
  isCheckingStartup: boolean;
  isSigningInGoogle: boolean;
  isTestingGemini: boolean;
  errorBanner: string | null;
  onSaveClientId: (clientId: string) => void;
  onSignInGoogle: (clientId: string) => Promise<void>;
  onSaveAndVerifyGemini: (apiKey: string) => Promise<void>;
  onSelectGeminiModel: (modelId: string) => void;
  onRecheckAll: () => Promise<void>;
  onContinueToFolders: () => void;
  onStartSandboxPreview: () => void;
}

function StatusRow({
  label,
  state,
  detail,
}: {
  label: string;
  state: CheckState;
  detail: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="flex items-start gap-3">
        {state === 'checking' && (
          <Loader2
            className="mt-0.5 h-4 w-4 animate-spin text-accent-700 shrink-0"
            aria-hidden="true"
          />
        )}
        {state === 'passed' && (
          <CheckCircle2
            className="mt-0.5 h-4 w-4 text-emerald-700 shrink-0"
            aria-hidden="true"
          />
        )}
        {(state === 'action_required' || state === 'error') && (
          <AlertCircle
            className={`mt-0.5 h-4 w-4 shrink-0 ${
              state === 'error' ? 'text-red-700' : 'text-amber-700'
            }`}
            aria-hidden="true"
          />
        )}
        <div>
          <p className="text-sm font-semibold text-slate-900">{label}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{detail}</p>
        </div>
      </div>
      <span
        className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
          state === 'passed'
            ? 'text-emerald-700'
            : state === 'checking'
              ? 'text-slate-500'
              : state === 'error'
                ? 'text-red-700'
                : 'text-amber-700'
        }`}
      >
        {state === 'passed'
          ? 'Passed'
          : state === 'checking'
            ? 'Checking'
            : state === 'error'
              ? 'Error'
              : 'Action needed'}
      </span>
    </div>
  );
}

export function ConnectionWizard({
  connectionStatus,
  initialClientId,
  initialGeminiKey,
  selectedGeminiModel,
  isCheckingStartup,
  isSigningInGoogle,
  isTestingGemini,
  errorBanner,
  onSaveClientId,
  onSignInGoogle,
  onSaveAndVerifyGemini,
  onSelectGeminiModel,
  onRecheckAll,
  onContinueToFolders,
  onStartSandboxPreview,
}: ConnectionWizardProps) {
  const [clientIdInput, setClientIdInput] = useState(initialClientId);
  const [geminiKeyInput, setGeminiKeyInput] = useState(initialGeminiKey);
  const [showGcpGuide, setShowGcpGuide] = useState(false);
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [clientIdError, setClientIdError] = useState<string | null>(null);
  const [geminiInputError, setGeminiInputError] = useState<string | null>(null);
  const [isCustomModelMode, setIsCustomModelMode] = useState(false);
  const [customModelDraft, setCustomModelDraft] = useState('');

  const activeModel = normalizeModelId(selectedGeminiModel) || DEFAULT_GEMINI_MODEL;
  const modelOptions = buildModelDropdownOptions(
    connectionStatus.availableGeminiModels,
    activeModel
  );

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://your-site.github.io';

  const driveReady =
    connectionStatus.driveAuthState === 'passed' && connectionStatus.hasRequiredScopes;
  const geminiReady = connectionStatus.geminiState === 'passed';
  const bothReady = driveReady && geminiReady;

  const handleGoogleConnect = async () => {
    const trimmed = clientIdInput.trim();
    if (!trimmed) {
      setClientIdError('Paste your Google OAuth 2.0 Web Client ID before signing in.');
      return;
    }
    setClientIdError(null);
    onSaveClientId(trimmed);
    await onSignInGoogle(trimmed);
  };

  const handleGeminiVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = geminiKeyInput.trim();
    if (!trimmed) {
      setGeminiInputError('Paste your free Google Gemini API key from Google AI Studio.');
      return;
    }
    setGeminiInputError(null);
    await onSaveAndVerifyGemini(trimmed);
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <BrandLogo variant="hero" />
        <p className="mt-5 text-xs font-semibold text-accent-700">
          Client-side workspace · Zero backend server · Free-tier compatible
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
          Connect Google Drive and Gemini to start tailoring honestly
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          F.U.B.A.R. runs directly in your browser. Your master CVs, writing samples, and verified
          career notes stay in your own Google Drive, and every tailored CV and cover letter is
          fact-checked before export to editable Google Docs.
        </p>
      </div>

      {errorBanner && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          <p>{errorBanner}</p>
        </div>
      )}

      {/* Startup Automatic Status Checklist */}
      <section
        aria-labelledby="startup-checklist-heading"
        className="mt-8 rounded-lg border border-slate-200 bg-white p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 id="startup-checklist-heading" className="text-base font-semibold text-slate-950">
              Automatic Access Check
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Verified automatically on startup via Google Drive and Gemini{' '}
              <span className="font-mono">/v1beta/models</span> (no live inference call required).
            </p>
          </div>
          <button
            type="button"
            onClick={onRecheckAll}
            disabled={isCheckingStartup}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isCheckingStartup ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isCheckingStartup ? 'Checking...' : 'Re-run status check'}</span>
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          <StatusRow
            label="1. Google OAuth Client ID"
            state={connectionStatus.oauthClientIdState}
            detail={connectionStatus.oauthClientIdDetail}
          />
          <StatusRow
            label="2. Google Drive Sign-In & Required Scopes (drive.file + drive.readonly)"
            state={connectionStatus.driveAuthState}
            detail={connectionStatus.driveAuthDetail}
          />
          <div>
            <StatusRow
              label={`3. Google Gemini API Key (${activeModel})`}
              state={connectionStatus.geminiState}
              detail={connectionStatus.geminiDetail}
            />
            <div className="mb-3 ml-7 rounded-md border border-slate-200 bg-slate-50/80 p-3.5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <label
                  htmlFor="setup-gemini-model-select"
                  className="text-xs font-semibold text-slate-800 whitespace-nowrap"
                >
                  Selected Gemini Model
                </label>
                <div className="flex flex-wrap items-center gap-2 sm:max-w-md sm:flex-1 sm:justify-end">
                  <select
                    id="setup-gemini-model-select"
                    value={isCustomModelMode ? '__custom__' : activeModel}
                    onChange={(e) => {
                      if (e.target.value === '__custom__') {
                        setIsCustomModelMode(true);
                        setCustomModelDraft(activeModel);
                        return;
                      }
                      setIsCustomModelMode(false);
                      onSelectGeminiModel(e.target.value);
                    }}
                    className="w-full sm:w-auto sm:min-w-[260px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-accent-700 focus:outline-none"
                  >
                    {modelOptions.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.id === m.displayName ? m.id : `${m.id} — ${m.displayName}`}
                      </option>
                    ))}
                    <option value="__custom__">Custom model ID...</option>
                  </select>
                </div>
              </div>

              {isCustomModelMode && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <input
                    id="setup-custom-gemini-model"
                    type="text"
                    value={customModelDraft}
                    onChange={(e) => setCustomModelDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const cleaned = normalizeModelId(customModelDraft);
                        if (cleaned) {
                          onSelectGeminiModel(cleaned);
                          setIsCustomModelMode(false);
                        }
                      }
                    }}
                    placeholder="e.g. gemini-3.5-flash-lite or gemini-4-hydrogen"
                    aria-label="Custom Gemini model ID"
                    className="min-w-[200px] flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-accent-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const cleaned = normalizeModelId(customModelDraft);
                      if (cleaned) {
                        onSelectGeminiModel(cleaned);
                        setIsCustomModelMode(false);
                      }
                    }}
                    className="rounded-md bg-accent-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-800 whitespace-nowrap"
                  >
                    Use Model
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsCustomModelMode(false)}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              )}

              <p className="mt-2 text-[11px] leading-relaxed text-slate-600">
                Free-tier API keys should use{' '}
                <code className="font-mono text-slate-800">gemini-3.5-flash-lite</code> or{' '}
                <code className="font-mono text-slate-800">gemini-3.1-flash-lite</code>. Paid /
                billing-enabled API keys can select{' '}
                <code className="font-mono text-slate-800">gemini-3.8-flash</code>,{' '}
                <code className="font-mono text-slate-800">gemini-4-hydrogen</code>, or{' '}
                <code className="font-mono text-slate-800">Pro</code> models.
              </p>
            </div>
          </div>
          <StatusRow
            label="4. Google Drive Workspace Folders"
            state={connectionStatus.foldersState}
            detail={connectionStatus.foldersDetail}
          />
        </div>

        {bothReady && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5">
            <p className="text-sm font-medium text-emerald-800">
              Both Google Drive and Gemini API are connected and verified.
            </p>
            <button
              type="button"
              onClick={onContinueToFolders}
              className="rounded-md bg-accent-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-800 whitespace-nowrap shrink-0"
            >
              Continue to Workspace
            </button>
          </div>
        )}
      </section>

      {/* Two-Column Setup Grid */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2 items-stretch">
        {/* Step 1: Google Account & Drive Access */}
        <section
          aria-labelledby="google-drive-setup-heading"
          className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-6"
        >
          <div>
            <div className="flex items-center justify-between gap-3">
              <h2 id="google-drive-setup-heading" className="text-base font-semibold text-slate-950">
                Google Account &amp; Drive Access
              </h2>
              <span
                className={`text-xs font-semibold ${
                  driveReady ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {driveReady ? 'Connected' : 'Setup required'}
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Uses Google Identity Services directly in your browser with{' '}
              <span className="font-mono text-xs text-slate-800">drive.file</span> and{' '}
              <span className="font-mono text-xs text-slate-800">drive.readonly</span> scopes. Works
              with any free personal Gmail or Google account.
            </p>

            <div className="mt-5">
              <label
                htmlFor="google-client-id-input"
                className="block text-xs font-semibold text-slate-800"
              >
                Google OAuth 2.0 Web Client ID
              </label>
              <input
                id="google-client-id-input"
                type="text"
                value={clientIdInput}
                onChange={(e) => {
                  setClientIdInput(e.target.value);
                  setClientIdError(null);
                }}
                placeholder="1234567890-xxxxxxxx.apps.googleusercontent.com"
                className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-accent-700 focus:outline-none focus:ring-2 focus:ring-accent-700/20"
              />
              {clientIdError && (
                <p className="mt-1.5 text-xs font-medium text-red-700">{clientIdError}</p>
              )}
              <p className="mt-1.5 text-xs text-slate-500">
                Saved locally in your browser (<span className="font-mono">localStorage</span>) if
                not supplied via <span className="font-mono">VITE_GOOGLE_CLIENT_ID</span>.
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleGoogleConnect}
                disabled={isSigningInGoogle}
                className="inline-flex items-center gap-3 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-xs hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-700 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
                <span>
                  {isSigningInGoogle
                    ? 'Authorising Google Drive...'
                    : driveReady
                      ? 'Reconnect Google Account'
                      : 'Sign in with Google'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const trimmed = clientIdInput.trim();
                  if (!trimmed) {
                    setClientIdError('Enter a Client ID to save.');
                    return;
                  }
                  setClientIdError(null);
                  onSaveClientId(trimmed);
                }}
                className="rounded-md px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                Save Client ID
              </button>
            </div>
          </div>

          {/* Collapsible Google Cloud Console Setup Guide */}
          <div className="mt-6 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setShowGcpGuide((prev) => !prev)}
              aria-expanded={showGcpGuide}
              className="flex w-full items-center justify-between text-left text-xs font-semibold text-accent-700 hover:text-accent-900"
            >
              <span>How to create a free Google OAuth 2.0 Web Client ID</span>
              {showGcpGuide ? (
                <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
            </button>

            {showGcpGuide && (
              <ol className="mt-3 list-decimal space-y-2 pl-4 text-xs leading-relaxed text-slate-600">
                <li>
                  Open{' '}
                  <a
                    href="https://console.cloud.google.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-accent-700 underline underline-offset-2"
                  >
                    Google Cloud Console
                  </a>{' '}
                  and create a free project (no billing card required).
                </li>
                <li>
                  Go to <strong>APIs &amp; Services → Library</strong>, search for{' '}
                  <strong>Google Drive API</strong>, and click <strong>Enable</strong>.
                </li>
                <li>
                  Open <strong>Google Auth Platform → Audience</strong> (or OAuth consent screen),
                  choose <strong>External</strong>, add your Gmail address as a{' '}
                  <strong>Test User</strong>, and save.
                </li>
                <li>
                  Go to <strong>Clients → Create Client → Web application</strong>. Under{' '}
                  <strong>Authorised JavaScript origins</strong>, add:{' '}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-900">
                    {origin}
                  </code>
                </li>
                <li>
                  Copy the generated Client ID ending in{' '}
                  <code className="font-mono text-[11px]">.apps.googleusercontent.com</code> and
                  paste it above.
                </li>
              </ol>
            )}
          </div>
        </section>

        {/* Step 2: Free-Tier Google Gemini API */}
        <section
          aria-labelledby="gemini-setup-heading"
          className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-6"
        >
          <div>
            <div className="flex items-center justify-between gap-3">
              <h2 id="gemini-setup-heading" className="text-base font-semibold text-slate-950">
                Google Gemini API (Free Tier Compatible)
              </h2>
              <span
                className={`text-xs font-semibold ${
                  geminiReady ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {geminiReady ? 'Verified' : 'Key needed'}
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Defaults to{' '}
              <span className="font-mono text-xs text-slate-800">gemini-3.5-flash-lite</span> via
              the official <span className="font-mono text-xs text-slate-800">@google/genai</span>{' '}
              SDK with automatic retry and fallback. Works on both free-tier and paid Google AI
              Studio keys.
            </p>

            <form onSubmit={handleGeminiVerify} className="mt-5">
              <label
                htmlFor="gemini-api-key-input"
                className="block text-xs font-semibold text-slate-800"
              >
                Gemini API Key
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="gemini-api-key-input"
                  type={showGeminiKey ? 'text' : 'password'}
                  value={geminiKeyInput}
                  onChange={(e) => {
                    setGeminiKeyInput(e.target.value);
                    setGeminiInputError(null);
                  }}
                  placeholder="AIzaSy..."
                  autoComplete="off"
                  className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-accent-700 focus:outline-none focus:ring-2 focus:ring-accent-700/20"
                />
                <button
                  type="button"
                  onClick={() => setShowGeminiKey((v) => !v)}
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  {showGeminiKey ? 'Hide' : 'Show'}
                </button>
              </div>
              {geminiInputError && (
                <p className="mt-1.5 text-xs font-medium text-red-700">{geminiInputError}</p>
              )}
              <p className="mt-1.5 text-xs text-slate-500">
                Stored only in your browser (<span className="font-mono">localStorage</span>) and
                sent exclusively to Google&apos;s Gemini API.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={isTestingGemini}
                  className="inline-flex items-center gap-2 rounded-md bg-accent-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {isTestingGemini ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{isTestingGemini ? 'Verifying key...' : 'Save & Verify Key'}</span>
                </button>

                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-700 hover:text-accent-900 underline underline-offset-2 whitespace-nowrap shrink-0"
                >
                  <span>Get a free key at aistudio.google.com</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </form>
          </div>

          <div className="mt-6 border-t border-slate-200 pt-4 text-xs leading-relaxed text-slate-600">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-700" aria-hidden="true" />
              <p>
                <strong>Honesty-first architecture:</strong> Every CV claim is traced strictly to
                your uploaded master CV(s) and Verified Career Notes. Nothing is fabricated or
                inflated.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Explicit Local Preview Entry for Evaluating Workflow Before OAuth */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-100/70 px-6 py-4">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            Want to inspect the 3-step workflow before creating OAuth credentials?
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            Opens an isolated local preview with sample UK IT Manager files so you can test the
            Fact &amp; Gap Audit gate, Career Notes persistence, and Google Docs preview.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartSandboxPreview}
          className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          Preview with Sample Data
        </button>
      </div>
    </main>
  );
}
