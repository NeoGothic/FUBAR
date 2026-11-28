import { CheckCircle2, FileText, Folder, NotebookPen, ShieldCheck } from 'lucide-react';
import type {
  MainView,
  SpellingLocale,
  WorkflowStep,
  WorkspaceFolders,
} from '../types';
import { getLocaleLabel } from '../utils/docFormatter';

interface WorkspaceSidebarProps {
  activeView: MainView;
  workflowStep: WorkflowStep;
  hasAuditResult: boolean;
  hasGeneratedOutput: boolean;
  folders: WorkspaceFolders;
  activeCvCount: number;
  totalCvCount: number;
  activeWritingCount: number;
  totalWritingCount: number;
  spellingLocale: SpellingLocale;
  onSelectStep: (step: WorkflowStep) => void;
  onSelectView: (view: MainView) => void;
}

export function WorkspaceSidebar({
  activeView,
  workflowStep,
  hasAuditResult,
  hasGeneratedOutput,
  folders,
  activeCvCount,
  totalCvCount,
  activeWritingCount,
  totalWritingCount,
  spellingLocale,
  onSelectStep,
  onSelectView,
}: WorkspaceSidebarProps) {
  const steps: Array<{
    id: WorkflowStep;
    number: string;
    label: string;
    detail: string;
    unlocked: boolean;
    completed: boolean;
  }> = [
    {
      id: 'job_details',
      number: '01',
      label: 'Job Details',
      detail: 'Role, source & advert',
      unlocked: true,
      completed: hasAuditResult,
    },
    {
      id: 'audit_gate',
      number: '02',
      label: 'Fact & Gap Audit',
      detail: 'Honesty & timeline gate',
      unlocked: hasAuditResult,
      completed: hasGeneratedOutput,
    },
    {
      id: 'generated_output',
      number: '03',
      label: 'Google Docs Export',
      detail: 'CV, letter & honesty report',
      unlocked: hasGeneratedOutput,
      completed: hasGeneratedOutput,
    },
  ];

  return (
    <aside className="w-full shrink-0 lg:w-68 space-y-6">
      {/* Workflow Stepper */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <p className="text-xs font-semibold text-slate-500">Application Workflow</p>
        <ol className="mt-3 space-y-1.5">
          {steps.map((step) => {
            const isCurrent = activeView === 'studio' && workflowStep === step.id;
            return (
              <li key={step.id}>
                <button
                  type="button"
                  disabled={!step.unlocked}
                  onClick={() => {
                    onSelectView('studio');
                    onSelectStep(step.id);
                  }}
                  className={`flex w-full items-start gap-3 rounded-md px-3 py-2.5 text-left transition-colors ${
                    isCurrent
                      ? 'bg-accent-50 text-accent-900'
                      : step.unlocked
                        ? 'text-slate-700 hover:bg-slate-50'
                        : 'cursor-not-allowed text-slate-400'
                  }`}
                >
                  <span
                    className={`mt-0.5 font-mono text-xs font-semibold tabular-nums ${
                      isCurrent
                        ? 'text-accent-700'
                        : step.completed
                          ? 'text-emerald-700'
                          : 'text-slate-400'
                    }`}
                  >
                    {step.completed && !isCurrent ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                    ) : (
                      step.number
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold">{step.label}</p>
                    <p className="text-[11px] text-slate-500">{step.detail}</p>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Google Drive Folder Vault Summary */}
      <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-slate-500">Linked Drive Vault</p>
          <button
            type="button"
            onClick={() => onSelectView('vault')}
            className="text-xs font-semibold text-accent-700 hover:underline whitespace-nowrap"
          >
            Manage
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
          <Folder className="h-4 w-4 text-accent-700 shrink-0" aria-hidden="true" />
          <span className="truncate font-mono">{folders.rootFolderName}</span>
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-3 text-xs">
          <button
            type="button"
            onClick={() => onSelectView('vault')}
            className="flex w-full items-center justify-between gap-2 text-left text-slate-700 hover:text-slate-950"
          >
            <span className="flex items-center gap-2 truncate">
              <FileText className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span className="truncate">{folders.cvFolderName}</span>
            </span>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
              {activeCvCount}/{totalCvCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectView('vault')}
            className="flex w-full items-center justify-between gap-2 text-left text-slate-700 hover:text-slate-950"
          >
            <span className="flex items-center gap-2 truncate">
              <FileText className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span className="truncate">{folders.writingFolderName}</span>
            </span>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
              {activeWritingCount}/{totalWritingCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectView('notes')}
            className="flex w-full items-center justify-between gap-2 text-left text-slate-700 hover:text-slate-950"
          >
            <span className="flex items-center gap-2 truncate">
              <NotebookPen className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span className="truncate">Verified Career Notes</span>
            </span>
            <span className="text-[11px] font-medium text-emerald-700 shrink-0">Synced</span>
          </button>
        </div>

        <div className="border-t border-slate-100 pt-3 text-[11px] text-slate-500 space-y-1">
          <div className="flex items-center gap-1.5 text-slate-700 font-medium">
            <ShieldCheck className="h-3.5 w-3.5 text-accent-700 shrink-0" aria-hidden="true" />
            <span>Strict Anti-Hallucination Active</span>
          </div>
          <p>{getLocaleLabel(spellingLocale)}</p>
        </div>
      </div>
    </aside>
  );
}
