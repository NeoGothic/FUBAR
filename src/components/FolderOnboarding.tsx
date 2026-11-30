import { useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  FolderOpen,
  FolderPlus,
  Loader2,
  Upload,
} from 'lucide-react';
import type { DriveFile, WorkspaceFolders } from '../types';
import { formatFileSize } from '../utils/folderName';
import { FUBAR_ROOT_FOLDER_NAME } from '../utils/driveFolderId';
import { getFileBadgeLabel, isSupportedUploadFile } from '../utils/fileParser';
import {
  WritingVoicePromptCallout,
  WritingVoicePromptModal,
} from './WritingVoicePromptModal';

interface FolderOnboardingProps {
  folders: WorkspaceFolders | null;
  cvFiles: DriveFile[];
  writingFiles: DriveFile[];
  activeCvIds: string[];
  activeWritingIds: string[];
  isSettingUpFolders: boolean;
  isUploadingCv: boolean;
  isUploadingWriting: boolean;
  isPickingCv: boolean;
  isPickingWriting: boolean;
  errorBanner: string | null;
  onInitializeFubarFolders: () => Promise<void>;
  onUploadCvFiles: (files: FileList) => Promise<void>;
  onUploadWritingFiles: (files: FileList) => Promise<void>;
  onPickCvFromDrive: () => Promise<void>;
  onPickWritingFromDrive: () => Promise<void>;
  onToggleCvFile: (id: string) => void;
  onToggleWritingFile: (id: string) => void;
  onFinishOnboarding: () => void;
}

export function FolderOnboarding({
  folders,
  cvFiles,
  writingFiles,
  activeCvIds,
  activeWritingIds,
  isSettingUpFolders,
  isUploadingCv,
  isUploadingWriting,
  isPickingCv,
  isPickingWriting,
  errorBanner,
  onInitializeFubarFolders,
  onUploadCvFiles,
  onUploadWritingFiles,
  onPickCvFromDrive,
  onPickWritingFromDrive,
  onToggleCvFile,
  onToggleWritingFile,
  onFinishOnboarding,
}: FolderOnboardingProps) {
  const [uploadWarning, setUploadWarning] = useState<string | null>(null);
  const [voicePromptOpen, setVoicePromptOpen] = useState(false);
  const cvInputRef = useRef<HTMLInputElement | null>(null);
  const writingInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (
    files: FileList | null,
    target: 'cv' | 'writing'
  ) => {
    if (!files || files.length === 0) return;
    const unsupported = Array.from(files).filter((f) => !isSupportedUploadFile(f));
    if (unsupported.length > 0) {
      setUploadWarning(
        `Unsupported file format: ${unsupported
          .map((f) => f.name)
          .join(', ')}. Please upload .pdf, .docx, .txt, or .md files.`
      );
      return;
    }
    setUploadWarning(null);
    if (target === 'cv') {
      await onUploadCvFiles(files);
    } else {
      await onUploadWritingFiles(files);
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold text-accent-700">Google Drive Workspace Setup</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
          Initialise your <span className="font-mono">{FUBAR_ROOT_FOLDER_NAME}</span> Drive vault
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          F.U.B.A.R. uses a dedicated{' '}
          <strong className="font-mono font-semibold text-slate-900">
            {FUBAR_ROOT_FOLDER_NAME}
          </strong>{' '}
          folder in your Google Drive containing three subfolders:{' '}
          <strong className="text-slate-900">Current CV</strong>,{' '}
          <strong className="text-slate-900">Writing Examples</strong>, and{' '}
          <strong className="text-slate-900">Career Notes</strong>. Because the folder name is
          standardised, signing in on any other device or browser automatically reconnects to your
          existing files.
        </p>
      </div>

      {(errorBanner || uploadWarning) && (
        <div
          role="alert"
          className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          {errorBanner || uploadWarning}
        </div>
      )}

      {/* Fixed FUBAR-Jobs Architecture + One-Click Initialisation */}
      <section className="mt-8 rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Dedicated Google Drive Root Folder
            </p>
            <div className="flex items-center gap-2.5">
              <FolderOpen className="h-5 w-5 text-accent-700 shrink-0" aria-hidden="true" />
              <span className="font-mono text-lg font-bold text-slate-950">
                {folders?.rootFolderName || FUBAR_ROOT_FOLDER_NAME}
              </span>
              {folders && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Linked</span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600">
              Automatically checks Drive for an existing{' '}
              <code className="font-mono text-slate-800">{FUBAR_ROOT_FOLDER_NAME}</code> folder
              first so no duplicate folder is ever created.
            </p>
          </div>
          <button
            type="button"
            data-testid="init-fubar-folders-btn"
            onClick={() => void onInitializeFubarFolders()}
            disabled={isSettingUpFolders}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-accent-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {isSettingUpFolders ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <FolderPlus className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {isSettingUpFolders
                ? `Initialising ${FUBAR_ROOT_FOLDER_NAME}...`
                : folders
                  ? `Re-verify ${FUBAR_ROOT_FOLDER_NAME}`
                  : `Initialise ${FUBAR_ROOT_FOLDER_NAME} in Google Drive`}
            </span>
          </button>
        </div>

        {/* Three Subfolders Breakdown */}
        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-200 pt-6 md:grid-cols-3">
          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">1. Current CV</h2>
              {folders && (
                <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
              )}
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Upload your master CV(s) in <span className="font-mono">.pdf</span>,{' '}
              <span className="font-mono">.docx</span>, <span className="font-mono">.txt</span>,
              or <span className="font-mono">.md</span> format. PDFs are sent natively to Gemini.
            </p>
          </div>

          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">2. Writing Examples</h2>
              {folders && (
                <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
              )}
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Upload past cover letters, emails, or articles written by you so cover letters mirror
              your real voice, cadence, and vocabulary.
            </p>
          </div>

          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">3. Career Notes</h2>
              {folders && (
                <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
              )}
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Holds your editable Google Doc titled{' '}
              <span className="font-semibold text-slate-800">Verified Career Notes</span> storing
              confirmed timeline explanations and clarifications across applications.
            </p>
          </div>
        </div>
      </section>

      {/* Immediate Upload & File Selection Once Folders Are Linked */}
      {folders && (
        <div className="mt-8 space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Current CV Upload Panel */}
            <section className="rounded-lg border border-slate-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-950">Current CV</h2>
                  <p className="text-xs text-slate-500">
                    {folders.rootFolderName} / {folders.cvFolderName}
                  </p>
                </div>
                <input
                  ref={cvInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.docx,.txt,.md"
                  className="hidden"
                  onChange={(e) => {
                    void handleFileChange(e.target.files, 'cv');
                    e.target.value = '';
                  }}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="onboarding-pick-cv-btn"
                    onClick={() => void onPickCvFromDrive()}
                    disabled={isUploadingCv || isPickingCv}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-accent-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {isPickingCv ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Pick from Drive</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => cvInputRef.current?.click()}
                    disabled={isUploadingCv || isPickingCv}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {isUploadingCv ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Upload CV</span>
                  </button>
                </div>
              </div>

              <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                {cvFiles.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    No master CV files visible yet. Upload a .pdf, .docx, .txt, or .md file, or
                    click Pick from Drive to authorise existing files.
                  </p>
                ) : (
                  cvFiles.map((file) => {
                    const active = activeCvIds.includes(file.id);
                    return (
                      <label
                        key={file.id}
                        className="flex cursor-pointer items-center justify-between gap-3 py-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() => onToggleCvFile(file.id)}
                            className="h-4 w-4 rounded border-slate-300 text-accent-700 focus:ring-accent-700"
                          />
                          <FileText className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-900">
                              {file.name}
                            </p>
                            <p className="text-xs text-slate-500 font-mono tabular-nums">
                              {getFileBadgeLabel(file.mimeType, file.name)} ·{' '}
                              {formatFileSize(file.size)}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`text-xs font-semibold shrink-0 ${
                            active ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {active ? 'Active' : 'Inactive'}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </section>

            {/* Writing Examples Upload Panel */}
            <section className="rounded-lg border border-slate-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-950">Writing Examples</h2>
                  <p className="text-xs text-slate-500">
                    {folders.rootFolderName} / {folders.writingFolderName}
                  </p>
                </div>
                <input
                  ref={writingInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.docx,.txt,.md"
                  className="hidden"
                  onChange={(e) => {
                    void handleFileChange(e.target.files, 'writing');
                    e.target.value = '';
                  }}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="onboarding-pick-writing-btn"
                    onClick={() => void onPickWritingFromDrive()}
                    disabled={isUploadingWriting || isPickingWriting}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-accent-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {isPickingWriting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Pick from Drive</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => writingInputRef.current?.click()}
                    disabled={isUploadingWriting || isPickingWriting}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {isUploadingWriting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Upload Sample</span>
                  </button>
                </div>
              </div>

              <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                {writingFiles.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    Optional but recommended: upload past cover letters or click Pick from Drive to
                    authorise existing samples so your voice sounds unmistakably human.
                  </p>
                ) : (
                  writingFiles.map((file) => {
                    const active = activeWritingIds.includes(file.id);
                    return (
                      <label
                        key={file.id}
                        className="flex cursor-pointer items-center justify-between gap-3 py-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() => onToggleWritingFile(file.id)}
                            className="h-4 w-4 rounded border-slate-300 text-accent-700 focus:ring-accent-700"
                          />
                          <FileText className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-900">
                              {file.name}
                            </p>
                            <p className="text-xs text-slate-500 font-mono tabular-nums">
                              {getFileBadgeLabel(file.mimeType, file.name)} ·{' '}
                              {formatFileSize(file.size)}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`text-xs font-semibold shrink-0 ${
                            active ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {active ? 'Active' : 'Inactive'}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>

              <WritingVoicePromptCallout onOpenPrompt={() => setVoicePromptOpen(true)} />
            </section>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white px-6 py-4">
            <div className="flex items-center gap-3 text-sm text-slate-700">
              <FolderOpen className="h-4 w-4 text-accent-700 shrink-0" aria-hidden="true" />
              <span>
                <strong>{folders.rootFolderName}</strong> ready · {activeCvIds.length} active CV
                file(s) · {activeWritingIds.length} active writing sample(s)
              </span>
              {folders.rootFolderLink && (
                <a
                  href={folders.rootFolderLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-accent-700 hover:underline whitespace-nowrap shrink-0"
                >
                  <span>Open in Drive</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={onFinishOnboarding}
              className="rounded-md bg-accent-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-800 whitespace-nowrap shrink-0"
            >
              Enter Application Studio
            </button>
          </div>
        </div>
      )}

      <WritingVoicePromptModal
        open={voicePromptOpen}
        onClose={() => setVoicePromptOpen(false)}
      />
    </main>
  );
}
