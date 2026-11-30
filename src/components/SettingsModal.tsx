import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FolderOpen,
  FolderSync,
  Loader2,
  LogOut,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  ConnectionStatus,
  DriveFile,
  SpellingLocale,
} from '../types';
import { isDriveFolderAccessError } from '../services/googleDrive';
import {
  getFileBadgeLabel,
  isSupportedCareerNotesFile,
  isSupportedUploadFile,
} from '../utils/fileParser';
import { formatFileSize } from '../utils/folderName';
import { FUBAR_ROOT_FOLDER_NAME } from '../utils/driveFolderId';
import {
  buildModelDropdownOptions,
  DEFAULT_GEMINI_MODEL,
  normalizeModelId,
} from '../utils/geminiModels';
import { getDefaultGoogleClientId } from '../utils/storage';
import { GeminiApiKeyGuideCallout, GeminiApiKeyGuideModal } from './GeminiApiKeyGuideModal';
import {
  WritingVoicePromptCallout,
  WritingVoicePromptModal,
} from './WritingVoicePromptModal';

export interface ManualRelinkPayload {
  rootFolderInput: string;
  cvFolderInput?: string;
  writingFolderInput?: string;
  notesFolderInput?: string;
}

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  connectionStatus: ConnectionStatus;
  cvFiles: DriveFile[];
  writingFiles: DriveFile[];
  notesFiles: DriveFile[];
  scannedFubarFolders: DriveFile[];
  careerNotesContent: string;
  isSandbox: boolean;
  isBusy: boolean;
  isScanningFolders: boolean;
  isOpeningPicker: boolean;
  isPickingCv: boolean;
  isPickingWriting: boolean;
  isPickingNotes: boolean;
  isRefreshingModels: boolean;
  onClose: () => void;
  onSaveCredentialsAndLocale: (payload: {
    googleClientId: string;
    geminiApiKey: string;
    geminiModel: string;
    spellingLocale: SpellingLocale;
    includeBritishBanter: boolean;
  }) => Promise<void>;
  onToggleBritishBanter: (enabled: boolean) => void;
  onRefreshGeminiModels: (apiKeyOverride?: string) => Promise<void>;
  onRescanFubarFolders: () => Promise<string>;
  onSelectScannedRootFolder: (folderId: string) => Promise<string>;
  onSelectFolderWithPicker: () => Promise<string | null>;
  onManualRelinkFolders: (payload: ManualRelinkPayload) => Promise<string>;
  onUploadFile: (files: FileList, bucket: 'cv' | 'writing' | 'notes') => Promise<void>;
  onPickFilesFromDrive: (bucket: 'cv' | 'writing' | 'notes') => Promise<string | null>;
  onToggleFile: (fileId: string, bucket: 'cv' | 'writing' | 'notes') => void;
  onRequestDeleteFile: (file: DriveFile, bucket: 'cv' | 'writing' | 'notes') => void;
  onRequestSaveNotes: (nextNotes: string) => void;
  onRecheckPermissions: () => Promise<void>;
  onSignOut: () => void;
}

type SettingsTab = 'folders_files' | 'career_notes' | 'connections';

export function SettingsModal({
  open,
  settings,
  connectionStatus,
  cvFiles,
  writingFiles,
  notesFiles,
  scannedFubarFolders,
  careerNotesContent,
  isSandbox,
  isBusy,
  isScanningFolders,
  isOpeningPicker,
  isPickingCv,
  isPickingWriting,
  isPickingNotes,
  isRefreshingModels,
  onClose,
  onSaveCredentialsAndLocale,
  onToggleBritishBanter,
  onRefreshGeminiModels,
  onRescanFubarFolders,
  onSelectScannedRootFolder,
  onSelectFolderWithPicker,
  onManualRelinkFolders,
  onUploadFile,
  onPickFilesFromDrive,
  onToggleFile,
  onRequestDeleteFile,
  onRequestSaveNotes,
  onRecheckPermissions,
  onSignOut,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>('folders_files');
  const [showManualRelink, setShowManualRelink] = useState(false);
  const [manualRootInput, setManualRootInput] = useState('');
  const [manualCvInput, setManualCvInput] = useState('');
  const [manualWritingInput, setManualWritingInput] = useState('');
  const [manualNotesInput, setManualNotesInput] = useState('');
  const [manualRelinkError, setManualRelinkError] = useState<string | null>(null);
  const [manualRelinkNeedsPicker, setManualRelinkNeedsPicker] = useState(false);
  const [clientIdInput, setClientIdInput] = useState(settings.googleClientId);
  const [geminiKeyInput, setGeminiKeyInput] = useState(settings.geminiApiKey);
  const [selectedModelInput, setSelectedModelInput] = useState(
    settings.geminiModel || DEFAULT_GEMINI_MODEL
  );
  const [customModelInput, setCustomModelInput] = useState('');
  const [localeInput, setLocaleInput] = useState<SpellingLocale>(settings.spellingLocale);
  const [banterInput, setBanterInput] = useState<boolean>(settings.includeBritishBanter);
  const [notesDraft, setNotesDraft] = useState(careerNotesContent);
  const [showInlineNotesEditor, setShowInlineNotesEditor] = useState(false);
  const [localMsg, setLocalMsg] = useState<string | null>(null);
  const [voicePromptOpen, setVoicePromptOpen] = useState(false);
  const [geminiGuideOpen, setGeminiGuideOpen] = useState(false);
  const [showAdvancedDev, setShowAdvancedDev] = useState(false);

  const cvUploadRef = useRef<HTMLInputElement | null>(null);
  const writingUploadRef = useRef<HTMLInputElement | null>(null);
  const notesUploadRef = useRef<HTMLInputElement | null>(null);
  const defaultClientId = getDefaultGoogleClientId();
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://your-site.github.io';

  useEffect(() => {
    if (!open) {
      setVoicePromptOpen(false);
      setGeminiGuideOpen(false);
      setShowAdvancedDev(false);
      setShowManualRelink(false);
      setManualRelinkError(null);
      setManualRelinkNeedsPicker(false);
      return;
    }
    setManualRootInput('');
    setManualCvInput('');
    setManualWritingInput('');
    setManualNotesInput('');
    setManualRelinkError(null);
    setManualRelinkNeedsPicker(false);
    const trimmedSaved = settings.googleClientId.trim();
    setClientIdInput(trimmedSaved && trimmedSaved !== defaultClientId ? trimmedSaved : '');
    setGeminiKeyInput(settings.geminiApiKey);
    const activeModel = settings.geminiModel || DEFAULT_GEMINI_MODEL;
    setSelectedModelInput(activeModel);
    setCustomModelInput('');
    setLocaleInput(settings.spellingLocale);
    setBanterInput(settings.includeBritishBanter);
    setNotesDraft(careerNotesContent);
    setLocalMsg(null);
  }, [open, settings, careerNotesContent, defaultClientId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !voicePromptOpen && !geminiGuideOpen) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, voicePromptOpen, geminiGuideOpen, onClose]);

  if (!open) return null;

  const handleFileUpload = async (files: FileList | null, bucket: 'cv' | 'writing' | 'notes') => {
    if (!files || files.length === 0) return;
    const validator = bucket === 'notes' ? isSupportedCareerNotesFile : isSupportedUploadFile;
    const invalid = Array.from(files).filter((f) => !validator(f));
    if (invalid.length > 0) {
      setLocalMsg(`Unsupported file format: ${invalid.map((f) => f.name).join(', ')}`);
      return;
    }
    setLocalMsg(null);
    await onUploadFile(files, bucket);
  };

  const handleLaunchFilePicker = async (bucket: 'cv' | 'writing' | 'notes') => {
    setLocalMsg(null);
    try {
      const msg = await onPickFilesFromDrive(bucket);
      if (msg) setLocalMsg(msg);
    } catch (err) {
      setLocalMsg(
        err instanceof Error ? err.message : 'Unable to pick files via Google Picker.'
      );
    }
  };

  const handleLaunchFolderPicker = async () => {
    setManualRelinkError(null);
    setManualRelinkNeedsPicker(false);
    setLocalMsg(null);
    try {
      const msg = await onSelectFolderWithPicker();
      if (msg) {
        setLocalMsg(msg);
        setManualRootInput('');
        setManualCvInput('');
        setManualWritingInput('');
        setManualNotesInput('');
      }
    } catch (err) {
      setManualRelinkError(
        err instanceof Error ? err.message : 'Unable to select folder via Google Picker.'
      );
      setManualRelinkNeedsPicker(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="settings-modal-title" className="text-lg font-bold text-slate-950">
              F.U.B.A.R. Settings
            </h2>
            <p className="text-xs text-slate-500">
              Formatted Uniquely to Beat Automated Recruiters · Manage Drive folders, Gemini model,
              and preferences.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Settings Tab Bar */}
        <div className="border-b border-slate-200 bg-slate-50 px-6">
          <div role="tablist" aria-label="Settings sections" className="flex gap-6 overflow-x-auto">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'folders_files'}
              onClick={() => setTab('folders_files')}
              className={`border-b-2 py-3 text-xs font-semibold whitespace-nowrap shrink-0 ${
                tab === 'folders_files'
                  ? 'border-accent-700 text-slate-950'
                  : 'border-transparent text-slate-600 hover:text-slate-950'
              }`}
            >
              Drive Folders &amp; Files
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'career_notes'}
              onClick={() => setTab('career_notes')}
              className={`border-b-2 py-3 text-xs font-semibold whitespace-nowrap shrink-0 ${
                tab === 'career_notes'
                  ? 'border-accent-700 text-slate-950'
                  : 'border-transparent text-slate-600 hover:text-slate-950'
              }`}
            >
              Verified Career Notes
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'connections'}
              onClick={() => setTab('connections')}
              className={`border-b-2 py-3 text-xs font-semibold whitespace-nowrap shrink-0 ${
                tab === 'connections'
                  ? 'border-accent-700 text-slate-950'
                  : 'border-transparent text-slate-600 hover:text-slate-950'
              }`}
            >
              Credentials, Permissions &amp; Locale
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <input
            ref={notesUploadRef}
            type="file"
            multiple
            accept=".pdf,.docx,.txt,.md,.json"
            className="hidden"
            onChange={(e) => {
              void handleFileUpload(e.target.files, 'notes');
              e.target.value = '';
            }}
          />
          {localMsg && (
            <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-800">
              {localMsg}
            </div>
          )}

          {tab === 'folders_files' && (
            <div className="space-y-6">
              {/* Relink Drive Folders Control Panel */}
              <div className="rounded-md border border-slate-200 p-4 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-950">
                      Relink Drive Folders (<span className="font-mono">{FUBAR_ROOT_FOLDER_NAME}</span>)
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      F.U.B.A.R. automatically discovers{' '}
                      <span className="font-mono text-slate-700">{FUBAR_ROOT_FOLDER_NAME}</span> on
                      sign-in. Use the controls below to re-scan or bind a specific folder manually.
                    </p>
                  </div>
                  {settings.folders?.rootFolderLink && (
                    <a
                      href={settings.folders.rootFolderLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-accent-700 hover:underline whitespace-nowrap shrink-0"
                    >
                      <span>Open {FUBAR_ROOT_FOLDER_NAME}</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>

                {settings.folders && (
                  <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
                    <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2">
                      <span className="text-slate-500">Root Folder:</span>{' '}
                      <span className="font-mono font-semibold text-slate-900">
                        {settings.folders.rootFolderName}
                      </span>
                      <span className="ml-1.5 font-mono text-[10px] text-slate-400">
                        ({settings.folders.rootFolderId.slice(0, 12)}
                        {settings.folders.rootFolderId.length > 12 ? '…' : ''})
                      </span>
                    </div>
                    <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2">
                      <span className="text-slate-500">Current CV:</span>{' '}
                      <span className="font-mono font-semibold text-slate-900">
                        {settings.folders.cvFolderName}
                      </span>
                    </div>
                    <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2">
                      <span className="text-slate-500">Writing Examples:</span>{' '}
                      <span className="font-mono font-semibold text-slate-900">
                        {settings.folders.writingFolderName}
                      </span>
                    </div>
                    <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2">
                      <span className="text-slate-500">Career Notes:</span>{' '}
                      <span className="font-mono font-semibold text-slate-900">
                        {settings.folders.notesFolderName}
                      </span>
                    </div>
                  </div>
                )}

                {/* Auto-Scan & Relink (FUBAR-Jobs) */}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    data-testid="rescan-fubar-folders-btn"
                    disabled={isBusy || isScanningFolders}
                    onClick={async () => {
                      setLocalMsg(null);
                      setManualRelinkError(null);
                      try {
                        const msg = await onRescanFubarFolders();
                        setLocalMsg(msg);
                      } catch (err) {
                        setLocalMsg(
                          err instanceof Error ? err.message : 'Unable to scan Google Drive.'
                        );
                      }
                    }}
                    className="inline-flex items-center gap-2 rounded-md bg-accent-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-accent-800 disabled:opacity-50"
                  >
                    {isScanningFolders ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <FolderSync className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {isScanningFolders
                        ? `Scanning Drive for ${FUBAR_ROOT_FOLDER_NAME}...`
                        : `Re-scan Drive for ${FUBAR_ROOT_FOLDER_NAME}`}
                    </span>
                  </button>
                </div>

                {/* Multi-Match Picker when more than one FUBAR-Jobs folder exists */}
                {scannedFubarFolders.length > 1 && (
                  <div
                    data-testid="multiple-fubar-folders-list"
                    className="rounded-md border border-amber-200 bg-amber-50/70 p-3.5 space-y-2.5"
                  >
                    <p className="text-xs font-semibold text-amber-950">
                      Found {scannedFubarFolders.length} folders named{' '}
                      <code className="font-mono">{FUBAR_ROOT_FOLDER_NAME}</code> in Google Drive —
                      select which one to link:
                    </p>
                    <div className="divide-y divide-amber-200/70 rounded border border-amber-200 bg-white">
                      {scannedFubarFolders.map((folder) => {
                        const isLinked = settings.folders?.rootFolderId === folder.id;
                        const modifiedLabel = folder.modifiedTime
                          ? new Date(folder.modifiedTime).toLocaleDateString('en-GB', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                          : 'Unknown date';
                        return (
                          <div
                            key={folder.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-mono font-semibold text-slate-900">
                                {folder.name}{' '}
                                {isLinked && (
                                  <span className="font-sans font-semibold text-emerald-700">
                                    (Currently linked)
                                  </span>
                                )}
                              </p>
                              <p className="font-mono text-[11px] text-slate-500">
                                ID: {folder.id} · Updated {modifiedLabel}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={isBusy || isLinked}
                              onClick={async () => {
                                setLocalMsg(null);
                                try {
                                  const msg = await onSelectScannedRootFolder(folder.id);
                                  setLocalMsg(msg);
                                } catch (err) {
                                  setLocalMsg(
                                    err instanceof Error
                                      ? err.message
                                      : 'Unable to link selected folder.'
                                  );
                                }
                              }}
                              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                            >
                              {isLinked ? 'Linked' : 'Link This Folder'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Expandable Manual Relink (Google Picker + Folder URL / ID Override) */}
                <div className="rounded-md border border-slate-200 bg-slate-50/70">
                  <button
                    type="button"
                    data-testid="manual-relink-toggle"
                    aria-expanded={showManualRelink}
                    onClick={() => setShowManualRelink((prev) => !prev)}
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 hover:text-slate-950"
                  >
                    <span>Manual Relink (Choose Folder from Google Drive or Paste URL / ID)</span>
                    {showManualRelink ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                    )}
                  </button>

                  {showManualRelink && (
                    <div className="border-t border-slate-200 bg-white p-4 space-y-4 rounded-b-md">
                      {/* Primary Option: Google Picker (Grants drive.file permission) */}
                      <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-950">
                              Choose Folder from Google Drive (Recommended)
                            </p>
                            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                              Selecting your{' '}
                              <code className="font-mono text-slate-800">
                                {FUBAR_ROOT_FOLDER_NAME}
                              </code>{' '}
                              folder through Google Picker grants F.U.B.A.R.{' '}
                              <code className="font-mono text-slate-800">drive.file</code> access,
                              discovers existing subfolders without creating duplicates, and stamps
                              a hidden <code className="font-mono text-slate-800">.fubar-vault.json</code>{' '}
                              marker so future sign-ins stay locked to the right vault.
                            </p>
                          </div>
                          <button
                            type="button"
                            data-testid="select-folder-picker-btn"
                            disabled={isBusy || isOpeningPicker}
                            onClick={() => void handleLaunchFolderPicker()}
                            className="inline-flex items-center justify-center gap-2 rounded-md bg-accent-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-accent-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                          >
                            {isOpeningPicker ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>
                              {isOpeningPicker
                                ? 'Opening Google Picker...'
                                : 'Select Folder via Google Picker'}
                            </span>
                          </button>
                        </div>
                      </div>

                      {/* Secondary Option: Paste URL or Folder ID */}
                      <div className="space-y-3 border-t border-slate-100 pt-3.5">
                        <p className="text-[11px] leading-relaxed text-slate-600">
                          Or paste a Google Drive folder URL (e.g.{' '}
                          <code className="font-mono text-slate-800">
                            https://drive.google.com/drive/folders/...
                          </code>
                          ) or raw Folder ID for a folder F.U.B.A.R. already has permission to
                          access. Subfolders are auto-detected inside it unless you specify optional
                          subfolder IDs below.
                        </p>

                        <div>
                          <label
                            htmlFor="settings-manual-root-id"
                            className="block text-xs font-semibold text-slate-800"
                          >
                            Root {FUBAR_ROOT_FOLDER_NAME} Folder URL or ID
                          </label>
                          <input
                            id="settings-manual-root-id"
                            type="text"
                            value={manualRootInput}
                            onChange={(e) => {
                              setManualRootInput(e.target.value);
                              setManualRelinkError(null);
                              setManualRelinkNeedsPicker(false);
                            }}
                            placeholder="https://drive.google.com/drive/folders/1AbCdEf... or Folder ID"
                            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-accent-700 focus:outline-none"
                          />
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <div>
                            <label
                              htmlFor="settings-manual-cv-id"
                              className="block text-[11px] font-semibold text-slate-700"
                            >
                              Current CV (Optional URL/ID)
                            </label>
                            <input
                              id="settings-manual-cv-id"
                              type="text"
                              value={manualCvInput}
                              onChange={(e) => {
                                setManualCvInput(e.target.value);
                                setManualRelinkError(null);
                                setManualRelinkNeedsPicker(false);
                              }}
                              placeholder="Auto-detect"
                              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-900 placeholder:text-slate-400 focus:border-accent-700 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="settings-manual-writing-id"
                              className="block text-[11px] font-semibold text-slate-700"
                            >
                              Writing Examples (Optional)
                            </label>
                            <input
                              id="settings-manual-writing-id"
                              type="text"
                              value={manualWritingInput}
                              onChange={(e) => {
                                setManualWritingInput(e.target.value);
                                setManualRelinkError(null);
                                setManualRelinkNeedsPicker(false);
                              }}
                              placeholder="Auto-detect"
                              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-900 placeholder:text-slate-400 focus:border-accent-700 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="settings-manual-notes-id"
                              className="block text-[11px] font-semibold text-slate-700"
                            >
                              Career Notes (Optional)
                            </label>
                            <input
                              id="settings-manual-notes-id"
                              type="text"
                              value={manualNotesInput}
                              onChange={(e) => {
                                setManualNotesInput(e.target.value);
                                setManualRelinkError(null);
                                setManualRelinkNeedsPicker(false);
                              }}
                              placeholder="Auto-detect"
                              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-900 placeholder:text-slate-400 focus:border-accent-700 focus:outline-none"
                            />
                          </div>
                        </div>

                        {manualRelinkError && (
                          <div
                            role="alert"
                            data-testid="manual-relink-error-alert"
                            className="rounded-md border border-red-200 bg-red-50 p-3.5 text-xs text-red-900 space-y-2.5"
                          >
                            <div className="flex items-start gap-2">
                              <AlertCircle
                                className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                                aria-hidden="true"
                              />
                              <p className="leading-relaxed font-medium">{manualRelinkError}</p>
                            </div>
                            {manualRelinkNeedsPicker && (
                              <div className="pl-6">
                                <button
                                  type="button"
                                  data-testid="grant-access-picker-btn"
                                  disabled={isBusy || isOpeningPicker}
                                  onClick={() => void handleLaunchFolderPicker()}
                                  className="inline-flex items-center gap-1.5 rounded-md bg-accent-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-800 disabled:opacity-50"
                                >
                                  {isOpeningPicker ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                  ) : (
                                    <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                                  )}
                                  <span>Grant Access via Google Picker</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        <div>
                          <button
                            type="button"
                            data-testid="manual-relink-submit-btn"
                            disabled={isBusy || isOpeningPicker}
                            onClick={async () => {
                              if (!manualRootInput.trim()) {
                                setManualRelinkError(
                                  'Paste a Google Drive folder URL or Folder ID to bind.'
                                );
                                setManualRelinkNeedsPicker(false);
                                return;
                              }
                              setManualRelinkError(null);
                              setManualRelinkNeedsPicker(false);
                              setLocalMsg(null);
                              try {
                                const msg = await onManualRelinkFolders({
                                  rootFolderInput: manualRootInput.trim(),
                                  cvFolderInput: manualCvInput.trim() || undefined,
                                  writingFolderInput: manualWritingInput.trim() || undefined,
                                  notesFolderInput: manualNotesInput.trim() || undefined,
                                });
                                setLocalMsg(msg);
                                setManualRootInput('');
                                setManualCvInput('');
                                setManualWritingInput('');
                                setManualNotesInput('');
                              } catch (err) {
                                const needsPicker = isDriveFolderAccessError(err);
                                setManualRelinkNeedsPicker(needsPicker);
                                setManualRelinkError(
                                  err instanceof Error
                                    ? err.message
                                    : 'Unable to bind manual folder ID.'
                                );
                              }
                            }}
                            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                          >
                            <FolderSync className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Bind Manual Folder(s) &amp; Refresh</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Current CV & Writing Examples File Management */}
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="rounded-md border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <h3 className="text-sm font-semibold text-slate-950">
                      Current CV ({cvFiles.length})
                    </h3>
                    <input
                      ref={cvUploadRef}
                      type="file"
                      multiple
                      accept=".pdf,.docx,.txt,.md"
                      className="hidden"
                      onChange={(e) => {
                        void handleFileUpload(e.target.files, 'cv');
                        e.target.value = '';
                      }}
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        data-testid="settings-pick-cv-btn"
                        onClick={() => void handleLaunchFilePicker('cv')}
                        disabled={isBusy || isPickingCv}
                        className="inline-flex items-center gap-1.5 rounded border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-accent-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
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
                        onClick={() => cvUploadRef.current?.click()}
                        disabled={isBusy || isPickingCv}
                        className="inline-flex items-center gap-1.5 rounded border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Upload</span>
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 divide-y divide-slate-100">
                    {cvFiles.length === 0 ? (
                      <p className="py-4 text-xs text-slate-500">
                        No files visible yet. Upload a CV or click Pick from Drive to authorise
                        existing Drive files.
                      </p>
                    ) : (
                      cvFiles.map((file) => {
                        const active = settings.activeCvFileIds.includes(file.id);
                        return (
                          <div
                            key={file.id}
                            className="flex items-center justify-between gap-2 py-2.5"
                          >
                            <label className="flex min-w-0 cursor-pointer items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={active}
                                onChange={() => onToggleFile(file.id, 'cv')}
                                className="h-4 w-4 rounded border-slate-300 text-accent-700"
                              />
                              <div className="min-w-0">
                                <p className="truncate text-xs font-medium text-slate-900">
                                  {file.name}
                                </p>
                                <p className="font-mono text-[11px] text-slate-500">
                                  {getFileBadgeLabel(file.mimeType, file.name)} ·{' '}
                                  {formatFileSize(file.size)}
                                </p>
                              </div>
                            </label>
                            <button
                              type="button"
                              onClick={() => onRequestDeleteFile(file, 'cv')}
                              aria-label={`Remove ${file.name}`}
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700 shrink-0"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="rounded-md border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <h3 className="text-sm font-semibold text-slate-950">
                      Writing Examples ({writingFiles.length})
                    </h3>
                    <input
                      ref={writingUploadRef}
                      type="file"
                      multiple
                      accept=".pdf,.docx,.txt,.md"
                      className="hidden"
                      onChange={(e) => {
                        void handleFileUpload(e.target.files, 'writing');
                        e.target.value = '';
                      }}
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        data-testid="settings-pick-writing-btn"
                        onClick={() => void handleLaunchFilePicker('writing')}
                        disabled={isBusy || isPickingWriting}
                        className="inline-flex items-center gap-1.5 rounded border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-accent-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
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
                        onClick={() => writingUploadRef.current?.click()}
                        disabled={isBusy || isPickingWriting}
                        className="inline-flex items-center gap-1.5 rounded border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Upload</span>
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 divide-y divide-slate-100">
                    {writingFiles.length === 0 ? (
                      <p className="py-4 text-xs text-slate-500">
                        No writing samples visible yet. Upload a file or click Pick from Drive to
                        authorise existing samples.
                      </p>
                    ) : (
                      writingFiles.map((file) => {
                        const active = settings.activeWritingFileIds.includes(file.id);
                        return (
                          <div
                            key={file.id}
                            className="flex items-center justify-between gap-2 py-2.5"
                          >
                            <label className="flex min-w-0 cursor-pointer items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={active}
                                onChange={() => onToggleFile(file.id, 'writing')}
                                className="h-4 w-4 rounded border-slate-300 text-accent-700"
                              />
                              <div className="min-w-0">
                                <p className="truncate text-xs font-medium text-slate-900">
                                  {file.name}
                                </p>
                                <p className="font-mono text-[11px] text-slate-500">
                                  {getFileBadgeLabel(file.mimeType, file.name)} ·{' '}
                                  {formatFileSize(file.size)}
                                </p>
                              </div>
                            </label>
                            <button
                              type="button"
                              onClick={() => onRequestDeleteFile(file, 'writing')}
                              aria-label={`Remove ${file.name}`}
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700 shrink-0"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <WritingVoicePromptCallout onOpenPrompt={() => setVoicePromptOpen(true)} />
                </div>
              </div>

              {/* Career Notes File Management Card inside Drive Folders & Files */}
              <div className="rounded-md border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-950">
                      Career Notes ({notesFiles.length})
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Link an existing Verified Career Notes Google Doc or add .txt, .md, .json,
                      .docx, or .pdf notes files.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="settings-pick-notes-btn"
                      onClick={() => void handleLaunchFilePicker('notes')}
                      disabled={isBusy || isPickingNotes}
                      className="inline-flex items-center gap-1.5 rounded border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-accent-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                    >
                      {isPickingNotes ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>Pick from Drive</span>
                    </button>
                    <button
                      type="button"
                      data-testid="settings-upload-notes-btn"
                      onClick={() => notesUploadRef.current?.click()}
                      disabled={isBusy || isPickingNotes}
                      className="inline-flex items-center gap-1.5 rounded border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Upload Notes File</span>
                    </button>
                    {settings.folders?.careerNotesDocLink && (
                      <a
                        href={settings.folders.careerNotesDocLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-accent-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <span>Open in Google Docs</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {notesFiles.length === 0 ? (
                    <p className="py-3 text-xs text-slate-500">
                      No Career Notes files visible yet. Click Pick from Drive to grant access to
                      your existing Verified Career Notes doc or upload a notes file.
                    </p>
                  ) : (
                    notesFiles.map((file) => {
                      const isPrimaryDoc = file.id === settings.folders?.careerNotesDocId;
                      const active =
                        settings.activeNotesFileIds.includes(file.id) || isPrimaryDoc;
                      return (
                        <div
                          key={file.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                        >
                          <label className="flex min-w-0 cursor-pointer items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={active}
                              disabled={isPrimaryDoc}
                              onChange={() => onToggleFile(file.id, 'notes')}
                              className="h-4 w-4 rounded border-slate-300 text-accent-700 disabled:opacity-60"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-slate-900">
                                {file.name}
                              </p>
                              <p className="font-mono text-[11px] text-slate-500">
                                {getFileBadgeLabel(file.mimeType, file.name)} ·{' '}
                                {formatFileSize(file.size)}
                              </p>
                            </div>
                          </label>
                          <div className="flex items-center gap-2.5">
                            {isPrimaryDoc ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                <span>Active / Synced</span>
                              </span>
                            ) : (
                              <span
                                className={`text-[11px] font-semibold whitespace-nowrap ${
                                  active ? 'text-emerald-700' : 'text-slate-400'
                                }`}
                              >
                                {active ? 'Active' : 'Inactive'}
                              </span>
                            )}
                            {!isPrimaryDoc && (
                              <button
                                type="button"
                                onClick={() => onRequestDeleteFile(file, 'notes')}
                                aria-label={`Remove ${file.name}`}
                                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700 shrink-0"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Inline Editor Toggle inside Drive Folders & Files */}
                <div className="border-t border-slate-100 pt-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-slate-600">
                      Synced Doc:{' '}
                      <strong className="text-slate-900">
                        {settings.folders?.careerNotesDocName || 'Verified Career Notes'}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowInlineNotesEditor((prev) => !prev)}
                      className="text-xs font-semibold text-accent-700 hover:underline whitespace-nowrap"
                    >
                      {showInlineNotesEditor ? 'Hide Inline Editor' : 'View / Edit Notes Inline'}
                    </button>
                  </div>
                  {showInlineNotesEditor && (
                    <div className="space-y-2">
                      <textarea
                        rows={6}
                        aria-label="Inline Verified Career Notes editor"
                        value={notesDraft}
                        onChange={(e) => setNotesDraft(e.target.value)}
                        className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs leading-relaxed text-slate-900 focus:border-accent-700 focus:outline-none"
                      />
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={isBusy || notesDraft.trim() === careerNotesContent.trim()}
                          onClick={() => onRequestSaveNotes(notesDraft)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-accent-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-800 disabled:opacity-50"
                        >
                          <Save className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Save to Verified Career Notes</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'career_notes' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-950">
                    {settings.folders?.careerNotesDocName || 'Verified Career Notes'} (Active /
                    Synced)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Edit your confirmed facts here, pick an existing Google Doc via Drive Picker,
                    or open the document directly in Google Docs.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleLaunchFilePicker('notes')}
                    disabled={isBusy || isPickingNotes}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-accent-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    {isPickingNotes ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Pick from Drive</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => notesUploadRef.current?.click()}
                    disabled={isBusy || isPickingNotes}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Upload Notes File</span>
                  </button>
                  {settings.folders?.careerNotesDocLink && (
                    <a
                      href={settings.folders.careerNotesDocLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-accent-700 hover:bg-slate-50"
                    >
                      <span>Open in Google Docs</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>

              <textarea
                rows={12}
                aria-label="Edit Verified Career Notes"
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3.5 py-2.5 font-mono text-xs leading-relaxed text-slate-900 focus:border-accent-700 focus:outline-none"
              />

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={isBusy || notesDraft.trim() === careerNotesContent.trim()}
                  onClick={() => onRequestSaveNotes(notesDraft)}
                  className="inline-flex items-center gap-2 rounded-md bg-accent-700 px-4 py-2 text-xs font-semibold text-white hover:bg-accent-800 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Save to Verified Career Notes</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'connections' && (
            <div className="space-y-6">
              <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700 space-y-1">
                <p>
                  <strong className="text-slate-900">Google Drive:</strong>{' '}
                  {connectionStatus.driveAuthDetail}
                </p>
                <p>
                  <strong className="text-slate-900">Gemini API:</strong>{' '}
                  {connectionStatus.geminiDetail}
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="settings-gemini-key"
                    className="block text-xs font-semibold text-slate-800"
                  >
                    Google Gemini API Key
                  </label>
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-accent-700 hover:text-accent-900 underline underline-offset-2"
                  >
                    <span>Open Google AI Studio ↗</span>
                  </a>
                </div>
                <input
                  id="settings-gemini-key"
                  type="password"
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  placeholder="AIzaSy..."
                  autoComplete="off"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-accent-700 focus:outline-none"
                />
                <GeminiApiKeyGuideCallout onOpenGuide={() => setGeminiGuideOpen(true)} />
              </div>

              {/* Gemini Model Selector (populated from /v1beta/models) + Custom Model ID input */}
              <div className="rounded-md border border-slate-200 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-900">
                      Gemini Model Selection
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Populated from <span className="font-mono">/v1beta/models</span>. Defaults to{' '}
                      <span className="font-mono">{DEFAULT_GEMINI_MODEL}</span> with automatic retry
                      and fallback on 503/429/404.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isRefreshingModels || (!isSandbox && !geminiKeyInput.trim())}
                    onClick={async () => {
                      setLocalMsg(null);
                      await onRefreshGeminiModels(geminiKeyInput.trim() || undefined);
                      setLocalMsg('Refreshed available Gemini models.');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isRefreshingModels ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{isRefreshingModels ? 'Loading...' : 'Refresh Models'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="settings-gemini-model"
                      className="block text-xs font-semibold text-slate-800"
                    >
                      Gemini Model
                    </label>
                    <select
                      id="settings-gemini-model"
                      value={selectedModelInput}
                      onChange={(e) => {
                        setSelectedModelInput(e.target.value);
                        setCustomModelInput('');
                      }}
                      className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-accent-700 focus:outline-none"
                    >
                      {buildModelDropdownOptions(
                        connectionStatus.availableGeminiModels ?? [],
                        selectedModelInput
                      ).map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.id === m.displayName ? m.id : `${m.id} — ${m.displayName}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="settings-custom-gemini-model"
                      className="block text-xs font-semibold text-slate-800"
                    >
                      Custom Model ID (Optional Override)
                    </label>
                    <input
                      id="settings-custom-gemini-model"
                      type="text"
                      value={customModelInput}
                      onChange={(e) => setCustomModelInput(e.target.value)}
                      placeholder="e.g. gemini-3.5-flash-lite"
                      className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-accent-700 focus:outline-none"
                    />
                  </div>
                </div>

                <p className="text-[11px] leading-relaxed text-slate-600">
                  Free-tier API keys should use{' '}
                  <code className="font-mono text-slate-800">gemini-3.5-flash-lite</code> or{' '}
                  <code className="font-mono text-slate-800">gemini-3.1-flash-lite</code>. Paid /
                  billing-enabled API keys can select{' '}
                  <code className="font-mono text-slate-800">gemini-3.8-flash</code>,{' '}
                  <code className="font-mono text-slate-800">gemini-4-hydrogen</code>, or{' '}
                  <code className="font-mono text-slate-800">Pro</code> models.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-start">
                <div>
                  <label
                    htmlFor="settings-spelling-locale"
                    className="block text-xs font-semibold text-slate-800"
                  >
                    Spelling Locale
                  </label>
                  <select
                    id="settings-spelling-locale"
                    value={localeInput}
                    onChange={(e) => setLocaleInput(e.target.value as SpellingLocale)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-accent-700 focus:outline-none"
                  >
                    <option value="en-GB">UK English (Default)</option>
                    <option value="en-US">US English</option>
                    <option value="en-AU">Australian English</option>
                    <option value="en-CA">Canadian English</option>
                  </select>
                </div>

                <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3.5">
                  <label
                    htmlFor="settings-british-banter"
                    className="flex cursor-pointer items-start justify-between gap-3"
                  >
                    <div>
                      <span className="block text-xs font-semibold text-slate-900">
                        Include cheeky British banter during loading
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-500">
                        Show dry humour in the live progress ticker. Turn off for strictly serious
                        status updates.
                      </span>
                    </div>
                    <input
                      id="settings-british-banter"
                      type="checkbox"
                      checked={banterInput}
                      onChange={(e) => {
                        const next = e.target.checked;
                        setBanterInput(next);
                        onToggleBritishBanter(next);
                      }}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-accent-700 focus:ring-accent-700 shrink-0"
                    />
                  </label>
                </div>
              </div>

              {/* Collapsed Advanced Developer Settings (Custom Google OAuth Client ID Override) */}
              <div className="rounded-md border border-slate-200 bg-slate-50/70">
                <button
                  type="button"
                  data-testid="advanced-dev-settings-toggle"
                  aria-expanded={showAdvancedDev}
                  onClick={() => setShowAdvancedDev((prev) => !prev)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-semibold text-slate-700 hover:text-slate-950"
                >
                  <span>Advanced Developer Settings (Optional OAuth Client ID Override)</span>
                  {showAdvancedDev ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                  )}
                </button>

                {showAdvancedDev && (
                  <div className="border-t border-slate-200 bg-white px-4 py-4 space-y-3 rounded-b-md">
                    <p className="text-[11px] leading-relaxed text-slate-600">
                      F.U.B.A.R. comes pre-configured with a shared Google OAuth 2.0 Client ID using
                      the <code className="font-mono text-slate-800">drive.file</code> scope. Leave
                      this blank unless you are self-hosting your own Google Cloud OAuth client.
                    </p>
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor="settings-client-id"
                          className="block text-xs font-semibold text-slate-800"
                        >
                          Google OAuth 2.0 Web Client ID (Optional Override)
                        </label>
                        {clientIdInput.trim() !== '' && (
                          <button
                            type="button"
                            onClick={() => setClientIdInput('')}
                            className="text-[11px] font-semibold text-accent-700 hover:text-accent-900 underline underline-offset-2"
                          >
                            Reset to built-in default
                          </button>
                        )}
                      </div>
                      <input
                        id="settings-client-id"
                        type="text"
                        value={clientIdInput}
                        onChange={(e) => setClientIdInput(e.target.value)}
                        placeholder="Using built-in shared Client ID"
                        className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-accent-700 focus:outline-none"
                      />
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        Authorised JavaScript origin for custom self-hosted deployments:{' '}
                        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-800">
                          {origin}
                        </code>
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={async () => {
                    const effectiveModel =
                      normalizeModelId(customModelInput) ||
                      normalizeModelId(selectedModelInput) ||
                      DEFAULT_GEMINI_MODEL;
                    await onSaveCredentialsAndLocale({
                      googleClientId: clientIdInput.trim(),
                      geminiApiKey: geminiKeyInput.trim(),
                      geminiModel: effectiveModel,
                      spellingLocale: localeInput,
                      includeBritishBanter: banterInput,
                    });
                    setSelectedModelInput(effectiveModel);
                    setCustomModelInput('');
                    setLocalMsg(`Settings saved (model: ${effectiveModel}).`);
                  }}
                  className="inline-flex items-center gap-2 rounded-md bg-accent-700 px-4 py-2 text-xs font-semibold text-white hover:bg-accent-800 disabled:opacity-50"
                >
                  {isBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Save &amp; Verify Settings</span>
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={async () => {
                    await onRecheckPermissions();
                    setLocalMsg('Drive permission and Gemini connectivity check completed.');
                  }}
                  className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Re-run Drive Permission Check</span>
                </button>

                {!isSandbox && connectionStatus.driveAuthState === 'passed' && (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sign Out Google</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <WritingVoicePromptModal
        open={voicePromptOpen}
        onClose={() => setVoicePromptOpen(false)}
      />

      <GeminiApiKeyGuideModal
        open={geminiGuideOpen}
        onClose={() => setGeminiGuideOpen(false)}
      />
    </div>
  );
}
