import { useEffect, useState } from 'react';
import { Check, Copy, Sparkles, X } from 'lucide-react';

export const WRITING_VOICE_GUIDE_PROMPT = `Based on everything you know about me from our past interactions, writing samples, and conversations, create a comprehensive Writing and Voice Style Guide so another AI can write authentic, human-sounding cover letters and professional correspondence in my exact voice.

Please structure the guide clearly under these headings:
1. Core Tone & Personality — How formal, direct, warm, analytical, or understated I naturally sound in professional writing.
2. Sentence Structure & Rhythm — My typical sentence length, paragraph length, transitions, and punctuation habits.
3. Vocabulary & Phrasing Preferences — Words, expressions, and phrasing patterns I genuinely use, plus my preferred English spelling convention (e.g., UK, US, Australian, or Canadian English).
4. Openings & Sign-Offs — How I typically start and close cover letters, emails, and professional updates.
5. What Never Sounds Like Me (Anti-Cliché List) — Corporate buzzwords, inflated claims, or robotic AI phrases I would never write.
6. Practical Style Examples — 3 to 5 short "Instead of generic AI phrasing -> Write it in my voice like this" comparisons tailored to job applications.

Keep the guide concise, factual, and grounded strictly in my real communication patterns. Format it as clean plain text or Markdown so I can save it directly into my Writing Examples folder.`;

interface WritingVoicePromptCalloutProps {
  onOpenPrompt: () => void;
}

export function WritingVoicePromptCallout({
  onOpenPrompt,
}: WritingVoicePromptCalloutProps) {
  return (
    <div className="mt-4 rounded-md border border-slate-200 bg-slate-50/80 px-3.5 py-3 text-xs leading-relaxed text-slate-600">
      <div className="flex items-start gap-2.5">
        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-700" aria-hidden="true" />
        <p>
          If you use AI often, then{' '}
          <button
            type="button"
            onClick={onOpenPrompt}
            className="font-semibold text-accent-700 underline underline-offset-2 hover:text-accent-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-700"
          >
            use the following prompt
          </button>{' '}
          to have the AI create a writing and voice guide based on your interactions.
        </p>
      </div>
    </div>
  );
}

interface WritingVoicePromptModalProps {
  open: boolean;
  onClose: () => void;
}

export function WritingVoicePromptModal({
  open,
  onClose,
}: WritingVoicePromptModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) {
      setCopied(false);
      return;
    }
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

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(WRITING_VOICE_GUIDE_PROMPT);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = WRITING_VOICE_GUIDE_PROMPT;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-prompt-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <h2
              id="voice-prompt-modal-title"
              className="text-base font-bold text-slate-950"
            >
              AI Writing &amp; Voice Guide Prompt
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Generate a personalised voice guide from your existing AI chat history.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close writing voice prompt modal"
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700">
            <li>
              Copy the prompt below and paste it into your preferred AI assistant (such as{' '}
              <strong>Gemini</strong>, <strong>ChatGPT</strong>, or <strong>Claude</strong>) where
              you have existing chat history.
            </li>
            <li>
              Save or copy the resulting guide (e.g. as a <span className="font-mono">.txt</span>,{' '}
              <span className="font-mono">.md</span>, or <span className="font-mono">.docx</span>{' '}
              file) and add it to your <strong>Writing Examples</strong> folder so F.U.B.A.R.
              matches your natural voice.
            </li>
          </ol>

          <div>
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="writing-voice-guide-prompt-text"
                className="text-xs font-semibold text-slate-800"
              >
                Ready-to-Copy Prompt
              </label>
              <button
                type="button"
                onClick={() => void handleCopyPrompt()}
                className="inline-flex items-center gap-1.5 rounded-md bg-accent-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-accent-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-700 whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Prompt</span>
                  </>
                )}
              </button>
            </div>

            <textarea
              id="writing-voice-guide-prompt-text"
              readOnly
              rows={12}
              value={WRITING_VOICE_GUIDE_PROMPT}
              onFocus={(e) => e.currentTarget.select()}
              className="mt-2 w-full rounded-md border border-slate-300 bg-slate-50 px-3.5 py-3 font-mono text-xs leading-relaxed text-slate-800 focus:border-accent-700 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
