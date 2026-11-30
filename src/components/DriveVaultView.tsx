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
import type { ApplicationRecord, DriveFile, WorkspaceFolders } from '../types';
import { formatFileSize, formatShortDate } from '../utils/folderName';
import {
  getFileBadgeLabel,
  isSupportedCareerNotesFile,
  isSupportedUploadFile,
} from '../utils/fileParser';
import { sanitizeHttpUrl } from '../utils/jobUrl';
import {
  WritingVoicePromptCallout,
  WritingVoicePromptModal,
} from './WritingVoicePromptModal';

interface DriveVaultViewProps {
  folders: WorkspaceFolders;
  cvFiles: DriveFile[];
  writingFiles: DriveFile[];
  notesFiles: DriveFile[];
  activeCvIds: string[];
  activeWritingIds: string[];
  activeNotesIds: string[];
  careerNotesContent: string;
  applicationHistory: ApplicationRecord[];
  isRefreshing: boolean;
  isUploadingCv: boolean;
  isUploadingWriting: boolean;
  isUploadingNotes: boolean;
  isPickingCv: boolean;
  isPickingWriting: boolean;
  isPickingNotes: boolean;
  isSavingNotes: boolean;
  onRefresh: () => Promise<void>;
  onUploadCv: (files: FileList) => Promise<void>;
  onUploadWriting: (files: FileList) => Promise<void>;
  onUploadNotes: (files: FileList) => Promise<void>;
  onPickCvFromDrive: () => Promise<void>;
  onPickWritingFromDrive: () => Promise<void>;
  onPickNotesFromDrive: () => Promise<void>;
  onToggleCv: (id: string) => void;
  onToggleWriting: (id: string) => void;
  onToggleNotes: (id: string) => void;
  onRequestSaveNotes: (nextContent: string) => void;
  onRequestDeleteFile: (file: DriveFile, bucket: 'cv' | 'writing' | 'notes') => void;
}

export function DriveVaultView({
  folders,
  cvFiles,
  writingFiles,
  notesFiles,
  activeCvIds,
  activeWritingIds,
  activeNotesIds,
  careerNotesContent,
  applicationHistory,
  isRefreshing,
  isUploadingCv,
  isUploadingWriting,
  isUploadingNotes,
  isPickingCv,
  isPickingWriting,
  isPickingNotes,
  isSavingNotes,
  onRefresh,
  onUploadCv,
  onUploadWriting,
  onUploadNotes,
  onPickCvFromDrive,
  onPickWritingFromDrive,
  onPickNotesFromDrive,
  onToggleCv,
  onToggleWriting,
  onToggleNotes,
  onRequestSaveNotes,
  onRequestDeleteFile,
}: DriveVaultViewProps) {
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [voicePromptOpen, setVoicePromptOpen] = useState(false);
  const [notesDraft, setNotesDraft] = useState(careerNotesContent);
  const [showNotesEditor, setShowNotesEditor] = useState(false);

  const cvInputRef = useRef<HTMLInputElement | null>(null);
  const writingInputRef = useRef<HTMLInputElement | null>(null);
  const notesInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setNotesDraft(careerNotesContent);
  }, [careerNotesContent]);

  const hasUnsavedNotes = notesDraft.trim() !== careerNotesContent.trim();

  const handleUpload = async (
    files: FileList | null,
    target: 'cv' | 'writing' | 'notes'
  ) => {
    if (!files || files.length === 0) return;
    const validator = target === 'notes' ? isSupportedCareerNotesFile : isSupportedUploadFile;
    const unsupported = Array.from(files).filter((f) => !validator(f));
    if (unsupported.length > 0) {
      setUploadError(
        `Unsupported file type: ${unsupported
          .map((f) => f.name)
          .join(', ')}. Supported formats: ${
          target === 'notes' ? '.pdf, .docx, .txt, .md, .json' : '.pdf, .docx, .txt, .md'
        }.`
      );
      return;
    }
    setUploadError(null);
    if (target === 'cv') {
      await onUploadCv(files);
    } else if (target === 'writing') {
      await onUploadWriting(files);
    } else {
      await onUploadNotes(files);
    }
  };

  const renderFileTable = (
    title: string,
    folderPath: string,
    files: DriveFile[],
    activeIds: string[],
    bucket: 'cv' | 'writing',
    uploading: boolean,
    picking: boolean,
    onPickFromDrive: () => Promise<void>,
    inputRef: React.RefObject<HTMLInputElement | null>
  ) => (
    <section className="rounded-lg border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
        <div>
          <h2 className="text-base font-semibold text-slate-950">{title}</h2>
          <p className="font-mono text-xs text-slate-500">{folderPath}</p>
        </div>

        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.docx,.txt,.md"
          className="hidden"
          onChange={(e) => {
            void handleUpload(e.target.files, bucket);
            e.target.value = '';
          }}
        />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid={`vault-pick-${bucket}-btn`}
            onClick={() => void onPickFromDrive()}
            disabled={uploading || picking}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-accent-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {picking ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{picking ? 'Opening Picker...' : 'Pick from Drive'}</span>
          </button>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading || picking}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{bucket === 'cv' ? 'Upload CV File' : 'Upload Writing Sample'}</span>
          </button>
        </div>
      </div>

      {files.length === 0 ? (
        <div className="px-6 py-8 text-center text-sm text-slate-500">
          No files visible in this folder yet. Upload a .pdf, .docx, .txt, or .md file, or click{' '}
          <strong className="font-semibold text-slate-700">Pick from Drive</strong> to grant access
          to pre-existing files without re-uploading.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
                <th className="py-2.5 pl-6 pr-3">Use</th>
                <th className="py-2.5 px-3">File Name</th>
                <th className="py-2.5 px-3">Format</th>
                <th className="py-2.5 px-3 text-right">Size</th>
                <th className="py-2.5 px-3 text-right">Modified</th>
                <th className="py-2.5 pl-3 pr-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {files.map((file) => {
                const active = activeIds.includes(file.id);
                return (
                  <tr key={file.id} className="hover:bg-slate-50/80">
                    <td className="py-3 pl-6 pr-3">
                      <input
                        type="checkbox"
                        checked={active}
                        aria-label={`Toggle ${file.name} active for generation`}
                        onChange={() =>
                          bucket === 'cv' ? onToggleCv(file.id) : onToggleWriting(file.id)
                        }
                        className="h-4 w-4 rounded border-slate-300 text-accent-700 focus:ring-accent-700"
                      />
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                        <span className="font-medium text-slate-900 truncate max-w-xs">
                          {file.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-600">
                      {getFileBadgeLabel(file.mimeType, file.name)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                      {formatFileSize(file.size)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs text-slate-500 tabular-nums">
                      {formatShortDate(file.modifiedTime)}
                    </td>
                    <td className="py-3 pl-3 pr-6 text-right">
                      <div className="inline-flex items-center gap-3">
                        {file.webViewLink && (
                          <a
                            href={file.webViewLink}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Open ${file.name} in Google Drive`}
                            className="text-xs font-medium text-accent-700 hover:underline whitespace-nowrap"
                          >
                            Open
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => onRequestDeleteFile(file, bucket)}
                          aria-label={`Remove ${file.name} from Google Drive`}
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {bucket === 'writing' && (
        <div className="border-t border-slate-100 px-6 pb-5 pt-1">
          <WritingVoicePromptCallout onOpenPrompt={() => setVoicePromptOpen(true)} />
        </div>
      )}
    </section>
  );

  return (
    <section aria-labelledby="vault-heading" className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-accent-700">Google Drive Source Files</p>
          <h1 id="vault-heading" className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
            Drive Vault
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Manage the files inside{' '}
            <span className="font-mono text-xs text-slate-800">{folders.rootFolderName}</span>.
            Toggle which files are active for fact-checking, career notes, and writing-style
            calibration.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {folders.rootFolderLink && (
            <a
              href={folders.rootFolderLink}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Open Root in Drive</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh Drive</span>
          </button>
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

      {renderFileTable(
        'Current CV',
        `${folders.rootFolderName} / ${folders.cvFolderName}`,
        cvFiles,
        activeCvIds,
        'cv',
        isUploadingCv,
        isPickingCv,
        onPickCvFromDrive,
        cvInputRef
      )}

      {renderFileTable(
        'Writing Examples',
        `${folders.rootFolderName} / ${folders.writingFolderName}`,
        writingFiles,
        activeWritingIds,
        'writing',
        isUploadingWriting,
        isPickingWriting,
        onPickWritingFromDrive,
        writingInputRef
      )}

      {/* Career Notes File Management & Synced Verified Career Notes Editor */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-950">Career Notes</h2>
            <p className="font-mono text-xs text-slate-500">
              {folders.rootFolderName} / {folders.notesFolderName}
            </p>
          </div>

          <input
            ref={notesInputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.txt,.md,.json"
            className="hidden"
            onChange={(e) => {
              void handleUpload(e.target.files, 'notes');
              e.target.value = '';
            }}
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="vault-pick-notes-btn"
              onClick={() => void onPickNotesFromDrive()}
              disabled={isUploadingNotes || isPickingNotes}
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-accent-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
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
              data-testid="vault-upload-notes-btn"
              onClick={() => notesInputRef.current?.click()}
              disabled={isUploadingNotes || isPickingNotes}
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isUploadingNotes ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Upload Notes File</span>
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

        {notesFiles.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-slate-500">
            No Career Notes files visible yet. Click{' '}
            <strong className="font-semibold text-slate-700">Pick from Drive</strong> to link your
            existing <span className="font-semibold text-slate-700">Verified Career Notes</span>{' '}
            Google Doc or upload a .txt, .md, .json, .docx, or .pdf notes file.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pl-6 pr-3">Use</th>
                  <th className="py-2.5 px-3">Document</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Format</th>
                  <th className="py-2.5 px-3 text-right">Modified</th>
                  <th className="py-2.5 pl-3 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {notesFiles.map((file) => {
                  const isPrimaryDoc = file.id === folders.careerNotesDocId;
                  const active = activeNotesIds.includes(file.id) || isPrimaryDoc;
                  return (
                    <tr key={file.id} className="hover:bg-slate-50/80">
                      <td className="py-3 pl-6 pr-3">
                        <input
                          type="checkbox"
                          checked={active}
                          disabled={isPrimaryDoc}
                          aria-label={
                            isPrimaryDoc
                              ? `${file.name} is the synced Verified Career Notes document`
                              : `Toggle ${file.name} active for Fact & Gap Audit`
                          }
                          onChange={() => onToggleNotes(file.id)}
                          className="h-4 w-4 rounded border-slate-300 text-accent-700 focus:ring-accent-700 disabled:opacity-60"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                          <span className="font-medium text-slate-900 truncate max-w-xs">
                            {file.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        {isPrimaryDoc ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 whitespace-nowrap">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Active / Synced</span>
                          </span>
                        ) : active ? (
                          <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap">
                            Active
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-slate-400 whitespace-nowrap">
                            Inactive
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-slate-600">
                        {getFileBadgeLabel(file.mimeType, file.name)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs text-slate-500 tabular-nums">
                        {formatShortDate(file.modifiedTime)}
                      </td>
                      <td className="py-3 pl-3 pr-6 text-right">
                        <div className="inline-flex items-center gap-3">
                          {file.webViewLink && (
                            <a
                              href={file.webViewLink}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={`Open ${file.name} in Google Drive`}
                              className="text-xs font-medium text-accent-700 hover:underline whitespace-nowrap"
                            >
                              Open
                            </a>
                          )}
                          {!isPrimaryDoc && (
                            <button
                              type="button"
                              onClick={() => onRequestDeleteFile(file, 'notes')}
                              aria-label={`Remove ${file.name} from Google Drive`}
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Inline Editor / Viewer for Synced Verified Career Notes */}
        <div className="border-t border-slate-100 px-6 py-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-slate-800">
                Inline Viewer &amp; Editor — {folders.careerNotesDocName || 'Verified Career Notes'}
              </p>
              <p className="text-[11px] text-slate-500">
                All active files above are read during the Fact &amp; Gap Audit; newly confirmed
                Q&amp;A answers append directly to this synced document.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNotesEditor((prev) => !prev)}
              className="text-xs font-semibold text-accent-700 hover:underline whitespace-nowrap"
            >
              {showNotesEditor ? 'Hide Editor' : 'View / Edit Synced Notes'}
            </button>
          </div>

          {showNotesEditor && (
            <div className="space-y-3">
              <textarea
                rows={8}
                aria-label="Edit synced Verified Career Notes"
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-xs leading-relaxed text-slate-900 focus:border-accent-700 focus:outline-none"
              />
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] text-slate-500">
                  {hasUnsavedNotes
                    ? 'Unsaved edits ready to sync.'
                    : 'Synced with Google Drive.'}
                </span>
                <button
                  type="button"
                  disabled={!hasUnsavedNotes || isSavingNotes}
                  onClick={() => onRequestSaveNotes(notesDraft)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-accent-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-accent-800 disabled:opacity-50"
                >
                  {isSavingNotes ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{isSavingNotes ? 'Saving...' : 'Save to Verified Career Notes'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Recent Generated Applications */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-950">Recent Application Exports</h2>
          <p className="text-xs text-slate-500">
            Subfolders created inside {folders.rootFolderName} with editable Google Docs.
          </p>
        </div>
        {applicationHistory.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-slate-500">
            No tailored applications exported yet. Generate your first tailored CV and Cover Letter
            from Application Studio.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {applicationHistory.map((record) => (
              <div
                key={record.id}
                className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"
              >
                <div className="min-w-0">
                  <p className="font-mono text-sm font-semibold text-slate-900 truncate">
                    {record.folderName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {record.jobTitle} · {record.date} · {record.jobSource}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                  {record.cvDocLink && (
                    <a
                      href={record.cvDocLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-accent-700 hover:underline whitespace-nowrap"
                    >
                      <span>CV Doc</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                  {record.coverLetterDocLink && (
                    <a
                      href={record.coverLetterDocLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-accent-700 hover:underline whitespace-nowrap"
                    >
                      <span>Cover Letter Doc</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                  {record.detailsDocLink && (
                    <a
                      href={record.detailsDocLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-950 hover:underline whitespace-nowrap"
                    >
                      <span>Details Doc</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                  {sanitizeHttpUrl(record.jobUrl) && (
                    <a
                      href={sanitizeHttpUrl(record.jobUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-950 hover:underline whitespace-nowrap"
                    >
                      <span>Job Advert</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <WritingVoicePromptModal
        open={voicePromptOpen}
        onClose={() => setVoicePromptOpen(false)}
      />
    </section>
  );
}
