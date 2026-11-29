import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Circle,
  Clock,
  Coffee,
  Loader2,
} from 'lucide-react';
import {
  BRITISH_BANTER_LINES,
  SERIOUS_STATUS_LINES,
  STATUS_TICKER_FADE_MS,
  STATUS_TICKER_INTERVAL_MS,
  computeProgressPercent,
  computeStageStatuses,
  formatElapsedTimer,
  getPipelineStages,
  shuffleStatusLines,
  type ProcessTrackerState,
} from '../utils/processProgress';

interface AuditProgressTrackerProps {
  tracker: ProcessTrackerState;
  includeBritishBanter: boolean;
}

export function AuditProgressTracker({
  tracker,
  includeBritishBanter,
}: AuditProgressTrackerProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [tickerIndex, setTickerIndex] = useState(0);
  const [isTickerFading, setIsTickerFading] = useState(false);
  const panelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    panelRef.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
  }, [tracker.startedAt]);

  // Randomise the status ticker order once per pipeline run or mode/toggle change
  const statusLines = useMemo(() => {
    const source = includeBritishBanter ? BRITISH_BANTER_LINES : SERIOUS_STATUS_LINES;
    return shuffleStatusLines(source);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracker.startedAt, includeBritishBanter]);

  // Smooth elapsed timer & progress interpolation tick
  useEffect(() => {
    setNowMs(Date.now());
    if (tracker.isCompleted) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 200);
    return () => window.clearInterval(timer);
  }, [tracker.startedAt, tracker.stageStartedAt, tracker.isCompleted]);

  // Rotate witty British status updates (or serious status lines) every 7.5s with a calm CSS fade
  useEffect(() => {
    setTickerIndex(0);
    setIsTickerFading(false);
    if (tracker.isCompleted) return;

    let fadeSwapTimeout: number | null = null;
    const interval = window.setInterval(() => {
      setIsTickerFading(true);
      fadeSwapTimeout = window.setTimeout(() => {
        setTickerIndex((prev) => (prev + 1) % statusLines.length);
        setIsTickerFading(false);
      }, STATUS_TICKER_FADE_MS);
    }, STATUS_TICKER_INTERVAL_MS);

    return () => {
      window.clearInterval(interval);
      if (fadeSwapTimeout !== null) {
        window.clearTimeout(fadeSwapTimeout);
      }
    };
  }, [statusLines, tracker.isCompleted]);

  const stages = useMemo(
    () => getPipelineStages(tracker.mode, tracker.folderName),
    [tracker.mode, tracker.folderName]
  );

  const stageItems = useMemo(
    () => computeStageStatuses(stages, tracker.activeStageIndex, tracker.isCompleted),
    [stages, tracker.activeStageIndex, tracker.isCompleted]
  );

  const elapsedMs = Math.max(0, nowMs - tracker.startedAt);
  const stageElapsedMs = Math.max(0, nowMs - tracker.stageStartedAt);
  const percent = computeProgressPercent(
    stages,
    tracker.activeStageIndex,
    stageElapsedMs,
    tracker.isCompleted
  );

  const activeStatusLine = tracker.isCompleted
    ? tracker.mode === 'audit'
      ? 'Audit complete — preparing your Clarification & Honesty Gate...'
      : 'Documents saved — opening your editable Google Docs...'
    : statusLines[tickerIndex] ?? statusLines[0];

  const completedCount = stageItems.filter((s) => s.status === 'completed').length;

  return (
    <section
      ref={panelRef}
      aria-live="polite"
      aria-busy={!tracker.isCompleted}
      data-testid="audit-progress-tracker"
      className="scroll-mt-24 rounded-lg border border-slate-200 bg-white shadow-xs overflow-hidden"
    >
      {/* Header Strip */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 bg-slate-50/70 px-6 py-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-700">
              {tracker.isCompleted ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              ) : (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>
                {tracker.mode === 'audit'
                  ? 'Live Pipeline · Audit CV & Timeline'
                  : 'Live Pipeline · Generate CV & Cover Letter'}
              </span>
            </span>
            {tracker.modelName && (
              <span className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                {tracker.modelName}
              </span>
            )}
          </div>
          <h2 className="mt-1.5 text-lg font-bold tracking-tight text-slate-950">
            {tracker.isCompleted
              ? tracker.mode === 'audit'
                ? 'Fact & Gap Audit Complete'
                : 'Tailored Documents Ready in Google Drive'
              : tracker.mode === 'audit'
                ? 'Cross-examining your CV, timeline & job advert'
                : 'Tailoring your CV, cover letter & Drive exports'}
          </h2>
        </div>

        {/* Elapsed Timer & Progress Percentage */}
        <div className="flex items-center gap-4 shrink-0">
          <div className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs font-semibold text-slate-700 tabular-nums">
            <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span data-testid="process-elapsed-timer">{formatElapsedTimer(elapsedMs)}</span>
          </div>
          <div className="text-right">
            <p
              data-testid="process-percent"
              className="font-mono text-lg font-bold leading-none text-slate-950 tabular-nums"
            >
              {percent}%
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
              {completedCount}/{stages.length} stages
            </p>
          </div>
        </div>
      </div>

      {/* Overall Progress Bar + Rotating Status Ticker */}
      <div className="border-b border-slate-100 px-6 py-4 space-y-3.5">
        <div
          role="progressbar"
          aria-label={
            tracker.mode === 'audit'
              ? 'CV and timeline audit progress'
              : 'CV and cover letter generation progress'
          }
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
        >
          <div
            className={`h-full rounded-full transition-[width,background-color] duration-300 ease-out ${
              tracker.isCompleted ? 'bg-emerald-600' : 'bg-accent-700'
            }`}
            style={{ width: `${percent}%` }}
          />
        </div>

        {/* Calm Rotating Status Ticker (7.5s interval + gentle CSS fade) */}
        <div
          data-testid="process-status-ticker"
          className={`flex items-center gap-2.5 rounded-md border px-3.5 py-2.5 text-xs ${
            tracker.isCompleted
              ? 'border-emerald-200 bg-emerald-50/80 text-emerald-950'
              : includeBritishBanter
                ? 'border-slate-200 bg-slate-50 text-slate-800'
                : 'border-slate-200 bg-slate-50/70 text-slate-700'
          }`}
        >
          {tracker.isCompleted ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          ) : includeBritishBanter ? (
            <Coffee className="h-4 w-4 shrink-0 text-accent-700" aria-hidden="true" />
          ) : (
            <Activity className="h-4 w-4 shrink-0 text-accent-700" aria-hidden="true" />
          )}

          <p
            className={`flex-1 font-medium leading-5 transition-opacity duration-500 ease-in-out ${
              isTickerFading && !tracker.isCompleted ? 'opacity-0' : 'opacity-100'
            }`}
          >
            {activeStatusLine}
          </p>
        </div>
      </div>

      {/* Step-by-Step Visual Pipeline Checklist */}
      <ol className="divide-y divide-slate-100 px-6 py-2">
        {stageItems.map((stage, index) => {
          const isActive = stage.status === 'active';
          const isDone = stage.status === 'completed';

          return (
            <li
              key={stage.id}
              data-testid={`process-stage-${stage.id}`}
              data-stage-status={stage.status}
              className={`-mx-3 my-1.5 flex items-start justify-between gap-4 rounded-md px-3 py-3 transition-colors ${
                isActive
                  ? 'border border-accent-200 bg-accent-50/50'
                  : 'border border-transparent bg-transparent'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="mt-0.5 shrink-0">
                  {isDone ? (
                    <CheckCircle2
                      className="h-4 w-4 text-emerald-600"
                      aria-hidden="true"
                    />
                  ) : isActive ? (
                    <span className="relative flex h-4 w-4 items-center justify-center">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-500/30" />
                      <Loader2
                        className="relative h-4 w-4 animate-spin text-accent-700"
                        aria-hidden="true"
                      />
                    </span>
                  ) : (
                    <Circle
                      className="h-4 w-4 text-slate-300"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <div className="min-w-0">
                  <p
                    className={`text-sm font-semibold leading-snug ${
                      isDone
                        ? 'text-slate-900'
                        : isActive
                          ? 'text-slate-950'
                          : 'text-slate-400'
                    }`}
                  >
                    <span className="mr-2 font-mono text-xs font-medium text-slate-400 tabular-nums">
                      0{index + 1}
                    </span>
                    {stage.title}
                  </p>
                  <p
                    className={`mt-0.5 text-xs leading-relaxed ${
                      isDone
                        ? 'text-slate-500'
                        : isActive
                          ? 'text-slate-700'
                          : 'text-slate-400'
                    }`}
                  >
                    {stage.description}
                  </p>
                </div>
              </div>

              <span
                className={`mt-0.5 font-mono text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                  isDone
                    ? 'text-emerald-700'
                    : isActive
                      ? 'text-accent-700'
                      : 'text-slate-400'
                }`}
              >
                {isDone ? 'Completed' : isActive ? 'In Progress' : 'Pending'}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
