import { useEffect, useState } from 'react';
import { ExternalLink, Loader2, RefreshCw, Save } from 'lucide-react';
import type { WorkspaceFolders } from '../types';

interface CareerNotesViewProps {
  folders: WorkspaceFolders;
  notesContent: string;
  isLoading: boolean;
  isSaving: boolean;
  onRefreshNotes: () => Promise<void>;
  onRequestSaveNotes: (nextContent: string) => void;
}

export function CareerNotesView({
  folders,
  notesContent,
  isLoading,
  isSaving,
  onRefreshNotes,
  onRequestSaveNotes,
}: CareerNotesViewProps) {
  const [draft, setDraft] = useState(notesContent);

  useEffect(() => {
    setDraft(notesContent);
  }, [notesContent]);

  const hasUnsavedChanges = draft.trim() !== notesContent.trim();

  return (
    <section aria-labelledby="career-notes-heading" className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-accent-700">
            {folders.rootFolderName} / {folders.notesFolderName} / Verified Career Notes
          </p>
          <h1
            id="career-notes-heading"
            className="mt-1 text-2xl font-bold tracking-tight text-slate-950"
          >
            Verified Career Notes
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Confirmed answers to timeline gap checks, budget/team scopes, and clarifications live
            here so F.U.B.A.R. remembers them across every future application without repeating
            questions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void onRefreshNotes()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Reload from Drive</span>
          </button>

          {folders.careerNotesDocLink && (
            <a
              href={folders.careerNotesDocLink}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-accent-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <span>Open in Google Docs</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-6">
        <label htmlFor="career-notes-editor" className="block text-xs font-semibold text-slate-800">
          Document Content (Synced with Google Doc)
        </label>
        <textarea
          id="career-notes-editor"
          rows={16}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={isLoading}
          className="mt-2 w-full rounded-md border border-slate-300 bg-white px-4 py-3 font-mono text-xs leading-relaxed text-slate-900 focus:border-accent-700 focus:outline-none focus:ring-2 focus:ring-accent-700/20 disabled:bg-slate-50"
        />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4">
          <p className="text-xs text-slate-500">
            {hasUnsavedChanges
              ? 'Unsaved edits ready to sync back to Verified Career Notes.'
              : 'Up to date with Verified Career Notes.'}
          </p>
          <button
            type="button"
            onClick={() => onRequestSaveNotes(draft)}
            disabled={!hasUnsavedChanges || isSaving}
            className="inline-flex items-center gap-2 rounded-md bg-accent-700 px-4 py-2 text-xs font-semibold text-white hover:bg-accent-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {isSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isSaving ? 'Saving...' : 'Save Changes to Google Doc'}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
