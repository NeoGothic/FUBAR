import { useEffect } from 'react';
import { BookOpen, X } from 'lucide-react';

const AI_STUDIO_API_KEY_URL = 'https://aistudio.google.com/apikey';

interface GeminiApiKeyGuideCalloutProps {
  onOpenGuide: () => void;
}

export function GeminiApiKeyGuideCallout({
  onOpenGuide,
}: GeminiApiKeyGuideCalloutProps) {
  return (
    <div className="mt-4 rounded-lg border border-accent-200 bg-accent-50/60 p-3.5">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <BookOpen
            className="mt-0.5 h-4 w-4 shrink-0 text-accent-700"
            aria-hidden="true"
          />
          <p className="text-xs font-medium leading-relaxed text-slate-800">
            Never done this before? Follow our{' '}
            <strong className="font-semibold text-slate-950">
              5-Step Picture Guide
            </strong>{' '}
            (Takes 30 seconds &amp; is 100% Free)
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenGuide}
          data-testid="open-gemini-picture-guide"
          className="inline-flex items-center justify-center gap-1.5 rounded-md border border-accent-700 bg-white px-3 py-1.5 text-xs font-semibold text-accent-800 hover:bg-accent-700 hover:text-white transition-colors whitespace-nowrap shrink-0"
        >
          <span>Open Picture Guide</span>
        </button>
      </div>
    </div>
  );
}

function Step1MockupSvg() {
  return (
    <svg
      viewBox="0 0 420 220"
      className="h-auto w-full rounded-md border border-slate-200 bg-white"
      role="img"
      aria-label="Illustration of Google AI Studio sign-in screen with Sign in with Google button highlighted"
    >
      {/* Browser chrome */}
      <rect width="420" height="220" fill="#F8FAFC" />
      <rect width="420" height="30" fill="#E2E8F0" />
      <circle cx="16" cy="15" r="4.5" fill="#94A3B8" />
      <circle cx="30" cy="15" r="4.5" fill="#94A3B8" />
      <circle cx="44" cy="15" r="4.5" fill="#94A3B8" />
      <rect x="64" y="7" width="260" height="16" rx="4" fill="#FFFFFF" />
      <text x="74" y="18.5" fill="#475569" fontSize="9.5" fontFamily="monospace">
        aistudio.google.com/apikey
      </text>

      {/* AI Studio top header */}
      <rect x="0" y="30" width="420" height="34" fill="#FFFFFF" />
      <line x1="0" y1="64" x2="420" y2="64" stroke="#E2E8F0" strokeWidth="1" />
      <rect x="16" y="40" width="14" height="14" rx="3" fill="#1D4ED8" />
      <text x="37" y="51" fill="#0F172A" fontSize="11.5" fontWeight="700" fontFamily="system-ui, sans-serif">
        Google AI Studio
      </text>

      {/* Sign in card */}
      <rect x="92" y="82" width="236" height="114" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
      <text x="210" y="108" textAnchor="middle" fill="#0F172A" fontSize="13" fontWeight="700" fontFamily="system-ui, sans-serif">
        Sign in to Google AI Studio
      </text>
      <text x="210" y="124" textAnchor="middle" fill="#64748B" fontSize="9.5" fontFamily="system-ui, sans-serif">
        Use your normal Gmail or Google account (Free)
      </text>

      {/* Sign in with Google button */}
      <rect x="128" y="142" width="164" height="32" rx="6" fill="#2563EB" />
      <circle cx="147" cy="158" r="8" fill="#FFFFFF" />
      <text x="147" y="161.5" textAnchor="middle" fill="#2563EB" fontSize="10" fontWeight="700" fontFamily="system-ui, sans-serif">
        G
      </text>
      <text x="220" y="161.5" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="600" fontFamily="system-ui, sans-serif">
        Sign in with Google
      </text>

      {/* Highlight ring + directional arrow + badge 1 */}
      <rect x="121" y="135" width="178" height="46" rx="10" fill="none" stroke="#DC2626" strokeWidth="2.5" strokeDasharray="5 3" />
      <path d="M74 158 L113 158" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M107 152 L115 158 L107 164" fill="none" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="58" cy="158" r="13" fill="#DC2626" />
      <text x="58" y="162.5" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="700" fontFamily="system-ui, sans-serif">
        1
      </text>
      {/* Pointer cursor */}
      <path d="M276 168 L276 189 L282 183 L287 192 L291 190 L286 181 L293 181 Z" fill="#0F172A" stroke="#FFFFFF" strokeWidth="1.2" />
    </svg>
  );
}

function Step2MockupSvg() {
  return (
    <svg
      viewBox="0 0 420 220"
      className="h-auto w-full rounded-md border border-slate-200 bg-white"
      role="img"
      aria-label="Illustration of first-time terms consent dialog with checkbox ticked and Continue button highlighted"
    >
      {/* Dimmed backdrop */}
      <rect width="420" height="220" fill="#E2E8F0" />
      <rect width="420" height="30" fill="#CBD5E1" />
      <rect x="18" y="44" width="384" height="162" rx="6" fill="#F1F5F9" />

      {/* Consent modal */}
      <rect x="74" y="42" width="272" height="148" rx="10" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.2" />
      <text x="96" y="70" fill="#0F172A" fontSize="13" fontWeight="700" fontFamily="system-ui, sans-serif">
        Welcome to Google AI Studio
      </text>
      <text x="96" y="88" fill="#64748B" fontSize="9.5" fontFamily="system-ui, sans-serif">
        Review and accept the Terms of Service to get started.
      </text>

      {/* Checkbox row */}
      <rect x="96" y="104" width="16" height="16" rx="3" fill="#16A34A" />
      <path d="M100 112 L103 115.5 L108.5 108.5" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <text x="120" y="115.5" fill="#1E293B" fontSize="10" fontWeight="600" fontFamily="system-ui, sans-serif">
        I agree to the Google API Terms of Service
      </text>
      <rect x="91" y="99" width="26" height="26" rx="6" fill="none" stroke="#F59E0B" strokeWidth="2.2" />

      {/* Continue button */}
      <rect x="242" y="144" width="84" height="28" rx="6" fill="#2563EB" />
      <text x="284" y="162" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="600" fontFamily="system-ui, sans-serif">
        Continue
      </text>

      {/* Red highlight ring around Continue + arrow + badge 2 */}
      <rect x="235" y="138" width="98" height="40" rx="9" fill="none" stroke="#DC2626" strokeWidth="2.5" strokeDasharray="5 3" />
      <path d="M188 158 L227 158" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M221 152 L229 158 L221 164" fill="none" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="172" cy="158" r="13" fill="#DC2626" />
      <text x="172" y="162.5" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="700" fontFamily="system-ui, sans-serif">
        2
      </text>
      {/* Pointer cursor */}
      <path d="M312 165 L312 186 L318 180 L323 189 L327 187 L322 178 L329 178 Z" fill="#0F172A" stroke="#FFFFFF" strokeWidth="1.2" />
    </svg>
  );
}

function Step3MockupSvg() {
  return (
    <svg
      viewBox="0 0 420 220"
      className="h-auto w-full rounded-md border border-slate-200 bg-white"
      role="img"
      aria-label="Illustration of Google AI Studio API Keys page with the top-right Create API key button circled"
    >
      {/* Background & sidebar */}
      <rect width="420" height="220" fill="#FFFFFF" />
      <rect width="94" height="220" fill="#F8FAFC" />
      <line x1="94" y1="0" x2="94" y2="220" stroke="#E2E8F0" strokeWidth="1" />
      <text x="14" y="26" fill="#0F172A" fontSize="10.5" fontWeight="700" fontFamily="system-ui, sans-serif">
        AI Studio
      </text>
      <rect x="10" y="42" width="74" height="22" rx="4" fill="#EFF6FF" />
      <text x="18" y="56" fill="#1D4ED8" fontSize="9.5" fontWeight="700" fontFamily="system-ui, sans-serif">
        API keys
      </text>
      <rect x="14" y="74" width="58" height="8" rx="3" fill="#CBD5E1" />
      <rect x="14" y="92" width="48" height="8" rx="3" fill="#E2E8F0" />

      {/* Main header */}
      <text x="114" y="48" fill="#0F172A" fontSize="15" fontWeight="700" fontFamily="system-ui, sans-serif">
        API keys
      </text>
      <text x="114" y="64" fill="#64748B" fontSize="9.5" fontFamily="system-ui, sans-serif">
        Manage your Gemini API keys
      </text>

      {/* Top-right Create API key button */}
      <rect x="288" y="30" width="112" height="30" rx="6" fill="#2563EB" />
      <text x="344" y="49" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="600" fontFamily="system-ui, sans-serif">
        + Create API key
      </text>

      {/* Table placeholder */}
      <rect x="114" y="96" width="286" height="96" rx="6" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1" />
      <line x1="114" y1="122" x2="400" y2="122" stroke="#E2E8F0" strokeWidth="1" />
      <text x="128" y="113" fill="#64748B" fontSize="9" fontWeight="600" fontFamily="system-ui, sans-serif">
        API KEY
      </text>
      <text x="260" y="113" fill="#64748B" fontSize="9" fontWeight="600" fontFamily="system-ui, sans-serif">
        PROJECT
      </text>
      <text x="256" y="160" textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="system-ui, sans-serif">
        No API keys yet — click &quot;Create API key&quot; above
      </text>

      {/* Highlight ring + curved arrow + badge 3 */}
      <rect x="281" y="23" width="126" height="44" rx="10" fill="none" stroke="#DC2626" strokeWidth="2.5" strokeDasharray="5 3" />
      <path d="M236 82 Q256 54 275 48" fill="none" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M268 43 L277 48 L270 55" fill="none" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="222" cy="86" r="13" fill="#DC2626" />
      <text x="222" y="90.5" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="700" fontFamily="system-ui, sans-serif">
        3
      </text>
      {/* Pointer cursor */}
      <path d="M382 54 L382 75 L388 69 L393 78 L397 76 L392 67 L399 67 Z" fill="#0F172A" stroke="#FFFFFF" strokeWidth="1.2" />
    </svg>
  );
}

function Step4MockupSvg() {
  return (
    <svg
      viewBox="0 0 420 220"
      className="h-auto w-full rounded-md border border-slate-200 bg-white"
      role="img"
      aria-label="Illustration of Create API key modal highlighting the Create API key in new project button"
    >
      {/* Dimmed page background */}
      <rect width="420" height="220" fill="#CBD5E1" />
      <rect x="14" y="14" width="392" height="192" rx="6" fill="#E2E8F0" />

      {/* Popup modal */}
      <rect x="66" y="34" width="288" height="152" rx="10" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.2" />
      <text x="88" y="64" fill="#0F172A" fontSize="13.5" fontWeight="700" fontFamily="system-ui, sans-serif">
        Create API key
      </text>
      <text x="88" y="82" fill="#64748B" fontSize="9.5" fontFamily="system-ui, sans-serif">
        Choose a Google Cloud project or create a new one automatically.
      </text>

      {/* Secondary input placeholder */}
      <rect x="88" y="96" width="244" height="24" rx="5" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
      <text x="98" y="111.5" fill="#94A3B8" fontSize="9.5" fontFamily="system-ui, sans-serif">
        Search existing Google Cloud projects...
      </text>

      {/* Highlighted primary button */}
      <rect x="88" y="134" width="244" height="32" rx="6" fill="#2563EB" />
      <text x="210" y="154" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="600" fontFamily="system-ui, sans-serif">
        Create API key in new project
      </text>

      {/* Red highlight ring + arrow + badge 4 */}
      <rect x="81" y="128" width="258" height="44" rx="10" fill="none" stroke="#DC2626" strokeWidth="2.5" strokeDasharray="5 3" />
      <path d="M44 150 L74 150" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M68 144 L76 150 L68 156" fill="none" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="30" cy="150" r="13" fill="#DC2626" />
      <text x="30" y="154.5" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="700" fontFamily="system-ui, sans-serif">
        4
      </text>
      {/* Pointer cursor */}
      <path d="M306 158 L306 179 L312 173 L317 182 L321 180 L316 171 L323 171 Z" fill="#0F172A" stroke="#FFFFFF" strokeWidth="1.2" />
    </svg>
  );
}

function Step5MockupSvg() {
  return (
    <svg
      viewBox="0 0 420 220"
      className="h-auto w-full rounded-md border border-slate-200 bg-white"
      role="img"
      aria-label="Illustration of generated API key box starting with AIza with Copy button highlighted and Copied badge"
    >
      <rect width="420" height="220" fill="#F8FAFC" />

      {/* Generated key card */}
      <rect x="34" y="34" width="352" height="152" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
      <text x="56" y="64" fill="#0F172A" fontSize="13.5" fontWeight="700" fontFamily="system-ui, sans-serif">
        API key generated
      </text>
      <text x="56" y="81" fill="#64748B" fontSize="9.5" fontFamily="system-ui, sans-serif">
        Copy your key below and paste it into the Gemini API Key box in F.U.B.A.R.
      </text>

      {/* Monospace key box */}
      <rect x="56" y="102" width="232" height="36" rx="6" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1.2" />
      <text x="68" y="124" fill="#0F172A" fontSize="11.5" fontWeight="600" fontFamily="monospace">
        AIzaSyD9x••••••••••••••••••••
      </text>

      {/* Copy button */}
      <rect x="298" y="102" width="66" height="36" rx="6" fill="#0F766E" />
      {/* Copy icon */}
      <rect x="310" y="114" width="8" height="10" rx="1.5" fill="none" stroke="#FFFFFF" strokeWidth="1.4" />
      <rect x="313.5" y="111" width="8" height="10" rx="1.5" fill="#0F766E" stroke="#FFFFFF" strokeWidth="1.4" />
      <text x="328" y="124" fill="#FFFFFF" fontSize="10.5" fontWeight="600" fontFamily="system-ui, sans-serif">
        Copy
      </text>

      {/* Red highlight ring around Copy button */}
      <rect x="292" y="96" width="78" height="48" rx="9" fill="none" stroke="#DC2626" strokeWidth="2.5" strokeDasharray="5 3" />

      {/* Green Copied! confirmation badge */}
      <rect x="294" y="64" width="72" height="22" rx="11" fill="#DCFCE7" stroke="#16A34A" strokeWidth="1.2" />
      <path d="M304 75 L307 78 L312 72" fill="none" stroke="#15803D" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <text x="317" y="78.5" fill="#15803D" fontSize="10" fontWeight="700" fontFamily="system-ui, sans-serif">
        Copied!
      </text>

      {/* Badge 5 + arrow */}
      <circle cx="240" cy="166" r="13" fill="#DC2626" />
      <text x="240" y="170.5" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="700" fontFamily="system-ui, sans-serif">
        5
      </text>
      <path d="M256 166 L300 150" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M292 147 L302 149 L296 157" fill="none" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

      {/* Pointer cursor */}
      <path d="M352 130 L352 151 L358 145 L363 154 L367 152 L362 143 L369 143 Z" fill="#0F172A" stroke="#FFFFFF" strokeWidth="1.2" />
    </svg>
  );
}

const GUIDE_STEPS = [
  {
    number: 1,
    title: 'Open Google AI Studio & Sign In',
    description:
      'Click "Open Google AI Studio" above. Sign in with your normal Google / Gmail account. No credit card or paid Gemini subscription is needed.',
    Illustration: Step1MockupSvg,
  },
  {
    number: 2,
    title: 'Accept the Terms (First-Time Visitors Only)',
    description:
      "If this is your first time opening Google AI Studio, tick the terms box and click Continue. (If you don't see this screen, skip straight to Step 3.)",
    Illustration: Step2MockupSvg,
  },
  {
    number: 3,
    title: 'Click "Create API key"',
    description:
      'Look toward the top-right corner of the page and click the blue "Create API key" button.',
    Illustration: Step3MockupSvg,
  },
  {
    number: 4,
    title: 'Click "Create API key in new project"',
    description:
      'A small window will pop up. Click "Create API key in new project" and wait 2–3 seconds while Google generates your key.',
    Illustration: Step4MockupSvg,
  },
  {
    number: 5,
    title: 'Copy the Key & Paste It Into F.U.B.A.R.',
    description:
      'Your new key (starting with AIza...) will appear. Click the Copy button next to it, come back to this tab, and paste it into the Gemini API Key box.',
    Illustration: Step5MockupSvg,
  },
] as const;

interface GeminiApiKeyGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function GeminiApiKeyGuideModal({
  open,
  onClose,
}: GeminiApiKeyGuideModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      data-testid="gemini-api-key-guide-modal"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gemini-picture-guide-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <h2
              id="gemini-picture-guide-title"
              className="text-lg font-bold text-slate-950"
            >
              5-Step Picture Guide: Get a Free Gemini API Key
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Takes about 30 seconds · 100% free tier · No credit card required
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href={AI_STUDIO_API_KEY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md bg-accent-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-accent-800 whitespace-nowrap"
            >
              <span>Open Google AI Studio ↗</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Gemini API key picture guide"
              className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable 5-Step Illustrated Cards */}
        <div className="flex-1 overflow-y-auto bg-slate-50/70 p-6 space-y-5">
          {GUIDE_STEPS.map(({ number, title, description, Illustration }) => (
            <article
              key={number}
              data-testid={`gemini-guide-step-${number}`}
              className="grid grid-cols-1 gap-5 rounded-lg border border-slate-200 bg-white p-5 md:grid-cols-12 md:items-center"
            >
              <div className="md:col-span-5 space-y-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-accent-700 font-mono text-xs font-bold text-white">
                  {number}
                </span>
                <h3 className="text-base font-bold text-slate-950">
                  Step {number}: {title}
                </h3>
                <p className="text-sm leading-relaxed text-slate-600">
                  {description}
                </p>
              </div>
              <div className="md:col-span-7">
                <Illustration />
              </div>
            </article>
          ))}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-6 py-4">
          <a
            href={AI_STUDIO_API_KEY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-700 underline underline-offset-2 hover:text-accent-900"
          >
            <span>Open Google AI Studio ↗</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Done — Paste My Key
          </button>
        </div>
      </div>
    </div>
  );
}
