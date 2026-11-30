import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  FolderOpen,
  Loader2,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type { DriveFile, WorkspaceFolders } from '../types';
import { getFileBadgeLabel, isSupportedCareerNotesFile } from '../utils/fileParser';
import { formatFileSize, formatShortDate } from '../utils/folderName';

interface CareerNotesViewProps {
  folders: WorkspaceFolders;
  notesFiles: DriveFile[];
  activeNotesIds: string[];
  notesContent: string;
  isLoading: boolean;
  isSaving: boolean;
  isUploadingNotes: boolean;
  isPickingNotes: boolean;
  onRefreshNotes: () => Promise<void>;
  onUploadNotes: (files: FileList) => Promise<void>;
  onPickNotesFromDrive: () => Promise<void>;
  onToggleNotesFile: (id: string) => void;
  onRequestDeleteNotesFile: (file: DriveFile) => void;
  onRequestSaveNotes: (nextContent: string) => void;
}

export function CareerNotesView({
  folders,
  notesFiles,
  activeNotesIds,
  notesContent,
  isLoading,
  isSaving,
  isUploadingNotes,
  isPickingNotes,
  onRefreshNotes,
  onUploadNotes,
  onPickNotesFromDrive,
  onToggleNotesFile,
  onRequestDeleteNotesFile,
  onRequestSaveNotes,
}: CareerNotesViewProps) {
  const [draft, setDraft] = useState(notesContent);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const notesInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(notesContent);
  }, [notesContent]);

  const hasUnsavedChanges = draft.trim() !== notesContent.trim();

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const unsupported = Array.from(files).filter((f) => !isSupportedCareerNotesFile(f));
    if (unsupported.length > 0) {
      setUploadError(
        `Unsupported file format: ${unsupported
          .map((f) => f.name)
          .join(', ')}. Supported formats: .pdf, .docx, .txt, .md, .json.`
      );
      return;
    }
    setUploadError(null);
    await onUploadNotes(files);
  };

  return (
    <section aria-labelledby="career-notes-heading" className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-accent-700">
            {folders.rootFolderName} / {folders.notesFolderName} /{' '}
            {folders.careerNotesDocName || 'Verified Career Notes'}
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

        <input
          ref={notesInputRef}
          type="file"
          multiple
          accept=".pdf,.docx,.txt,.md,.json"
          className="hidden"
          onChange={(e) => {
            void handleUpload(e.target.files);
            e.target.value = '';
          }}
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="notes-view-pick-btn"
            onClick={() => void onPickNotesFromDrive()}
            disabled={isPickingNotes || isUploadingNotes}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-accent-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {isPickingNotes ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isPickingNotes ? 'Opening Picker...' : 'Pick from Drive'}</span>
          </button>

          <button
            type="button"
            onClick={() => notesInputRef.current?.click()}
            disabled={isUploadingNotes || isPickingNotes}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {isUploadingNotes ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Upload Notes File</span>
          </button>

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
            <span>Reload</span>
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

      {uploadError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          {uploadError}
        </div>
      )}

      {/* Linked & Active Career Notes Files */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-3.5">
          <h2 className="text-sm font-semibold text-slate-950">
            Active Career Notes Files ({notesFiles.length})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            All checked files are read by the Fact &amp; Gap Audit. Pick an existing{' '}
            <span className="font-semibold text-slate-700">Verified Career Notes</span> Google Doc
            via <span className="font-semibold text-slate-700">Pick from Drive</span> to grant{' '}
            <code className="font-mono text-slate-700">drive.file</code> access and bind it
            immediately.
          </p>
        </div>
        {notesFiles.length === 0 ? (
          <p className="px-6 py-6 text-center text-xs text-slate-500">
            No Career Notes files visible yet. Click Pick from Drive or Upload Notes File above.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {notesFiles.map((file) => {
              const isPrimaryDoc = file.id === folders.careerNotesDocId;
              const active = activeNotesIds.includes(file.id) || isPrimaryDoc;
              return (
                <div
                  key={file.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-6 py-3"
                >
                  <label className="flex min-w-0 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      checked={active}
                      disabled={isPrimaryDoc}
                      onChange={() => onToggleNotesFile(file.id)}
                      className="h-4 w-4 rounded border-slate-300 text-accent-700 focus:ring-accent-700 disabled:opacity-60"
                    />
                    <FileText className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{file.name}</p>
                      <p className="font-mono text-xs text-slate-500">
                        {getFileBadgeLabel(file.mimeType, file.name)} · {formatFileSize(file.size)}{' '}
                        · {formatShortDate(file.modifiedTime)}
                      </p>
                    </div>
                  </label>

                  <div className="flex items-center gap-3">
                    {isPrimaryDoc ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 whitespace-nowrap">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Active / Synced</span>
                      </span>
                    ) : (
                      <span
                        className={`text-xs font-semibold whitespace-nowrap ${
                          active ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {active ? 'Active' : 'Inactive'}
                      </span>
                    )}
                    {file.webViewLink && (
                      <a
                        href={file.webViewLink}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-semibold text-accent-700 hover:underline whitespace-nowrap"
                      >
                        Open
                      </a>
                    )}
                    {!isPrimaryDoc && (
                      <button
                        type="button"
                        onClick={() => onRequestDeleteNotesFile(file)}
                        aria-label={`Remove ${file.name}`}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="rounded-lg border border-slate-200 bg-white p-6">
        <label htmlFor="career-notes-editor" className="block text-xs font-semibold text-slate-800">
          Synced Document Content ({folders.careerNotesDocName || 'Verified Career Notes'})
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
