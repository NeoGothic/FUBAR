import { AlertTriangle, ArrowDownRight, ArrowUpRight, Check, CheckCircle2, Minus } from 'lucide-react';
import type { CompatibilityTier, JobCompatibility } from '../types';
import {
  clampScore,
  computeCompatibilityDelta,
  getCompatibilityTier,
} from '../utils/compatibilityScore';

interface JobCompatibilityCardProps {
  compatibility: JobCompatibility;
  stageLabel: string;
  stageHint?: string;
  previousScore?: number;
}

interface TierStyles {
  ringStroke: string;
  ringTrack: string;
  scoreText: string;
  verdictBadge: string;
  barFill: string;
}

function getTierStyles(tier: CompatibilityTier): TierStyles {
  switch (tier) {
    case 'strong':
      return {
        ringStroke: '#059669', // emerald-600
        ringTrack: '#d1fae5', // emerald-100
        scoreText: 'text-emerald-800',
        verdictBadge: 'border-emerald-200 bg-emerald-50 text-emerald-900',
        barFill: 'bg-emerald-600',
      };
    case 'good':
      return {
        ringStroke: '#0f766e', // teal-700
        ringTrack: '#ccfbf1', // teal-100
        scoreText: 'text-teal-800',
        verdictBadge: 'border-teal-200 bg-teal-50 text-teal-900',
        barFill: 'bg-teal-700',
      };
    case 'partial':
      return {
        ringStroke: '#d97706', // amber-600
        ringTrack: '#fef3c7', // amber-100
        scoreText: 'text-amber-800',
        verdictBadge: 'border-amber-200 bg-amber-50 text-amber-900',
        barFill: 'bg-amber-600',
      };
    case 'low':
      return {
        ringStroke: '#e11d48', // rose-600
        ringTrack: '#ffe4e6', // rose-100
        scoreText: 'text-rose-800',
        verdictBadge: 'border-rose-200 bg-rose-50 text-rose-900',
        barFill: 'bg-rose-600',
      };
  }
}

export function JobCompatibilityCard({
  compatibility,
  stageLabel,
  stageHint,
  previousScore,
}: JobCompatibilityCardProps) {
  const score = clampScore(compatibility.score);
  const tier = getCompatibilityTier(score);
  const styles = getTierStyles(tier);
  const delta = computeCompatibilityDelta(previousScore, score);

  // SVG circular gauge geometry
  const size = 116;
  const strokeWidth = 9;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (score / 100) * circumference;

  const categories = [
    {
      key: 'coreSkillsAndTech',
      label: 'Core Skills & Tech',
      value: clampScore(compatibility.breakdown.coreSkillsAndTech),
    },
    {
      key: 'experienceAndSeniority',
      label: 'Experience & Seniority',
      value: clampScore(compatibility.breakdown.experienceAndSeniority),
    },
    {
      key: 'qualificationsAndCerts',
      label: 'Qualifications & Certs',
      value: clampScore(compatibility.breakdown.qualificationsAndCerts),
    },
  ] as const;

  return (
    <section
      data-testid="job-compatibility-card"
      aria-label={`${stageLabel}: ${score}% ${compatibility.verdictLabel}`}
      className="rounded-lg border border-slate-200 bg-white p-6"
    >
      {/* Top Header Row */}
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-slate-950">{stageLabel}</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {stageHint ||
              'Evaluated strictly against verified facts in your CV and Verified Career Notes.'}
          </p>
        </div>

        {delta !== null && (
          <div
            data-testid="compatibility-delta-badge"
            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 ${
              delta > 0
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : delta < 0
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
            }`}
          >
            {delta > 0 ? (
              <>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>+{delta}% after clarifications</span>
              </>
            ) : delta < 0 ? (
              <>
                <ArrowDownRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{delta}% after clarifications</span>
              </>
            ) : (
              <>
                <Minus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>No change after clarifications</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Primary Gauge + Verdict + 3 Category Bars */}
      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
        {/* Left: Circular Gauge & Verdict */}
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center lg:col-span-6">
          <div
            className="relative flex h-[116px] w-[116px] shrink-0 items-center justify-center"
            role="img"
            aria-label={`${score}% compatibility score — ${compatibility.verdictLabel}`}
          >
            <svg
              width={size}
              height={size}
              viewBox={`0 0 ${size} ${size}`}
              className="-rotate-90"
              aria-hidden="true"
            >
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={styles.ringTrack}
                strokeWidth={strokeWidth}
              />
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={styles.ringStroke}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-[stroke-dashoffset] duration-500 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span
                data-testid="compatibility-score-value"
                className={`font-mono text-3xl font-bold tracking-tight tabular-nums leading-none ${styles.scoreText}`}
              >
                {score}%
              </span>
              <span className="mt-1 text-[11px] font-medium text-slate-500">Match</span>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <span
              data-testid="compatibility-verdict-label"
              className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-semibold ${styles.verdictBadge}`}
            >
              {compatibility.verdictLabel}
            </span>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
              {compatibility.summary}
            </p>
          </div>
        </div>

        {/* Right: 3 Mini Category Progress Bars */}
        <div className="space-y-3.5 lg:col-span-6 lg:border-l lg:border-slate-100 lg:pl-6">
          {categories.map((cat) => {
            const catTier = getCompatibilityTier(cat.value);
            const catStyles = getTierStyles(catTier);
            return (
              <div key={cat.key}>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-700">{cat.label}</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {cat.value}%
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={cat.label}
                  aria-valuenow={cat.value}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-500 ease-out ${catStyles.barFill}`}
                    style={{ width: `${cat.value}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Two-Column Strengths vs. Gaps */}
      <div className="mt-6 grid grid-cols-1 gap-6 border-t border-slate-100 pt-5 md:grid-cols-2">
        {/* What Matches */}
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>What Matches</span>
            <span className="font-mono text-slate-400 tabular-nums">
              ({compatibility.topStrengths.length})
            </span>
          </div>
          {compatibility.topStrengths.length === 0 ? (
            <p className="mt-2.5 text-xs text-slate-500">
              No verified matching strengths identified yet.
            </p>
          ) : (
            <ul className="mt-2.5 space-y-2">
              {compatibility.topStrengths.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2 text-xs leading-relaxed text-slate-700"
                >
                  <Check
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Holding Score Back */}
        <div className="md:border-l md:border-slate-100 md:pl-6">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" aria-hidden="true" />
            <span>Holding Score Back</span>
            <span className="font-mono text-slate-400 tabular-nums">
              ({compatibility.missingOrWeakAreas.length})
            </span>
          </div>
          {compatibility.missingOrWeakAreas.length === 0 ? (
            <p className="mt-2.5 text-xs text-emerald-800">
              No major skill, experience, or qualification gaps identified.
            </p>
          ) : (
            <ul className="mt-2.5 space-y-2">
              {compatibility.missingOrWeakAreas.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2 text-xs leading-relaxed text-slate-700"
                >
                  <AlertTriangle
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
