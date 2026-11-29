export type ProcessMode = 'audit' | 'generate';

export type ProcessStepStatus = 'pending' | 'active' | 'completed';

export interface ProcessStageDefinition {
  id: string;
  title: string;
  description: string;
  /** Progress bar ceiling (%) while this stage is active (capped at 92 until final completion) */
  targetPercent: number;
}

export interface ProcessStageState extends ProcessStageDefinition {
  status: ProcessStepStatus;
}

export const STATUS_TICKER_INTERVAL_MS = 7500;
export const STATUS_TICKER_FADE_MS = 500;

export interface ProcessTrackerState {
  mode: ProcessMode;
  activeStageIndex: number;
  isCompleted: boolean;
  startedAt: number;
  stageStartedAt: number;
  folderName?: string;
  modelName?: string;
}

export const AUDIT_PIPELINE_STAGES: readonly ProcessStageDefinition[] = [
  {
    id: 'connect_drive',
    title: 'Connecting to Google Drive',
    description: 'Fetching active files from Current CV and Career Notes.',
    targetPercent: 18,
  },
  {
    id: 'read_sources',
    title: 'Reading Current CV & Career Notes',
    description: 'Parsing document structure, roles, and verified history.',
    targetPercent: 38,
  },
  {
    id: 'read_job',
    title: 'Reading Target Job Description',
    description: 'Extracting essential criteria, qualifications, and responsibilities.',
    targetPercent: 58,
  },
  {
    id: 'audit_timeline',
    title: 'Auditing Employment Timeline',
    description: 'Cross-checking start/end dates for gaps recruiters might flag.',
    targetPercent: 76,
  },
  {
    id: 'compare_keywords',
    title: 'Comparing Documents & Keywords',
    description: 'Mapping ATS keywords and identifying honest gaps or questions.',
    targetPercent: 92,
  },
] as const;

export const BRITISH_BANTER_LINES: readonly string[] = [
  'Taking a quick break and having a fag...',
  'Putting the kettle on while Gemini cross-examines your CV...',
  'Squinting at your employment dates like a suspicious HR manager...',
  "Counting how many times the job advert unironically uses the word 'synergy'...",
  "Stripping out 'passionate team player' before anyone sees it...",
  "Making sure you don't sound like a LinkedIn influencer...",
  "Bribing the recruiter's ATS algorithm with tasteful bullet points...",
  "Translating 'fixed everything when it broke' into strategic leadership...",
  'Stepping outside for another quick fag while Google Docs formats the margins...',
  "Checking whether 'proficient in Microsoft Word' still counts as a flex...",
] as const;

export const SERIOUS_STATUS_LINES: readonly string[] = [
  'Verifying source documents and structured timeline metadata...',
  'Cross-referencing job criteria strictly against verified career records...',
  'Checking ATS keyword alignment without fabricating unverified claims...',
  'Calibrating phrasing to match your authentic professional writing style...',
  'Preparing clean, ATS-compatible formatting for Google Docs export...',
] as const;

export function getPipelineStages(
  mode: ProcessMode,
  folderName?: string
): ProcessStageDefinition[] {
  if (mode === 'audit') {
    return AUDIT_PIPELINE_STAGES.map((stage) => ({ ...stage }));
  }

  const folderLabel = folderName?.trim() || '{job_title}-{date}-{job_source}';
  return [
    {
      id: 'analyse_writing',
      title: 'Analysing Writing Examples',
      description: 'Calibrating your natural cadence, vocabulary, and UK English style.',
      targetPercent: 18,
    },
    {
      id: 'map_keywords',
      title: 'Mapping ATS Keywords',
      description: "Aligning your real achievements with the job description's language.",
      targetPercent: 38,
    },
    {
      id: 'draft_cv',
      title: 'Drafting Tailored CV',
      description: 'Structuring an ATS-friendly layout with zero fabricated claims.',
      targetPercent: 58,
    },
    {
      id: 'write_letter',
      title: 'Writing Human Cover Letter',
      description: 'Crafting your letter in your own voice (and banning AI clichés).',
      targetPercent: 78,
    },
    {
      id: 'save_docs',
      title: 'Saving Editable Google Docs',
      description: `Creating ${folderLabel} in Drive and converting files.`,
      targetPercent: 92,
    },
  ];
}

export function computeStageStatuses(
  stages: readonly ProcessStageDefinition[],
  activeStageIndex: number,
  isCompleted: boolean
): ProcessStageState[] {
  return stages.map((stage, idx) => {
    let status: ProcessStepStatus;
    if (isCompleted || idx < activeStageIndex) {
      status = 'completed';
    } else if (idx === activeStageIndex) {
      status = 'active';
    } else {
      status = 'pending';
    }
    return { ...stage, status };
  });
}

/**
 * Computes a realistic progress bar percentage that advances smoothly through each
 * stage and holds at ~92% until final completion, then snaps to 100%.
 */
export function computeProgressPercent(
  stages: readonly ProcessStageDefinition[],
  activeStageIndex: number,
  stageElapsedMs: number,
  isCompleted: boolean
): number {
  if (isCompleted) return 100;
  if (stages.length === 0) return 0;

  const clampedIndex = Math.max(0, Math.min(activeStageIndex, stages.length - 1));
  const prevTarget = clampedIndex === 0 ? 4 : stages[clampedIndex - 1].targetPercent;
  const stageTarget = Math.min(92, stages[clampedIndex].targetPercent);
  const span = Math.max(1, stageTarget - prevTarget);

  // Asymptotic easing toward the current stage's targetPercent so long API waits feel alive without exceeding 92%
  const normalizedTime = Math.max(0, stageElapsedMs) / 2600;
  const easedFraction = 1 - Math.exp(-normalizedTime * 1.15);
  const value = prevTarget + span * Math.min(0.96, easedFraction);

  return Math.max(4, Math.min(92, Math.round(value)));
}

/**
 * Formats an elapsed millisecond duration as `MM:SSs` (e.g. `00:04s`).
 */
export function formatElapsedTimer(elapsedMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(elapsedMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}s`;
}

/**
 * Returns a shuffled copy of the status lines using Fisher-Yates.
 */
export function shuffleStatusLines(
  lines: readonly string[],
  randomFn: () => number = Math.random
): string[] {
  const copy = [...lines];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(randomFn() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}
