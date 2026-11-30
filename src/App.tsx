import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import type {
  ApplicationRecord,
  AppSettings,
  AuditResult,
  CareerNoteEntry,
  ConnectionStatus,
  DriveFile,
  ExportedDocsResult,
  GeminiModelOption,
  JobInput,
  MainView,
  ParsedSourceDocument,
  QuestionResponse,
  SpellingLocale,
  TailoredOutput,
  WorkflowStep,
  WorkspaceFolders,
} from './types';
import {
  getDefaultGoogleClientId,
  loadApplicationHistory,
  loadPickedFileIds,
  loadSettings,
  saveActiveCvFileIds,
  saveActiveNotesFileIds,
  saveActiveWritingFileIds,
  saveApplicationRecord,
  saveGeminiApiKey,
  saveGeminiModel,
  saveGoogleClientId,
  saveIncludeBritishBanter,
  savePickedFileIds,
  saveRootFolderName,
  saveSpellingLocale,
  saveWorkspaceFolders,
} from './utils/storage';
import {
  buildApplicationFolderName,
  formatDefaultDate,
  validateJobInput,
} from './utils/folderName';
import { formatCareerNotesAppend } from './utils/docFormatter';
import { DEFAULT_GEMINI_MODEL, normalizeModelId } from './utils/geminiModels';
import {
  getCanonicalLegalPath,
  resolveLegalPage,
  type LegalPage,
} from './utils/legalRoutes';
import type { ProcessMode, ProcessTrackerState } from './utils/processProgress';
import {
  BLOCKED_FETCH_MESSAGE,
  detectJobSourceFromUrl,
  isCommonlyBlockedJobBoard,
  sanitizeHttpUrl,
} from './utils/jobUrl';
import { extractDriveFolderId, FUBAR_ROOT_FOLDER_NAME } from './utils/driveFolderId';
import {
  attemptSilentGoogleAuth,
  requestGoogleAccessToken,
  signOutGoogle,
  validateDriveToken,
} from './services/googleAuth';
import {
  deleteDriveFile,
  detectExistingWorkspaceFolders,
  DriveFolderAccessError,
  exportTailoredDocsToDrive,
  findFubarRootFolders,
  getDriveFileMetadata,
  listFolderFiles,
  manualRelinkWorkspaceFolders,
  readCareerNotesDoc,
  readDriveSourceDocument,
  selectBestFubarRootFolder,
  setupWorkspaceFolders,
  updateCareerNotesDoc,
  uploadFileToFolder,
} from './services/googleDrive';
import {
  CAREER_NOTES_PICKER_MIME_TYPES,
  mergeUniqueDriveFiles,
  openGoogleDriveFilePicker,
  openGoogleDriveFolderPicker,
  selectPrimaryCareerNotesDoc,
} from './services/googlePicker';
import {
  fetchAvailableGeminiModels,
  fetchJobDetailsFromUrl,
  generateTailoredApplication,
  runFactAndGapAudit,
  verifyGeminiApiKey,
  type ModelCompletionInfo,
} from './services/geminiService';
import {
  createSandboxExportResult,
  generateSandboxTailoredOutput,
  runSandboxAudit,
  SANDBOX_CV_FILES,
  SANDBOX_FOLDERS,
  SANDBOX_GEMINI_MODELS,
  SANDBOX_INITIAL_CAREER_NOTES,
  SANDBOX_NOTES_FILES,
  SANDBOX_SAMPLE_JOB,
  SANDBOX_USER,
  SANDBOX_WRITING_FILES,
} from './services/sandboxWorkspace';
import { TopBar } from './components/TopBar';
import { ConnectionWizard } from './components/ConnectionWizard';
import { FolderOnboarding } from './components/FolderOnboarding';
import { WorkspaceSidebar } from './components/WorkspaceSidebar';
import { JobDetailsStep, type UrlFetchStatus } from './components/JobDetailsStep';
import { AuditGateStep } from './components/AuditGateStep';
import { GeneratedOutputStep } from './components/GeneratedOutputStep';
import { DriveVaultView } from './components/DriveVaultView';
import { CareerNotesView } from './components/CareerNotesView';
import { SettingsModal, type ManualRelinkPayload } from './components/SettingsModal';
import { WhatIsFubarModal } from './components/WhatIsFubarModal';
import { LegalDocumentView } from './components/LegalDocumentView';
import { ConfirmDialog } from './components/ConfirmDialog';

type Stage = 'wizard' | 'folder_onboarding' | 'workspace';

interface PendingConfirmation {
  title: string;
  description: string;
  items?: string[];
  confirmLabel: string;
  destructive?: boolean;
  action: () => Promise<void>;
}

const INITIAL_CONNECTION_STATUS: ConnectionStatus = {
  oauthClientIdState: 'checking',
  oauthClientIdDetail: 'Checking environment variables and local storage...',
  driveAuthState: 'checking',
  driveAuthDetail: 'Checking cached OAuth session and Google Identity Services...',
  driveUser: null,
  grantedScopes: [],
  hasRequiredScopes: false,
  geminiState: 'checking',
  geminiDetail: `Checking Gemini API key and discovering available models (${DEFAULT_GEMINI_MODEL})...`,
  activeGeminiModel: DEFAULT_GEMINI_MODEL,
  availableGeminiModels: [],
  foldersState: 'checking',
  foldersDetail: 'Waiting for Google Drive connection...',
};

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>(
    INITIAL_CONNECTION_STATUS
  );
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>('wizard');
  const [isSandbox, setIsSandbox] = useState(false);
  const [legalPage, setLegalPage] = useState<LegalPage>(() =>
    resolveLegalPage(window.location.pathname)
  );

  const [activeView, setActiveView] = useState<MainView>('studio');
  const [workflowStep, setWorkflowStep] = useState<WorkflowStep>('job_details');

  // Drive Vault state
  const [cvFiles, setCvFiles] = useState<DriveFile[]>([]);
  const [writingFiles, setWritingFiles] = useState<DriveFile[]>([]);
  const [notesFiles, setNotesFiles] = useState<DriveFile[]>([]);
  const [scannedFubarFolders, setScannedFubarFolders] = useState<DriveFile[]>([]);
  const [careerNotesContent, setCareerNotesContent] = useState('');
  const [applicationHistory, setApplicationHistory] = useState<ApplicationRecord[]>(() =>
    loadApplicationHistory()
  );

  // Job Application Workflow state
  const [jobInput, setJobInput] = useState<JobInput>({
    jobTitle: '',
    date: formatDefaultDate(),
    jobSource: '',
    jobUrl: '',
    jobDescription: '',
  });
  const [jobErrors, setJobErrors] = useState<Record<string, string>>({});
  const [isFetchingUrl, setIsFetchingUrl] = useState(false);
  const [urlFetchStatus, setUrlFetchStatus] = useState<UrlFetchStatus | null>(null);
  const [auditResult, setAuditResult] = useState<AuditResult | null>(null);
  const [questionResponses, setQuestionResponses] = useState<Record<string, QuestionResponse>>({});
  const [tailoredOutput, setTailoredOutput] = useState<TailoredOutput | null>(null);
  const [exportedDocs, setExportedDocs] = useState<ExportedDocsResult | null>(null);

  // UI feedback & loading states
  const [isCheckingStartup, setIsCheckingStartup] = useState(true);
  const [isSigningInGoogle, setIsSigningInGoogle] = useState(false);
  const [isTestingGemini, setIsTestingGemini] = useState(false);
  const [isRefreshingModels, setIsRefreshingModels] = useState(false);
  const [isSettingUpFolders, setIsSettingUpFolders] = useState(false);
  const [isScanningFolders, setIsScanningFolders] = useState(false);
  const [isOpeningPicker, setIsOpeningPicker] = useState(false);
  const [pickingFilesBucket, setPickingFilesBucket] = useState<'cv' | 'writing' | 'notes' | null>(
    null
  );
  const [isRefreshingDrive, setIsRefreshingDrive] = useState(false);
  const [isUploadingCv, setIsUploadingCv] = useState(false);
  const [isUploadingWriting, setIsUploadingWriting] = useState(false);
  const [isUploadingNotes, setIsUploadingNotes] = useState(false);
  const [isLoadingNotes, setIsLoadingNotes] = useState(false);
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [isAuditing, setIsAuditing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [processTracker, setProcessTracker] = useState<ProcessTrackerState | null>(null);

  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [whatIsFubarOpen, setWhatIsFubarOpen] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);
  const [isConfirmBusy, setIsConfirmBusy] = useState(false);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const stageTimersRef = useRef<number[]>([]);
  const hasInitializedAppRef = useRef(false);

  const clearStageTimers = useCallback(() => {
    for (const id of stageTimersRef.current) {
      window.clearTimeout(id);
    }
    stageTimersRef.current = [];
  }, []);

  useEffect(() => clearStageTimers, [clearStageTimers]);

  const startProcessTracker = useCallback(
    (mode: ProcessMode, options?: { folderName?: string; modelName?: string }) => {
      clearStageTimers();
      const now = Date.now();
      setProcessTracker({
        mode,
        activeStageIndex: 0,
        isCompleted: false,
        startedAt: now,
        stageStartedAt: now,
        folderName: options?.folderName,
        modelName: options?.modelName,
      });
    },
    [clearStageTimers]
  );

  const advanceProcessStage = useCallback((stageIndex: number) => {
    setProcessTracker((prev) => {
      if (!prev || prev.isCompleted) return prev;
      if (stageIndex <= prev.activeStageIndex) return prev;
      return {
        ...prev,
        activeStageIndex: stageIndex,
        stageStartedAt: Date.now(),
      };
    });
  }, []);

  const scheduleSubStages = useCallback(
    (steps: Array<{ stageIndex: number; delayMs: number }>) => {
      clearStageTimers();
      for (const step of steps) {
        const timerId = window.setTimeout(() => {
          advanceProcessStage(step.stageIndex);
        }, step.delayMs);
        stageTimersRef.current.push(timerId);
      }
    },
    [advanceProcessStage, clearStageTimers]
  );

  const finishProcessTracker = useCallback(
    async (finalStageIndex: number, pauseMs = 420) => {
      clearStageTimers();
      setProcessTracker((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          activeStageIndex: finalStageIndex,
          isCompleted: true,
          stageStartedAt: Date.now(),
        };
      });
      await new Promise((r) => window.setTimeout(r, pauseMs));
    },
    [clearStageTimers]
  );

  const hydrateDriveFolderData = useCallback(
    async (token: string, folders: WorkspaceFolders) => {
      setIsRefreshingDrive(true);
      setIsLoadingNotes(true);
      try {
        const [
          listedCv,
          listedWriting,
          listedNotes,
          primaryNotesMeta,
          notesText,
          matchingFubarDirs,
        ] = await Promise.all([
          listFolderFiles(token, folders.cvFolderId),
          listFolderFiles(token, folders.writingFolderId),
          listFolderFiles(token, folders.notesFolderId).catch(() => []),
          getDriveFileMetadata(token, folders.careerNotesDocId),
          readCareerNotesDoc(token, folders.careerNotesDocId).catch(() => ''),
          findFubarRootFolders(token).catch(() => []),
        ]);

        const hydrateRememberedPicked = async (
          bucket: 'cv' | 'writing' | 'notes',
          listed: DriveFile[]
        ): Promise<DriveFile[]> => {
          const rememberedIds = loadPickedFileIds(bucket);
          if (rememberedIds.length === 0) return listed;
          const listedIds = new Set(listed.map((f) => f.id));
          const missingIds = rememberedIds.filter((id) => !listedIds.has(id));
          if (missingIds.length === 0) return listed;

          const fetched = await Promise.all(
            missingIds.map((id) => getDriveFileMetadata(token, id))
          );
          const validExtras = fetched.filter(
            (meta): meta is DriveFile =>
              Boolean(meta && meta.mimeType !== 'application/vnd.google-apps.folder')
          );

          // Prune any remembered IDs that were trashed or revoked so future refreshes stay fast
          const survivingIds = [
            ...rememberedIds.filter((id) => listedIds.has(id)),
            ...validExtras.map((f) => f.id),
          ];
          if (survivingIds.length !== rememberedIds.length) {
            savePickedFileIds(bucket, survivingIds);
          }

          return mergeUniqueDriveFiles(listed, validExtras);
        };

        const baseNotesList = primaryNotesMeta
          ? mergeUniqueDriveFiles([primaryNotesMeta], listedNotes)
          : listedNotes;

        const [allCv, allWriting, allNotes] = await Promise.all([
          hydrateRememberedPicked('cv', listedCv),
          hydrateRememberedPicked('writing', listedWriting),
          hydrateRememberedPicked('notes', baseNotesList),
        ]);

        const syncedFolders: WorkspaceFolders = primaryNotesMeta
          ? {
              ...folders,
              careerNotesDocName: primaryNotesMeta.name || folders.careerNotesDocName,
              careerNotesDocLink:
                primaryNotesMeta.webViewLink ||
                folders.careerNotesDocLink ||
                `https://docs.google.com/document/d/${primaryNotesMeta.id}/edit`,
            }
          : folders;

        setCvFiles(allCv);
        setWritingFiles(allWriting);
        setNotesFiles(allNotes);
        setCareerNotesContent(notesText);
        setScannedFubarFolders(matchingFubarDirs);

        setSettings((prev) => {
          const validCvIds = prev.activeCvFileIds.filter((id) =>
            allCv.some((f) => f.id === id)
          );
          const nextCvIds =
            validCvIds.length > 0 ? validCvIds : allCv.map((f) => f.id);

          const validWritingIds = prev.activeWritingFileIds.filter((id) =>
            allWriting.some((f) => f.id === id)
          );
          const nextWritingIds =
            validWritingIds.length > 0 ? validWritingIds : allWriting.map((f) => f.id);

          const validNotesIds = prev.activeNotesFileIds.filter((id) =>
            allNotes.some((f) => f.id === id)
          );
          const nextNotesIds = Array.from(
            new Set([
              ...(validNotesIds.length > 0 ? validNotesIds : allNotes.map((f) => f.id)),
              ...(allNotes.some((f) => f.id === syncedFolders.careerNotesDocId)
                ? [syncedFolders.careerNotesDocId]
                : []),
            ])
          );

          saveActiveCvFileIds(nextCvIds);
          saveActiveWritingFileIds(nextWritingIds);
          saveActiveNotesFileIds(nextNotesIds);
          saveWorkspaceFolders(syncedFolders);
          return {
            ...prev,
            folders: syncedFolders,
            rootFolderName: syncedFolders.rootFolderName,
            activeCvFileIds: nextCvIds,
            activeWritingFileIds: nextWritingIds,
            activeNotesFileIds: nextNotesIds,
          };
        });
      } finally {
        setIsRefreshingDrive(false);
        setIsLoadingNotes(false);
      }
    },
    []
  );

  const handleSelectGeminiModel = useCallback((modelId: string) => {
    const effectiveModel = normalizeModelId(modelId) || DEFAULT_GEMINI_MODEL;
    saveGeminiModel(effectiveModel);
    setSettings((prev) => ({ ...prev, geminiModel: effectiveModel }));
    setConnectionStatus((prev) => ({
      ...prev,
      activeGeminiModel: effectiveModel,
      geminiDetail:
        prev.geminiState === 'passed'
          ? prev.availableGeminiModels.length > 0
            ? `Key verified via /v1beta/models · ${prev.availableGeminiModels.length} text model(s) available · Selected: ${effectiveModel}`
            : `Selected model: ${effectiveModel}`
          : prev.geminiDetail,
    }));
  }, []);

  const handleModelResolved = useCallback((info: ModelCompletionInfo) => {
    if (info.discoveredModels && info.discoveredModels.length > 0) {
      setConnectionStatus((prev) => ({
        ...prev,
        availableGeminiModels: info.discoveredModels ?? prev.availableGeminiModels,
      }));
    }
    if (info.usedFallback) {
      setSuccessBanner(
        `${info.requestedModel} was temporarily unavailable — completed automatically with ${info.modelUsed}.`
      );
    }
  }, []);

  const enterSandboxPreview = useCallback(() => {
    const activeModel = normalizeModelId(settingsRef.current.geminiModel) || DEFAULT_GEMINI_MODEL;
    setIsSandbox(true);
    setErrorBanner(null);
    setSuccessBanner(null);
    setConnectionStatus({
      oauthClientIdState: 'passed',
      oauthClientIdDetail: 'Local Preview mode active',
      driveAuthState: 'passed',
      driveAuthDetail: 'Preview account connected (sample virtual Drive)',
      driveUser: SANDBOX_USER,
      grantedScopes: ['https://www.googleapis.com/auth/drive.file'],
      hasRequiredScopes: true,
      geminiState: 'passed',
      geminiDetail: `Local Preview tailoring engine ready (${activeModel})`,
      activeGeminiModel: activeModel,
      availableGeminiModels: SANDBOX_GEMINI_MODELS,
      foldersState: 'passed',
      foldersDetail: `Linked to ${FUBAR_ROOT_FOLDER_NAME} (sample folders)`,
    });
    setSettings((prev) => ({
      ...prev,
      rootFolderName: SANDBOX_FOLDERS.rootFolderName,
      folders: SANDBOX_FOLDERS,
      activeCvFileIds: SANDBOX_CV_FILES.map((f) => f.id),
      activeWritingFileIds: SANDBOX_WRITING_FILES.map((f) => f.id),
      activeNotesFileIds: SANDBOX_NOTES_FILES.map((f) => f.id),
    }));
    setCvFiles(SANDBOX_CV_FILES);
    setWritingFiles(SANDBOX_WRITING_FILES);
    setNotesFiles(SANDBOX_NOTES_FILES);
    setScannedFubarFolders([]);
    setCareerNotesContent(SANDBOX_INITIAL_CAREER_NOTES);
    setStage('workspace');
    setActiveView('studio');
    setWorkflowStep('job_details');
    setIsCheckingStartup(false);
  }, []);

  /**
   * Automatic Startup Access Check (Section 1):
   * 1. Check OAuth Client ID (env or localStorage).
   * 2. Attempt silent GIS acquisition (`prompt: ''`) or validate cached token against `drive/v3/about?fields=user` + required scopes.
   * 3. Validate Gemini API key purely via `GET /v1beta/models` (no live inference call so temporary 503 spikes never block startup).
   * 4. If both valid, detect existing Root Folder + subfolders automatically without creating duplicates.
   */
  const runStartupAccessCheck = useCallback(
    async (overrideSettings?: Partial<AppSettings>, existingToken?: string | null) => {
      setIsCheckingStartup(true);
      setErrorBanner(null);

      const current = { ...settingsRef.current, ...overrideSettings };
      const clientId = current.googleClientId.trim() || getDefaultGoogleClientId();
      const geminiKey = current.geminiApiKey.trim();
      const targetModel = normalizeModelId(current.geminiModel) || DEFAULT_GEMINI_MODEL;

      const nextStatus: ConnectionStatus = {
        oauthClientIdState: 'passed',
        oauthClientIdDetail: `Ready (${clientId.slice(0, 18)}...)`,
        driveAuthState: 'checking',
        driveAuthDetail: 'Checking existing Google Drive authorisation...',
        driveUser: null,
        grantedScopes: [],
        hasRequiredScopes: false,
        geminiState: geminiKey ? 'checking' : 'action_required',
        geminiDetail: geminiKey
          ? 'Validating key and fetching available models via /v1beta/models...'
          : 'Not set. Paste a free or paid Gemini API key from Google AI Studio.',
        activeGeminiModel: targetModel,
        availableGeminiModels: [],
        foldersState: 'action_required',
        foldersDetail: 'Waiting for Google Drive and Gemini verification.',
      };
      setConnectionStatus(nextStatus);

      // Run Drive silent check and Gemini verification concurrently
      const drivePromise = (async () => {
        if (existingToken) {
          const validation = await validateDriveToken(existingToken);
          if (validation.valid && validation.hasRequiredScopes) {
            return { token: existingToken, valid: true, validation };
          }
        }
        const silent = await attemptSilentGoogleAuth(clientId);
        if (silent) {
          return {
            token: silent.accessToken,
            valid: silent.validation.valid && silent.validation.hasRequiredScopes,
            validation: silent.validation,
          };
        }
        return { token: null, valid: false, validation: null };
      })();

      const geminiPromise = geminiKey
        ? verifyGeminiApiKey(geminiKey, targetModel)
        : Promise.resolve({
            valid: false,
            detail: 'Not set. Paste a free Gemini API key from aistudio.google.com/apikey.',
            resolvedModel: targetModel,
            availableModels: [] as GeminiModelOption[],
          });

      const [driveRes, geminiRes] = await Promise.all([drivePromise, geminiPromise]);

      if (driveRes.token && driveRes.validation) {
        setAccessToken(driveRes.token);
        nextStatus.driveUser = driveRes.validation.user;
        nextStatus.grantedScopes = driveRes.validation.grantedScopes;
        nextStatus.hasRequiredScopes = driveRes.validation.hasRequiredScopes;
        if (driveRes.valid) {
          nextStatus.driveAuthState = 'passed';
          nextStatus.driveAuthDetail = `Signed in as ${driveRes.validation.user?.emailAddress} with drive.file.`;
        } else {
          nextStatus.driveAuthState = 'action_required';
          nextStatus.driveAuthDetail =
            driveRes.validation.error ||
            'Please grant Google Drive (drive.file) permission.';
        }
      } else {
        nextStatus.driveAuthState = 'action_required';
        nextStatus.driveAuthDetail =
          'No active session found. Click "Sign in with Google" to grant Drive access.';
      }

      nextStatus.geminiState = geminiRes.valid ? 'passed' : geminiKey ? 'error' : 'action_required';
      nextStatus.geminiDetail = geminiRes.detail;
      nextStatus.activeGeminiModel = geminiRes.resolvedModel || targetModel;
      nextStatus.availableGeminiModels = geminiRes.availableModels;

      if (geminiRes.valid && geminiRes.resolvedModel && geminiRes.resolvedModel !== targetModel) {
        saveGeminiModel(geminiRes.resolvedModel);
        setSettings((prev) => ({ ...prev, geminiModel: geminiRes.resolvedModel }));
      }

      // Step 3: Immediately discover existing `FUBAR-Jobs` on Drive as soon as Google Drive is signed in
      if (driveRes.valid && driveRes.token) {
        nextStatus.foldersState = 'checking';
        nextStatus.foldersDetail = `Scanning Google Drive for "${FUBAR_ROOT_FOLDER_NAME}" and subfolders...`;
        setConnectionStatus({ ...nextStatus });

        try {
          const detected = await detectExistingWorkspaceFolders(driveRes.token, current.folders);
          if (detected) {
            saveRootFolderName(FUBAR_ROOT_FOLDER_NAME);
            saveWorkspaceFolders(detected.folders);
            setScannedFubarFolders(detected.matchingRoots);
            nextStatus.foldersState = 'passed';
            nextStatus.foldersDetail = `Reconnected automatically to "${detected.folders.rootFolderName}" (Current CV, Writing Examples, Career Notes).`;
            setConnectionStatus({ ...nextStatus });
            await hydrateDriveFolderData(driveRes.token, detected.folders);
            setStage(geminiRes.valid ? 'workspace' : 'wizard');
          } else {
            setScannedFubarFolders([]);
            nextStatus.foldersState = 'action_required';
            nextStatus.foldersDetail = `No existing "${FUBAR_ROOT_FOLDER_NAME}" folder found in Drive yet. Initialise it in one click on the next step.`;
            setConnectionStatus({ ...nextStatus });
            setStage(geminiRes.valid ? 'folder_onboarding' : 'wizard');
          }
        } catch (err) {
          nextStatus.foldersState = 'error';
          nextStatus.foldersDetail =
            err instanceof Error ? err.message : 'Unable to inspect Drive folders.';
          setConnectionStatus({ ...nextStatus });
          setStage(geminiRes.valid ? 'folder_onboarding' : 'wizard');
        }
      } else {
        nextStatus.foldersState = 'action_required';
        nextStatus.foldersDetail = `Will auto-discover "${FUBAR_ROOT_FOLDER_NAME}" in Drive once you sign in with Google.`;
        setConnectionStatus({ ...nextStatus });
        setStage('wizard');
      }

      setIsCheckingStartup(false);
    },
    [hydrateDriveFolderData]
  );

  // Sync /Privacy and /TOS routes with browser back/forward history
  useEffect(() => {
    const onPopState = () => {
      setLegalPage(resolveLegalPage(window.location.pathname));
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Keep page title aligned with current view
  useEffect(() => {
    if (legalPage === 'privacy') {
      document.title = 'Privacy Policy — F.U.B.A.R.';
    } else if (legalPage === 'tos') {
      document.title = 'Terms of Service — F.U.B.A.R.';
    } else {
      document.title = 'F.U.B.A.R. — Formatted Uniquely to Beat Automated Recruiters';
    }
  }, [legalPage]);

  const navigateToLegalPage = useCallback((target: LegalPage) => {
    const nextPath = target ? getCanonicalLegalPath(target) : '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setLegalPage(target);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  // Trigger startup check or ?autostart=1 preview when on main app (never blocks direct /Privacy or /TOS visits)
  useEffect(() => {
    if (legalPage !== null) return;
    if (hasInitializedAppRef.current) return;
    hasInitializedAppRef.current = true;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      enterSandboxPreview();
      return;
    }
    void runStartupAccessCheck();
  }, [legalPage, enterSandboxPreview, runStartupAccessCheck]);

  // Reset viewport scroll to top on step/view/stage transitions so primary actions stay above the fold
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [stage, activeView, workflowStep]);

  const handleSignInGoogle = async (clientIdOverride?: string) => {
    const clientId =
      (clientIdOverride ?? settingsRef.current.googleClientId).trim() ||
      getDefaultGoogleClientId();
    setIsSigningInGoogle(true);
    setErrorBanner(null);
    try {
      const tokenRes = await requestGoogleAccessToken(clientId, {
        silent: false,
        forceConsent: true,
      });
      const validation = await validateDriveToken(tokenRes.accessToken, tokenRes.scope);
      if (!validation.valid) {
        throw new Error(validation.error || 'Token validation against Google Drive failed.');
      }
      if (!validation.hasRequiredScopes) {
        throw new Error(
          `Please allow Google Drive access (drive.file) on the Google sign-in screen so F.U.B.A.R. can create and manage your ${FUBAR_ROOT_FOLDER_NAME} folder.`
        );
      }

      setAccessToken(tokenRes.accessToken);
      setIsSandbox(false);
      await runStartupAccessCheck({ googleClientId: clientId }, tokenRes.accessToken);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setIsSigningInGoogle(false);
    }
  };

  const handleSaveAndVerifyGemini = async (apiKey: string) => {
    setIsTestingGemini(true);
    setErrorBanner(null);
    try {
      saveGeminiApiKey(apiKey);
      const preferredModel = normalizeModelId(settingsRef.current.geminiModel) || DEFAULT_GEMINI_MODEL;
      setSettings((prev) => ({ ...prev, geminiApiKey: apiKey }));
      const check = await verifyGeminiApiKey(apiKey, preferredModel);
      if (check.valid && check.resolvedModel && check.resolvedModel !== preferredModel) {
        saveGeminiModel(check.resolvedModel);
        setSettings((prev) => ({ ...prev, geminiModel: check.resolvedModel }));
      }
      setConnectionStatus((prev) => ({
        ...prev,
        geminiState: check.valid ? 'passed' : 'error',
        geminiDetail: check.detail,
        activeGeminiModel: check.resolvedModel || preferredModel,
        availableGeminiModels: check.availableModels,
      }));
      if (!check.valid) {
        setErrorBanner(check.detail);
        return;
      }
      if (accessToken && connectionStatus.driveAuthState === 'passed') {
        await runStartupAccessCheck(
          { geminiApiKey: apiKey, geminiModel: check.resolvedModel || preferredModel },
          accessToken
        );
      }
    } finally {
      setIsTestingGemini(false);
    }
  };

  const handleRefreshGeminiModels = async (apiKeyOverride?: string) => {
    setErrorBanner(null);
    if (isSandbox) {
      setConnectionStatus((prev) => ({
        ...prev,
        availableGeminiModels: SANDBOX_GEMINI_MODELS,
      }));
      return;
    }

    const effectiveKey = (apiKeyOverride ?? settingsRef.current.geminiApiKey).trim();
    if (!effectiveKey) {
      setErrorBanner('Enter a Gemini API key first to fetch available models from /v1beta/models.');
      return;
    }

    setIsRefreshingModels(true);
    try {
      const models = await fetchAvailableGeminiModels(effectiveKey);
      setConnectionStatus((prev) => ({
        ...prev,
        availableGeminiModels: models,
      }));
      setSuccessBanner(`Loaded ${models.length} Gemini model(s) from /v1beta/models.`);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Unable to fetch Gemini models from /v1beta/models.'
      );
    } finally {
      setIsRefreshingModels(false);
    }
  };

  const handleInitializeOrLinkFubarFolders = async (
    existingRootId?: string
  ): Promise<string> => {
    setErrorBanner(null);
    setSuccessBanner(null);
    saveRootFolderName(FUBAR_ROOT_FOLDER_NAME);

    if (isSandbox) {
      const updatedFolders: WorkspaceFolders = {
        ...SANDBOX_FOLDERS,
        rootFolderId: existingRootId || SANDBOX_FOLDERS.rootFolderId,
        rootFolderName: FUBAR_ROOT_FOLDER_NAME,
      };
      setSettings((prev) => ({
        ...prev,
        rootFolderName: FUBAR_ROOT_FOLDER_NAME,
        folders: updatedFolders,
      }));
      const msg = `Linked to ${FUBAR_ROOT_FOLDER_NAME} (Local Preview).`;
      setSuccessBanner(msg);
      return msg;
    }

    if (!accessToken) {
      const msg = 'Please sign in with Google Drive first.';
      setErrorBanner(msg);
      throw new Error(msg);
    }

    setIsSettingUpFolders(true);
    try {
      const folders = await setupWorkspaceFolders(accessToken, existingRootId);
      saveWorkspaceFolders(folders);
      setConnectionStatus((prev) => ({
        ...prev,
        foldersState: 'passed',
        foldersDetail: `Linked to "${folders.rootFolderName}" (Current CV, Writing Examples, Career Notes).`,
      }));
      await hydrateDriveFolderData(accessToken, folders);
      const msg = `Connected to "${folders.rootFolderName}" and verified Current CV, Writing Examples, and Career Notes.`;
      setSuccessBanner(msg);
      return msg;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : `Failed to initialise or verify "${FUBAR_ROOT_FOLDER_NAME}" in Google Drive.`;
      setErrorBanner(msg);
      throw new Error(msg);
    } finally {
      setIsSettingUpFolders(false);
    }
  };

  const handleRescanFubarFolders = async (): Promise<string> => {
    setErrorBanner(null);
    setSuccessBanner(null);

    if (isSandbox) {
      const simulatedMatches: DriveFile[] = [
        {
          id: SANDBOX_FOLDERS.rootFolderId,
          name: FUBAR_ROOT_FOLDER_NAME,
          mimeType: 'application/vnd.google-apps.folder',
          modifiedTime: '2026-11-28T10:15:00.000Z',
        },
      ];
      setScannedFubarFolders(simulatedMatches);
      return `Scanned preview Drive: linked to ${FUBAR_ROOT_FOLDER_NAME} (1 folder found).`;
    }

    if (!accessToken) {
      throw new Error('Sign in with Google Drive first to scan for FUBAR-Jobs.');
    }

    setIsScanningFolders(true);
    try {
      const rawMatches = await findFubarRootFolders(accessToken);

      if (rawMatches.length === 0) {
        setScannedFubarFolders([]);
        const created = await setupWorkspaceFolders(accessToken);
        saveRootFolderName(FUBAR_ROOT_FOLDER_NAME);
        saveWorkspaceFolders(created);
        setConnectionStatus((prev) => ({
          ...prev,
          foldersState: 'passed',
          foldersDetail: `Created and linked "${created.rootFolderName}" (Current CV, Writing Examples, Career Notes).`,
        }));
        await hydrateDriveFolderData(accessToken, created);
        const msg = `No existing "${FUBAR_ROOT_FOLDER_NAME}" folder was found, so a fresh one was created, verified, and linked.`;
        setSuccessBanner(msg);
        return msg;
      }

      const { best, ranked } = await selectBestFubarRootFolder(accessToken, rawMatches);
      setScannedFubarFolders(ranked);

      const targetRoot = best ?? ranked[0];
      const rebound = await setupWorkspaceFolders(accessToken, targetRoot.id);
      saveRootFolderName(FUBAR_ROOT_FOLDER_NAME);
      saveWorkspaceFolders(rebound);
      setConnectionStatus((prev) => ({
        ...prev,
        foldersState: 'passed',
        foldersDetail: `Reconnected to "${rebound.rootFolderName}" (Current CV, Writing Examples, Career Notes).`,
      }));
      await hydrateDriveFolderData(accessToken, rebound);

      if (ranked.length === 1) {
        const msg = `Found "${rebound.rootFolderName}" in Drive, verified its marker, and rebound Current CV, Writing Examples, and Career Notes.`;
        setSuccessBanner(msg);
        return msg;
      }

      const msg = `Found ${ranked.length} folders named "${FUBAR_ROOT_FOLDER_NAME}" and bound to the verified vault automatically. You can switch to another folder below if needed.`;
      setSuccessBanner(msg);
      return msg;
    } finally {
      setIsScanningFolders(false);
    }
  };

  const handleSelectFolderWithPicker = async (): Promise<string | null> => {
    setErrorBanner(null);
    setSuccessBanner(null);

    if (isSandbox) {
      setIsOpeningPicker(true);
      try {
        await new Promise((r) => window.setTimeout(r, 180));
        const pickedId = 'sandbox-picker-fubar-jobs';
        const updatedFolders: WorkspaceFolders = {
          ...SANDBOX_FOLDERS,
          rootFolderId: pickedId,
          rootFolderName: FUBAR_ROOT_FOLDER_NAME,
          rootFolderLink: `https://drive.google.com/drive/folders/${pickedId}`,
        };
        setSettings((prev) => ({
          ...prev,
          rootFolderName: FUBAR_ROOT_FOLDER_NAME,
          folders: updatedFolders,
        }));
        const msg = `Selected "${FUBAR_ROOT_FOLDER_NAME}" via Google Picker (Local Preview) — access granted and subfolders refreshed.`;
        setSuccessBanner(msg);
        return msg;
      } finally {
        setIsOpeningPicker(false);
      }
    }

    if (!accessToken) {
      throw new Error('Sign in with Google Drive first to open Google Picker.');
    }

    setIsOpeningPicker(true);
    try {
      const picked = await openGoogleDriveFolderPicker({
        accessToken,
        clientId: settingsRef.current.googleClientId,
        title: `Choose your ${FUBAR_ROOT_FOLDER_NAME} Folder from Google Drive`,
      });
      if (!picked) {
        return null;
      }

      setIsSettingUpFolders(true);
      const bound = await setupWorkspaceFolders(accessToken, picked.id);
      saveRootFolderName(bound.rootFolderName || FUBAR_ROOT_FOLDER_NAME);
      saveWorkspaceFolders(bound);
      setScannedFubarFolders([]);
      setConnectionStatus((prev) => ({
        ...prev,
        foldersState: 'passed',
        foldersDetail: `Linked to "${bound.rootFolderName}" via Google Picker (Current CV, Writing Examples, Career Notes).`,
      }));
      await hydrateDriveFolderData(accessToken, bound);
      const msg = `Selected "${bound.rootFolderName}" via Google Picker — granted drive.file access and refreshed Current CV, Writing Examples, and Career Notes.`;
      setSuccessBanner(msg);
      return msg;
    } finally {
      setIsOpeningPicker(false);
      setIsSettingUpFolders(false);
    }
  };

  const handleManualRelinkFolders = async (payload: ManualRelinkPayload): Promise<string> => {
    setErrorBanner(null);
    setSuccessBanner(null);

    if (isSandbox) {
      const parsedId = extractDriveFolderId(payload.rootFolderInput);
      if (!parsedId) {
        throw new Error(
          'Enter a valid Google Drive folder URL (e.g. https://drive.google.com/drive/folders/...) or Folder ID.'
        );
      }
      if (/restricted|403|404/i.test(parsedId)) {
        throw new DriveFolderAccessError(
          `Unable to access the "${FUBAR_ROOT_FOLDER_NAME}" Google Drive folder (HTTP 404). Because F.U.B.A.R. uses Google's privacy-first drive.file scope, folders created manually in Drive must be authorised once via Google Picker.`,
          404
        );
      }
      const updatedFolders: WorkspaceFolders = {
        ...SANDBOX_FOLDERS,
        rootFolderId: parsedId,
        rootFolderLink: `https://drive.google.com/drive/folders/${parsedId}`,
      };
      setSettings((prev) => ({
        ...prev,
        rootFolderName: FUBAR_ROOT_FOLDER_NAME,
        folders: updatedFolders,
      }));
      return `Preview workspace manually bound to folder ID ${parsedId}.`;
    }

    if (!accessToken) {
      throw new Error('Sign in with Google Drive first to manually relink folders.');
    }

    setIsSettingUpFolders(true);
    try {
      const bound = await manualRelinkWorkspaceFolders(accessToken, payload);
      saveRootFolderName(bound.rootFolderName || FUBAR_ROOT_FOLDER_NAME);
      saveWorkspaceFolders(bound);
      setConnectionStatus((prev) => ({
        ...prev,
        foldersState: 'passed',
        foldersDetail: `Manually linked to "${bound.rootFolderName}" (Current CV, Writing Examples, Career Notes).`,
      }));
      await hydrateDriveFolderData(accessToken, bound);
      const msg = `Manually linked "${bound.rootFolderName}" and refreshed Current CV, Writing Examples, and Career Notes.`;
      setSuccessBanner(msg);
      return msg;
    } finally {
      setIsSettingUpFolders(false);
    }
  };

  const handleUploadFiles = async (files: FileList, bucket: 'cv' | 'writing' | 'notes') => {
    setErrorBanner(null);
    const list = Array.from(files);
    if (list.length === 0) return;

    const bucketLabel =
      bucket === 'cv'
        ? 'Current CV'
        : bucket === 'writing'
          ? 'Writing Examples'
          : 'Career Notes';

    if (bucket === 'cv') setIsUploadingCv(true);
    else if (bucket === 'writing') setIsUploadingWriting(true);
    else setIsUploadingNotes(true);

    try {
      if (isSandbox) {
        const added: DriveFile[] = [];
        for (const f of list) {
          const text = f.name.toLowerCase().endsWith('.pdf')
            ? `Uploaded PDF file: ${f.name}`
            : await f.text().catch(() => `Uploaded document: ${f.name}`);
          added.push({
            id: `sandbox-upload-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: f.name,
            mimeType: f.type || 'application/octet-stream',
            size: String(f.size),
            modifiedTime: new Date().toISOString(),
            localContent: text,
          });
        }
        if (bucket === 'cv') {
          setCvFiles((prev) => [...added, ...prev]);
          setSettings((prev) => ({
            ...prev,
            activeCvFileIds: [...prev.activeCvFileIds, ...added.map((a) => a.id)],
          }));
        } else if (bucket === 'writing') {
          setWritingFiles((prev) => [...added, ...prev]);
          setSettings((prev) => ({
            ...prev,
            activeWritingFileIds: [...prev.activeWritingFileIds, ...added.map((a) => a.id)],
          }));
        } else {
          setNotesFiles((prev) => mergeUniqueDriveFiles(prev, added));
          setSettings((prev) => ({
            ...prev,
            activeNotesFileIds: Array.from(
              new Set([...prev.activeNotesFileIds, ...added.map((a) => a.id)])
            ),
          }));
        }
        setSuccessBanner(`Added ${added.length} file(s) to ${bucketLabel}.`);
        return;
      }

      if (!accessToken || !settings.folders) {
        throw new Error('Google Drive workspace folders are not linked.');
      }

      const targetFolderId =
        bucket === 'cv'
          ? settings.folders.cvFolderId
          : bucket === 'writing'
            ? settings.folders.writingFolderId
            : settings.folders.notesFolderId;

      const uploaded: DriveFile[] = [];
      for (const file of list) {
        const res = await uploadFileToFolder(accessToken, targetFolderId, file);
        uploaded.push(res);
      }

      if (bucket === 'cv') {
        setCvFiles((prev) => [...uploaded, ...prev]);
        setSettings((prev) => {
          const next = Array.from(new Set([...prev.activeCvFileIds, ...uploaded.map((u) => u.id)]));
          saveActiveCvFileIds(next);
          return { ...prev, activeCvFileIds: next };
        });
      } else if (bucket === 'writing') {
        setWritingFiles((prev) => [...uploaded, ...prev]);
        setSettings((prev) => {
          const next = Array.from(
            new Set([...prev.activeWritingFileIds, ...uploaded.map((u) => u.id)])
          );
          saveActiveWritingFileIds(next);
          return { ...prev, activeWritingFileIds: next };
        });
      } else {
        setNotesFiles((prev) => mergeUniqueDriveFiles(prev, uploaded));
        setSettings((prev) => {
          const next = Array.from(
            new Set([...prev.activeNotesFileIds, ...uploaded.map((u) => u.id)])
          );
          saveActiveNotesFileIds(next);
          return { ...prev, activeNotesFileIds: next };
        });
      }
      setSuccessBanner(`Uploaded ${uploaded.length} file(s) to Google Drive (${bucketLabel}).`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'File upload failed.');
    } finally {
      if (bucket === 'cv') setIsUploadingCv(false);
      else if (bucket === 'writing') setIsUploadingWriting(false);
      else setIsUploadingNotes(false);
    }
  };

  const handlePickFilesFromDrive = async (
    bucket: 'cv' | 'writing' | 'notes'
  ): Promise<string | null> => {
    setErrorBanner(null);
    setSuccessBanner(null);
    const bucketLabel =
      bucket === 'cv'
        ? 'Current CV'
        : bucket === 'writing'
          ? 'Writing Examples'
          : 'Career Notes';

    if (isSandbox) {
      setPickingFilesBucket(bucket);
      try {
        await new Promise((r) => window.setTimeout(r, 180));
        const pickedFile: DriveFile =
          bucket === 'cv'
            ? {
                id: `sandbox-picked-cv-${Date.now()}`,
                name: 'Existing_Master_CV_2026.pdf',
                mimeType: 'application/pdf',
                size: '218400',
                modifiedTime: new Date().toISOString(),
                localContent:
                  'Pre-existing CV authorised via Google Picker (Local Preview).',
              }
            : bucket === 'writing'
              ? {
                  id: `sandbox-picked-writing-${Date.now()}`,
                  name: 'Existing_Cover_Letter_Sample.docx',
                  mimeType:
                    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                  size: '38912',
                  modifiedTime: new Date().toISOString(),
                  localContent:
                    'Pre-existing writing sample authorised via Google Picker (Local Preview).',
                }
              : {
                  id: `sandbox-picked-notes-${Date.now()}`,
                  name: 'Verified Career Notes (Existing)',
                  mimeType: 'application/vnd.google-apps.document',
                  modifiedTime: new Date().toISOString(),
                  webViewLink: 'https://docs.google.com',
                  localContent:
                    'Verified Career Notes\n- Led £1.2M hybrid cloud migration across 6 UK sites in 2025.',
                };

        if (bucket === 'cv') {
          setCvFiles((prev) => mergeUniqueDriveFiles([pickedFile], prev));
          setSettings((prev) => ({
            ...prev,
            activeCvFileIds: Array.from(new Set([...prev.activeCvFileIds, pickedFile.id])),
          }));
        } else if (bucket === 'writing') {
          setWritingFiles((prev) => mergeUniqueDriveFiles([pickedFile], prev));
          setSettings((prev) => ({
            ...prev,
            activeWritingFileIds: Array.from(
              new Set([...prev.activeWritingFileIds, pickedFile.id])
            ),
          }));
        } else {
          setNotesFiles((prev) => mergeUniqueDriveFiles([pickedFile], prev));
          setSettings((prev) => ({
            ...prev,
            folders: prev.folders
              ? {
                  ...prev.folders,
                  careerNotesDocId: pickedFile.id,
                  careerNotesDocName: pickedFile.name,
                  careerNotesDocLink: pickedFile.webViewLink || prev.folders.careerNotesDocLink,
                }
              : prev.folders,
            activeNotesFileIds: Array.from(new Set([...prev.activeNotesFileIds, pickedFile.id])),
          }));
          if (pickedFile.localContent) {
            setCareerNotesContent(pickedFile.localContent);
          }
        }

        const msg = `Authorised "${pickedFile.name}" via Google Picker (Local Preview) and activated it in ${bucketLabel}.`;
        setSuccessBanner(msg);
        return msg;
      } finally {
        setPickingFilesBucket(null);
      }
    }

    if (!accessToken || !settingsRef.current.folders) {
      const msg = 'Sign in with Google Drive and link your FUBAR-Jobs folders first.';
      setErrorBanner(msg);
      throw new Error(msg);
    }

    const folders = settingsRef.current.folders;
    const targetFolderId =
      bucket === 'cv'
        ? folders.cvFolderId
        : bucket === 'writing'
          ? folders.writingFolderId
          : folders.notesFolderId;
    const targetFolderName =
      bucket === 'cv'
        ? folders.cvFolderName
        : bucket === 'writing'
          ? folders.writingFolderName
          : folders.notesFolderName;

    setPickingFilesBucket(bucket);
    try {
      const picked = await openGoogleDriveFilePicker({
        accessToken,
        clientId: settingsRef.current.googleClientId,
        parentFolderId: targetFolderId,
        parentFolderLabel: targetFolderName,
        mimeTypes: bucket === 'notes' ? CAREER_NOTES_PICKER_MIME_TYPES : undefined,
        title: `Pick Existing ${bucketLabel} Files from Google Drive`,
      });

      if (picked.length === 0) {
        return null;
      }

      // Fetch fresh Drive metadata for each newly authorized file and re-list the subfolder
      const [listedInFolder, pickedMetaList] = await Promise.all([
        listFolderFiles(accessToken, targetFolderId).catch(() => []),
        Promise.all(
          picked.map(async (item): Promise<DriveFile> => {
            const meta = await getDriveFileMetadata(accessToken, item.id);
            if (meta) return meta;
            return {
              id: item.id,
              name: item.name,
              mimeType: item.mimeType,
              size: item.sizeBytes !== undefined ? String(item.sizeBytes) : undefined,
              webViewLink: item.url,
              modifiedTime: new Date().toISOString(),
            };
          })
        ),
      ]);

      const newlyPickedIds = pickedMetaList.map((f) => f.id);
      const updatedPickedIds = Array.from(
        new Set([...loadPickedFileIds(bucket), ...newlyPickedIds])
      );
      savePickedFileIds(bucket, updatedPickedIds);

      if (bucket === 'cv') {
        setCvFiles((prev) =>
          mergeUniqueDriveFiles(listedInFolder, mergeUniqueDriveFiles(pickedMetaList, prev))
        );
        setSettings((prev) => {
          const next = Array.from(new Set([...prev.activeCvFileIds, ...newlyPickedIds]));
          saveActiveCvFileIds(next);
          return { ...prev, activeCvFileIds: next };
        });
      } else if (bucket === 'writing') {
        setWritingFiles((prev) =>
          mergeUniqueDriveFiles(listedInFolder, mergeUniqueDriveFiles(pickedMetaList, prev))
        );
        setSettings((prev) => {
          const next = Array.from(new Set([...prev.activeWritingFileIds, ...newlyPickedIds]));
          saveActiveWritingFileIds(next);
          return { ...prev, activeWritingFileIds: next };
        });
      } else {
        const primaryNotesDoc = selectPrimaryCareerNotesDoc(pickedMetaList);
        let updatedFolders = folders;

        if (primaryNotesDoc) {
          updatedFolders = {
            ...folders,
            careerNotesDocId: primaryNotesDoc.id,
            careerNotesDocName: primaryNotesDoc.name,
            careerNotesDocLink:
              primaryNotesDoc.webViewLink ||
              `https://docs.google.com/document/d/${primaryNotesDoc.id}/edit`,
          };
          saveWorkspaceFolders(updatedFolders);

          // Immediately load the newly bound Verified Career Notes document contents
          setIsLoadingNotes(true);
          try {
            const loadedText = await readCareerNotesDoc(
              accessToken,
              primaryNotesDoc.id,
              primaryNotesDoc.mimeType
            );
            setCareerNotesContent(loadedText);
          } finally {
            setIsLoadingNotes(false);
          }
        }

        setNotesFiles((prev) =>
          mergeUniqueDriveFiles(
            primaryNotesDoc ? [primaryNotesDoc] : [],
            mergeUniqueDriveFiles(listedInFolder, mergeUniqueDriveFiles(pickedMetaList, prev))
          )
        );
        setSettings((prev) => {
          const next = Array.from(
            new Set([
              ...prev.activeNotesFileIds,
              ...newlyPickedIds,
              updatedFolders.careerNotesDocId,
            ])
          );
          saveActiveNotesFileIds(next);
          return {
            ...prev,
            folders: updatedFolders,
            activeNotesFileIds: next,
          };
        });

        const msg = primaryNotesDoc
          ? `Linked "${primaryNotesDoc.name}" as your active Verified Career Notes document and loaded its contents (${pickedMetaList.length} file(s) authorised).`
          : `Granted Drive access to ${pickedMetaList.length} file(s) in Career Notes and activated them for Fact & Gap Audits.`;
        setSuccessBanner(msg);
        return msg;
      }

      const msg = `Granted Drive access to ${pickedMetaList.length} file(s) in ${bucketLabel} and activated them.`;
      setSuccessBanner(msg);
      return msg;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to pick files via Google Picker.';
      setErrorBanner(msg);
      throw new Error(msg);
    } finally {
      setPickingFilesBucket(null);
    }
  };

  const handleToggleFile = (fileId: string, bucket: 'cv' | 'writing' | 'notes') => {
    setSettings((prev) => {
      if (bucket === 'cv') {
        const next = prev.activeCvFileIds.includes(fileId)
          ? prev.activeCvFileIds.filter((id) => id !== fileId)
          : [...prev.activeCvFileIds, fileId];
        saveActiveCvFileIds(next);
        return { ...prev, activeCvFileIds: next };
      }
      if (bucket === 'writing') {
        const next = prev.activeWritingFileIds.includes(fileId)
          ? prev.activeWritingFileIds.filter((id) => id !== fileId)
          : [...prev.activeWritingFileIds, fileId];
        saveActiveWritingFileIds(next);
        return { ...prev, activeWritingFileIds: next };
      }
      if (fileId === prev.folders?.careerNotesDocId) {
        return prev;
      }
      const next = prev.activeNotesFileIds.includes(fileId)
        ? prev.activeNotesFileIds.filter((id) => id !== fileId)
        : [...prev.activeNotesFileIds, fileId];
      saveActiveNotesFileIds(next);
      return { ...prev, activeNotesFileIds: next };
    });
  };

  // Explicit user confirmation before removing a file from Google Drive
  const handleRequestDeleteFile = (file: DriveFile, bucket: 'cv' | 'writing' | 'notes') => {
    setPendingConfirm({
      title: `Remove "${file.name}" from Google Drive?`,
      description: isSandbox
        ? 'This removes the sample file from your local preview folder.'
        : 'This moves the file to your Google Drive Trash and removes it from active generation.',
      items: [file.name],
      confirmLabel: 'Move to Trash',
      destructive: true,
      action: async () => {
        if (!isSandbox && accessToken) {
          await deleteDriveFile(accessToken, file.id);
        }
        savePickedFileIds(
          bucket,
          loadPickedFileIds(bucket).filter((id) => id !== file.id)
        );
        if (bucket === 'cv') {
          setCvFiles((prev) => prev.filter((f) => f.id !== file.id));
          setSettings((prev) => {
            const next = prev.activeCvFileIds.filter((id) => id !== file.id);
            saveActiveCvFileIds(next);
            return { ...prev, activeCvFileIds: next };
          });
        } else if (bucket === 'writing') {
          setWritingFiles((prev) => prev.filter((f) => f.id !== file.id));
          setSettings((prev) => {
            const next = prev.activeWritingFileIds.filter((id) => id !== file.id);
            saveActiveWritingFileIds(next);
            return { ...prev, activeWritingFileIds: next };
          });
        } else {
          setNotesFiles((prev) => prev.filter((f) => f.id !== file.id));
          setSettings((prev) => {
            const next = prev.activeNotesFileIds.filter((id) => id !== file.id);
            saveActiveNotesFileIds(next);
            return { ...prev, activeNotesFileIds: next };
          });
        }
        setSuccessBanner(`Removed "${file.name}".`);
      },
    });
  };

  // Explicit user confirmation before overwriting Verified Career Notes manually
  const handleRequestSaveCareerNotes = (nextNotes: string) => {
    const primaryNotesFile = notesFiles.find(
      (f) => f.id === settings.folders?.careerNotesDocId
    );
    setPendingConfirm({
      title: 'Update Verified Career Notes in Google Drive?',
      description: `Your edits will replace the current contents of "${
        settings.folders?.careerNotesDocName || 'Verified Career Notes'
      }" inside your Career Notes folder.`,
      confirmLabel: 'Save Changes',
      destructive: false,
      action: async () => {
        setIsSavingNotes(true);
        try {
          if (!isSandbox && accessToken && settings.folders) {
            await updateCareerNotesDoc(
              accessToken,
              settings.folders.careerNotesDocId,
              nextNotes,
              primaryNotesFile?.mimeType
            );
          }
          setCareerNotesContent(nextNotes);
          setSuccessBanner('Saved edits to Verified Career Notes.');
        } finally {
          setIsSavingNotes(false);
        }
      },
    });
  };

  const handleConfirmExecute = async () => {
    if (!pendingConfirm) return;
    setIsConfirmBusy(true);
    setErrorBanner(null);
    try {
      await pendingConfirm.action();
      setPendingConfirm(null);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Action failed.');
      setPendingConfirm(null);
    } finally {
      setIsConfirmBusy(false);
    }
  };

  // Optional smart import of Job Title & Job Description from a Job Posting URL
  const handleFetchJobUrl = async (rawUrl: string) => {
    const validUrl = sanitizeHttpUrl(rawUrl);
    if (!validUrl) return;

    setIsFetchingUrl(true);
    setUrlFetchStatus(null);
    setErrorBanner(null);

    const detectedSource = detectJobSourceFromUrl(validUrl);
    if (detectedSource) {
      setJobInput((prev) => ({
        ...prev,
        jobUrl: validUrl,
        jobSource: prev.jobSource.trim() ? prev.jobSource : detectedSource,
      }));
    }

    try {
      if (isSandbox) {
        await new Promise((r) => setTimeout(r, 250));
        if (isCommonlyBlockedJobBoard(validUrl)) {
          setUrlFetchStatus({ kind: 'info', message: BLOCKED_FETCH_MESSAGE });
          return;
        }
        setJobInput((prev) => ({
          ...prev,
          jobUrl: validUrl,
          jobTitle: prev.jobTitle.trim() ? prev.jobTitle : SANDBOX_SAMPLE_JOB.jobTitle,
          jobSource: prev.jobSource.trim()
            ? prev.jobSource
            : detectedSource || SANDBOX_SAMPLE_JOB.jobSource,
          jobDescription: SANDBOX_SAMPLE_JOB.jobDescription,
        }));
        setJobErrors({});
        setUrlFetchStatus({
          kind: 'success',
          message:
            'Imported sample job details from the URL. Please review before running the audit.',
        });
        return;
      }

      if (!settings.geminiApiKey) {
        setUrlFetchStatus({ kind: 'info', message: BLOCKED_FETCH_MESSAGE });
        return;
      }

      const result = await fetchJobDetailsFromUrl(settings.geminiApiKey, {
        url: validUrl,
        model: settings.geminiModel,
        availableModels: connectionStatus.availableGeminiModels,
      });

      if (result.ok) {
        setJobInput((prev) => ({
          ...prev,
          jobUrl: validUrl,
          jobTitle: result.jobTitle ? result.jobTitle : prev.jobTitle,
          jobSource: prev.jobSource.trim()
            ? prev.jobSource
            : detectedSource || prev.jobSource,
          jobDescription: result.jobDescription || prev.jobDescription,
        }));
        setJobErrors({});
        setUrlFetchStatus({ kind: 'success', message: result.message });
      } else {
        setUrlFetchStatus({ kind: 'info', message: result.message });
      }
    } catch {
      setUrlFetchStatus({ kind: 'info', message: BLOCKED_FETCH_MESSAGE });
    } finally {
      setIsFetchingUrl(false);
    }
  };

  // Step A -> Step B: Run Pre-Generation Fact & Gap Audit
  const handleRunAudit = async () => {
    const validationErrors = validateJobInput(jobInput);
    setJobErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    const activeCvs = cvFiles.filter((f) => settings.activeCvFileIds.includes(f.id));
    if (activeCvs.length === 0) {
      setErrorBanner('Select or upload at least one active master CV file before auditing.');
      return;
    }

    setErrorBanner(null);
    setSuccessBanner(null);
    setIsAuditing(true);
    startProcessTracker('audit', { modelName: settings.geminiModel });
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });

    const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

    try {
      let result: AuditResult;
      if (isSandbox) {
        // Stage 0: Connecting to Google Drive -> Stage 1..4 stepped cleanly for live visual breakdown
        await wait(340);
        advanceProcessStage(1);
        await wait(360);
        advanceProcessStage(2);
        await wait(380);
        advanceProcessStage(3);
        await wait(420);
        advanceProcessStage(4);
        await wait(400);
        result = runSandboxAudit(jobInput, careerNotesContent, settings.geminiModel);
      } else {
        if (!accessToken || !settings.geminiApiKey || !settings.folders) {
          throw new Error('Google Drive or Gemini API connection is missing.');
        }

        // Stage 0: Connecting to Google Drive (fetching active files & all active Career Notes files)
        const primaryNotesFile = notesFiles.find(
          (f) => f.id === settings.folders!.careerNotesDocId
        );
        const extraActiveNotesFiles = notesFiles.filter(
          (f) =>
            settings.activeNotesFileIds.includes(f.id) &&
            f.id !== settings.folders!.careerNotesDocId
        );

        const cvReadsPromise = Promise.all(
          activeCvs.map((f) => readDriveSourceDocument(accessToken, f))
        );
        const notesReadPromise = readCareerNotesDoc(
          accessToken,
          settings.folders.careerNotesDocId,
          primaryNotesFile?.mimeType
        ).catch(() => careerNotesContent);
        const extraNotesReadsPromise = Promise.all(
          extraActiveNotesFiles.map((f) => readDriveSourceDocument(accessToken, f))
        );

        // Stage 1: Reading Current CV & Career Notes (parsing document structure & verified history)
        await wait(160);
        advanceProcessStage(1);
        const [parsedCvs, freshNotes, parsedExtraNotes] = await Promise.all([
          cvReadsPromise,
          notesReadPromise,
          extraNotesReadsPromise,
        ]);
        setCareerNotesContent(freshNotes);

        // Stage 2 -> 3 -> 4: Reading Target Job Description -> Auditing Timeline -> Comparing Documents & Keywords
        advanceProcessStage(2);
        scheduleSubStages([
          { stageIndex: 3, delayMs: 1900 },
          { stageIndex: 4, delayMs: 4200 },
        ]);

        result = await runFactAndGapAudit(settings.geminiApiKey, {
          model: settings.geminiModel,
          availableModels: connectionStatus.availableGeminiModels,
          cvDocs: parsedCvs,
          careerNotesText: freshNotes,
          careerNotesDocs: parsedExtraNotes,
          jobInput,
          spellingLocale: settings.spellingLocale,
          onModelResolved: handleModelResolved,
        });

        // Ensure every remaining stage ticks visibly before snapping to 100%
        clearStageTimers();
        advanceProcessStage(3);
        await wait(160);
        advanceProcessStage(4);
        await wait(180);
      }

      await finishProcessTracker(4, 420);

      setAuditResult(result);
      const initialResponses: Record<string, QuestionResponse> = {};
      for (const q of result.questions) {
        initialResponses[q.id] = { questionId: q.id, answer: '', skipped: false };
      }
      setQuestionResponses(initialResponses);
      setTailoredOutput(null);
      setExportedDocs(null);
      setWorkflowStep('audit_gate');
    } catch (err) {
      clearStageTimers();
      setErrorBanner(
        err instanceof Error
          ? err.message
          : 'Fact & Gap Audit failed. Please check your connection and retry.'
      );
    } finally {
      clearStageTimers();
      setIsAuditing(false);
      setProcessTracker(null);
    }
  };

  // Step B -> Step C: Persist Confirmed Clarifications to Verified Career Notes, Generate Tailored Output, Export Google Docs
  const handleGenerateAndExport = async () => {
    if (!auditResult || !settings.folders) return;
    setErrorBanner(null);
    setSuccessBanner(null);
    setIsGenerating(true);

    const folderName = buildApplicationFolderName(
      jobInput.jobTitle,
      jobInput.date,
      jobInput.jobSource
    );
    startProcessTracker('generate', { folderName, modelName: settings.geminiModel });
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });

    const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

    const todayStamp = new Date().toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    const confirmedAnswers: CareerNoteEntry[] = [];
    const skippedQuestions: Array<{ title: string; question: string }> = [];

    for (const q of auditResult.questions) {
      const resp = questionResponses[q.id];
      if (resp && !resp.skipped && resp.answer.trim().length > 0) {
        confirmedAnswers.push({
          questionTitle: q.title,
          question: q.question,
          answer: resp.answer.trim(),
          category: q.category,
          recordedAt: todayStamp,
          jobContext: folderName,
        });
      } else {
        skippedQuestions.push({ title: q.title, question: q.question });
      }
    }

    try {
      // 1. Append confirmed clarifications into Verified Career Notes
      const primaryNotesFile = notesFiles.find(
        (f) => f.id === settings.folders?.careerNotesDocId
      );
      let updatedNotes = careerNotesContent;
      if (confirmedAnswers.length > 0) {
        updatedNotes = formatCareerNotesAppend(confirmedAnswers, careerNotesContent, folderName);
        if (!isSandbox && accessToken) {
          await updateCareerNotesDoc(
            accessToken,
            settings.folders.careerNotesDocId,
            updatedNotes,
            primaryNotesFile?.mimeType
          );
        }
        setCareerNotesContent(updatedNotes);
      }

      // 2. Generate Tailored CV, Cover Letter, and Honesty Report
      let output: TailoredOutput;
      let exportRes: ExportedDocsResult;

      if (isSandbox) {
        await wait(340);
        advanceProcessStage(1);
        await wait(380);
        advanceProcessStage(2);
        await wait(420);
        advanceProcessStage(3);
        await wait(420);
        advanceProcessStage(4);
        await wait(380);
        output = generateSandboxTailoredOutput({
          jobInput,
          confirmedAnswers,
          skippedQuestions,
          initialCompatibility: auditResult.compatibility,
          spellingLocale: settings.spellingLocale,
          modelUsed: settings.geminiModel,
        });
        exportRes = createSandboxExportResult(folderName, jobInput.jobTitle, jobInput.jobUrl);
      } else {
        if (!accessToken || !settings.geminiApiKey) {
          throw new Error('Google Drive or Gemini API connection is missing.');
        }

        // Stage 0: Analysing Writing Examples, Career Notes, & source CV files from Drive
        const activeCvs = cvFiles.filter((f) => settings.activeCvFileIds.includes(f.id));
        const activeWriting = writingFiles.filter((f) =>
          settings.activeWritingFileIds.includes(f.id)
        );
        const extraActiveNotesFiles = notesFiles.filter(
          (f) =>
            settings.activeNotesFileIds.includes(f.id) &&
            f.id !== settings.folders?.careerNotesDocId
        );

        const [parsedCvs, parsedWriting, parsedExtraNotes]: [
          ParsedSourceDocument[],
          ParsedSourceDocument[],
          ParsedSourceDocument[],
        ] = await Promise.all([
          Promise.all(activeCvs.map((f) => readDriveSourceDocument(accessToken, f))),
          Promise.all(activeWriting.map((f) => readDriveSourceDocument(accessToken, f))),
          Promise.all(extraActiveNotesFiles.map((f) => readDriveSourceDocument(accessToken, f))),
        ]);

        // Stage 1 -> 2 -> 3: Mapping ATS Keywords -> Drafting Tailored CV -> Writing Human Cover Letter
        advanceProcessStage(1);
        scheduleSubStages([
          { stageIndex: 2, delayMs: 2200 },
          { stageIndex: 3, delayMs: 4800 },
        ]);

        output = await generateTailoredApplication(settings.geminiApiKey, {
          model: settings.geminiModel,
          availableModels: connectionStatus.availableGeminiModels,
          cvDocs: parsedCvs,
          writingExampleDocs: parsedWriting,
          careerNotesText: updatedNotes,
          careerNotesDocs: parsedExtraNotes,
          confirmedAnswers,
          skippedQuestions,
          initialCompatibility: auditResult.compatibility,
          jobInput,
          spellingLocale: settings.spellingLocale,
          onModelResolved: handleModelResolved,
        });

        clearStageTimers();
        advanceProcessStage(2);
        await wait(140);
        advanceProcessStage(3);
        await wait(140);

        // Stage 4: Saving Editable Google Docs inside `{job_title}-{date}-{job_source}`
        advanceProcessStage(4);
        exportRes = await exportTailoredDocsToDrive(
          accessToken,
          settings.folders.rootFolderId,
          folderName,
          jobInput.jobTitle,
          output.cv,
          output.coverLetter,
          {
            date: jobInput.date,
            jobSource: jobInput.jobSource,
            jobUrl: jobInput.jobUrl,
            compatibility: output.compatibility,
            initialCompatibilityScore: auditResult.compatibility.score,
          }
        );
      }

      await finishProcessTracker(4, 420);

      setTailoredOutput(output);
      setExportedDocs(exportRes);

      const nextHistory = saveApplicationRecord({
        id: exportRes.folderId,
        folderName: exportRes.folderName,
        jobTitle: jobInput.jobTitle.trim(),
        date: jobInput.date.trim(),
        jobSource: jobInput.jobSource.trim(),
        jobUrl: exportRes.jobUrl,
        createdAt: new Date().toISOString(),
        cvDocLink: exportRes.cvDocLink,
        coverLetterDocLink: exportRes.coverLetterDocLink,
        detailsDocLink: exportRes.detailsDocLink,
        folderLink: exportRes.folderLink,
      });
      setApplicationHistory(nextHistory);
      setWorkflowStep('generated_output');

      const modelSuffix = output.completedByModel
        ? output.fallbackFromModel
          ? ` Completed with ${output.completedByModel} (automatic fallback from ${output.fallbackFromModel}).`
          : ` Completed with ${output.completedByModel}.`
        : '';

      if (confirmedAnswers.length > 0) {
        setSuccessBanner(
          `Appended ${confirmedAnswers.length} verified clarification(s) to Verified Career Notes and exported "${exportRes.cvDocName}" and "${exportRes.coverLetterDocName}".${modelSuffix}`
        );
      } else {
        setSuccessBanner(
          `Exported "${exportRes.cvDocName}" and "${exportRes.coverLetterDocName}" inside "${exportRes.folderName}".${modelSuffix}`
        );
      }
    } catch (err) {
      clearStageTimers();
      setErrorBanner(
        err instanceof Error
          ? err.message
          : 'Generation or Google Docs export failed. Please retry.'
      );
    } finally {
      clearStageTimers();
      setIsGenerating(false);
      setProcessTracker(null);
    }
  };

  const handleToggleBritishBanter = (enabled: boolean) => {
    saveIncludeBritishBanter(enabled);
    setSettings((prev) => ({ ...prev, includeBritishBanter: enabled }));
  };

  const handleSaveCredentialsAndLocale = async (payload: {
    googleClientId: string;
    geminiApiKey: string;
    geminiModel: string;
    spellingLocale: SpellingLocale;
    includeBritishBanter: boolean;
  }) => {
    const effectiveModel = normalizeModelId(payload.geminiModel) || DEFAULT_GEMINI_MODEL;
    const effectiveClientId = payload.googleClientId.trim() || getDefaultGoogleClientId();

    saveGoogleClientId(payload.googleClientId);
    saveGeminiApiKey(payload.geminiApiKey);
    saveGeminiModel(effectiveModel);
    saveSpellingLocale(payload.spellingLocale);
    saveIncludeBritishBanter(payload.includeBritishBanter);

    setSettings((prev) => ({
      ...prev,
      googleClientId: effectiveClientId,
      geminiApiKey: payload.geminiApiKey,
      geminiModel: effectiveModel,
      spellingLocale: payload.spellingLocale,
      includeBritishBanter: payload.includeBritishBanter,
    }));

    if (isSandbox) {
      setConnectionStatus((prev) => ({
        ...prev,
        activeGeminiModel: effectiveModel,
        geminiDetail: `Local Preview tailoring engine ready (${effectiveModel})`,
      }));
      setSuccessBanner(`Settings saved. Active Gemini model set to ${effectiveModel}.`);
      return;
    }

    await runStartupAccessCheck(
      {
        googleClientId: effectiveClientId,
        geminiApiKey: payload.geminiApiKey,
        geminiModel: effectiveModel,
        spellingLocale: payload.spellingLocale,
      },
      accessToken
    );
  };

  const handleSignOut = () => {
    signOutGoogle(accessToken);
    setAccessToken(null);
    setIsSandbox(false);
    setStage('wizard');
    setSettingsOpen(false);
    void runStartupAccessCheck(undefined, null);
  };

  const handleStartNewApplication = () => {
    setJobInput({
      jobTitle: '',
      date: formatDefaultDate(),
      jobSource: '',
      jobUrl: '',
      jobDescription: '',
    });
    setJobErrors({});
    setUrlFetchStatus(null);
    setAuditResult(null);
    setQuestionResponses({});
    setTailoredOutput(null);
    setExportedDocs(null);
    setWorkflowStep('job_details');
    setActiveView('studio');
    setSuccessBanner(null);
    setErrorBanner(null);
  };

  if (legalPage !== null) {
    return <LegalDocumentView page={legalPage} onNavigate={navigateToLegalPage} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <TopBar
        activeView={activeView}
        onSelectView={(view) => {
          setActiveView(view);
          setErrorBanner(null);
        }}
        onOpenWhatIsFubar={() => setWhatIsFubarOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        showWorkspaceNav={stage === 'workspace'}
        connectionStatus={connectionStatus}
        selectedGeminiModel={settings.geminiModel}
        onSelectGeminiModel={handleSelectGeminiModel}
        isSandbox={isSandbox}
        onExitSandbox={() => {
          setIsSandbox(false);
          setStage('wizard');
          void runStartupAccessCheck();
        }}
      />

      {/* Global Feedback Banners (Workspace stage) */}
      {stage === 'workspace' && (errorBanner || successBanner) && (
        <div className="mx-auto w-full max-w-[1440px] px-4 pt-5 sm:px-6 lg:px-8">
          {errorBanner && (
            <div
              role="alert"
              className="flex items-start justify-between gap-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                <p>{errorBanner}</p>
              </div>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                aria-label="Dismiss error message"
                className="rounded p-1 text-red-700 hover:bg-red-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {successBanner && (
            <div
              role="status"
              className="flex items-start justify-between gap-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950"
            >
              <div className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <p>{successBanner}</p>
              </div>
              <button
                type="button"
                onClick={() => setSuccessBanner(null)}
                aria-label="Dismiss notification"
                className="rounded p-1 text-emerald-800 hover:bg-emerald-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Stage 1: Startup Check & Connection Wizard */}
      {stage === 'wizard' && (
        <ConnectionWizard
          connectionStatus={connectionStatus}
          initialGeminiKey={settings.geminiApiKey}
          selectedGeminiModel={settings.geminiModel}
          isCheckingStartup={isCheckingStartup}
          isSigningInGoogle={isSigningInGoogle}
          isTestingGemini={isTestingGemini}
          errorBanner={errorBanner}
          onSignInGoogle={() => handleSignInGoogle()}
          onSaveAndVerifyGemini={handleSaveAndVerifyGemini}
          onSelectGeminiModel={handleSelectGeminiModel}
          onRecheckAll={() => runStartupAccessCheck(undefined, accessToken)}
          onContinueToFolders={() =>
            setStage(settings.folders ? 'workspace' : 'folder_onboarding')
          }
          onStartSandboxPreview={enterSandboxPreview}
        />
      )}

      {/* Stage 2: Drive Folder Onboarding */}
      {stage === 'folder_onboarding' && (
        <FolderOnboarding
          folders={settings.folders}
          cvFiles={cvFiles}
          writingFiles={writingFiles}
          activeCvIds={settings.activeCvFileIds}
          activeWritingIds={settings.activeWritingFileIds}
          isSettingUpFolders={isSettingUpFolders}
          isUploadingCv={isUploadingCv}
          isUploadingWriting={isUploadingWriting}
          isPickingCv={pickingFilesBucket === 'cv'}
          isPickingWriting={pickingFilesBucket === 'writing'}
          errorBanner={errorBanner}
          onInitializeFubarFolders={async () => {
            try {
              await handleInitializeOrLinkFubarFolders();
            } catch {
              // Error banner already updated in handler
            }
          }}
          onUploadCvFiles={(files) => handleUploadFiles(files, 'cv')}
          onUploadWritingFiles={(files) => handleUploadFiles(files, 'writing')}
          onPickCvFromDrive={async () => {
            try {
              await handlePickFilesFromDrive('cv');
            } catch {
              // Error banner already updated in handler
            }
          }}
          onPickWritingFromDrive={async () => {
            try {
              await handlePickFilesFromDrive('writing');
            } catch {
              // Error banner already updated in handler
            }
          }}
          onToggleCvFile={(id) => handleToggleFile(id, 'cv')}
          onToggleWritingFile={(id) => handleToggleFile(id, 'writing')}
          onFinishOnboarding={() => {
            setStage('workspace');
            setActiveView('studio');
          }}
        />
      )}

      {/* Stage 3: Full Workspace */}
      {stage === 'workspace' && settings.folders && (
        <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-8 px-4 py-8 sm:px-6 lg:flex-row lg:px-8">
          <WorkspaceSidebar
            activeView={activeView}
            workflowStep={workflowStep}
            hasAuditResult={Boolean(auditResult)}
            hasGeneratedOutput={Boolean(tailoredOutput)}
            folders={settings.folders}
            activeCvCount={settings.activeCvFileIds.length}
            totalCvCount={cvFiles.length}
            activeWritingCount={settings.activeWritingFileIds.length}
            totalWritingCount={writingFiles.length}
            spellingLocale={settings.spellingLocale}
            onSelectStep={(step) => setWorkflowStep(step)}
            onSelectView={(view) => setActiveView(view)}
          />

          <main className="min-w-0 flex-1 max-w-5xl">
            {activeView === 'studio' && workflowStep === 'job_details' && (
              <JobDetailsStep
                jobInput={jobInput}
                errors={jobErrors}
                folders={settings.folders}
                activeCvCount={settings.activeCvFileIds.length}
                activeWritingCount={settings.activeWritingFileIds.length}
                isAuditing={isAuditing}
                processTracker={processTracker}
                includeBritishBanter={settings.includeBritishBanter}
                isFetchingUrl={isFetchingUrl}
                urlFetchStatus={urlFetchStatus}
                isSandbox={isSandbox}
                onChangeJobInput={(next) => {
                  if ((next.jobUrl ?? '') !== (jobInput.jobUrl ?? '')) {
                    setUrlFetchStatus(null);
                  }
                  setJobInput(next);
                  setJobErrors({});
                }}
                onFetchJobUrl={handleFetchJobUrl}
                onSubmitAudit={() => void handleRunAudit()}
                onLoadSampleJob={
                  isSandbox
                    ? () => {
                        setJobInput(SANDBOX_SAMPLE_JOB);
                        setJobErrors({});
                        setUrlFetchStatus(null);
                      }
                    : undefined
                }
                onOpenVault={() => setActiveView('vault')}
              />
            )}

            {activeView === 'studio' && workflowStep === 'audit_gate' && auditResult && (
              <AuditGateStep
                auditResult={auditResult}
                responses={questionResponses}
                isGenerating={isGenerating}
                processTracker={processTracker}
                includeBritishBanter={settings.includeBritishBanter}
                onUpdateResponse={(qId, patch) => {
                  setQuestionResponses((prev) => ({
                    ...prev,
                    [qId]: {
                      ...(prev[qId] ?? { questionId: qId, answer: '', skipped: false }),
                      ...patch,
                    },
                  }));
                }}
                onBackToJobDetails={() => setWorkflowStep('job_details')}
                onProceedToGenerate={() => void handleGenerateAndExport()}
              />
            )}

            {activeView === 'studio' &&
              workflowStep === 'generated_output' &&
              tailoredOutput && (
                <GeneratedOutputStep
                  output={tailoredOutput}
                  initialCompatibility={auditResult?.compatibility}
                  exportedDocs={exportedDocs}
                  onStartNewApplication={handleStartNewApplication}
                  onBackToAudit={() => setWorkflowStep('audit_gate')}
                />
              )}

            {activeView === 'vault' && (
              <DriveVaultView
                folders={settings.folders}
                cvFiles={cvFiles}
                writingFiles={writingFiles}
                notesFiles={notesFiles}
                activeCvIds={settings.activeCvFileIds}
                activeWritingIds={settings.activeWritingFileIds}
                activeNotesIds={settings.activeNotesFileIds}
                careerNotesContent={careerNotesContent}
                applicationHistory={applicationHistory}
                isRefreshing={isRefreshingDrive}
                isUploadingCv={isUploadingCv}
                isUploadingWriting={isUploadingWriting}
                isUploadingNotes={isUploadingNotes}
                isPickingCv={pickingFilesBucket === 'cv'}
                isPickingWriting={pickingFilesBucket === 'writing'}
                isPickingNotes={pickingFilesBucket === 'notes'}
                isSavingNotes={isSavingNotes}
                onRefresh={async () => {
                  if (!isSandbox && accessToken && settings.folders) {
                    await hydrateDriveFolderData(accessToken, settings.folders);
                  }
                }}
                onUploadCv={(files) => handleUploadFiles(files, 'cv')}
                onUploadWriting={(files) => handleUploadFiles(files, 'writing')}
                onUploadNotes={(files) => handleUploadFiles(files, 'notes')}
                onPickCvFromDrive={async () => {
                  try {
                    await handlePickFilesFromDrive('cv');
                  } catch {
                    // Error banner already updated in handler
                  }
                }}
                onPickWritingFromDrive={async () => {
                  try {
                    await handlePickFilesFromDrive('writing');
                  } catch {
                    // Error banner already updated in handler
                  }
                }}
                onPickNotesFromDrive={async () => {
                  try {
                    await handlePickFilesFromDrive('notes');
                  } catch {
                    // Error banner already updated in handler
                  }
                }}
                onToggleCv={(id) => handleToggleFile(id, 'cv')}
                onToggleWriting={(id) => handleToggleFile(id, 'writing')}
                onToggleNotes={(id) => handleToggleFile(id, 'notes')}
                onRequestSaveNotes={handleRequestSaveCareerNotes}
                onRequestDeleteFile={handleRequestDeleteFile}
              />
            )}

            {activeView === 'notes' && (
              <CareerNotesView
                folders={settings.folders}
                notesFiles={notesFiles}
                activeNotesIds={settings.activeNotesFileIds}
                notesContent={careerNotesContent}
                isLoading={isLoadingNotes}
                isSaving={isSavingNotes}
                isUploadingNotes={isUploadingNotes}
                isPickingNotes={pickingFilesBucket === 'notes'}
                onRefreshNotes={async () => {
                  if (!isSandbox && accessToken && settings.folders) {
                    await hydrateDriveFolderData(accessToken, settings.folders);
                  }
                }}
                onUploadNotes={(files) => handleUploadFiles(files, 'notes')}
                onPickNotesFromDrive={async () => {
                  try {
                    await handlePickFilesFromDrive('notes');
                  } catch {
                    // Error banner already updated in handler
                  }
                }}
                onToggleNotesFile={(id) => handleToggleFile(id, 'notes')}
                onRequestDeleteNotesFile={(file) => handleRequestDeleteFile(file, 'notes')}
                onRequestSaveNotes={handleRequestSaveCareerNotes}
              />
            )}
          </main>
        </div>
      )}

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-[1440px] flex-col items-center justify-between gap-2.5 px-4 py-4 text-xs text-slate-500 md:flex-row sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-center md:text-left">
            <span className="font-bold tracking-tight text-slate-900">F.U.B.A.R.</span>
            <span aria-hidden="true" className="text-slate-300">
              —
            </span>
            <span>Formatted Uniquely to Beat Automated Recruiters</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center md:justify-end">
            <span className="text-slate-500">
              100% client-side · Direct Google Drive &amp; Gemini API (
              <span className="font-mono text-slate-700">
                {connectionStatus.activeGeminiModel || DEFAULT_GEMINI_MODEL}
              </span>
              )
            </span>
            <span aria-hidden="true" className="hidden text-slate-300 sm:inline">
              |
            </span>
            <nav aria-label="Legal" className="inline-flex items-center gap-3">
              <a
                href="/Privacy"
                data-testid="footer-privacy-link"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  navigateToLegalPage('privacy');
                }}
                className="text-slate-600 hover:text-accent-700 underline underline-offset-2 transition-colors whitespace-nowrap"
              >
                Privacy Policy
              </a>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <a
                href="/TOS"
                data-testid="footer-tos-link"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  navigateToLegalPage('tos');
                }}
                className="text-slate-600 hover:text-accent-700 underline underline-offset-2 transition-colors whitespace-nowrap"
              >
                Terms of Service
              </a>
            </nav>
          </div>
        </div>
      </footer>

      {/* Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        connectionStatus={connectionStatus}
        cvFiles={cvFiles}
        writingFiles={writingFiles}
        notesFiles={notesFiles}
        scannedFubarFolders={scannedFubarFolders}
        careerNotesContent={careerNotesContent}
        isSandbox={isSandbox}
        isBusy={
          isCheckingStartup ||
          isSettingUpFolders ||
          isUploadingCv ||
          isUploadingWriting ||
          isUploadingNotes ||
          isSavingNotes
        }
        isScanningFolders={isScanningFolders}
        isOpeningPicker={isOpeningPicker}
        isPickingCv={pickingFilesBucket === 'cv'}
        isPickingWriting={pickingFilesBucket === 'writing'}
        isPickingNotes={pickingFilesBucket === 'notes'}
        isRefreshingModels={isRefreshingModels}
        onClose={() => setSettingsOpen(false)}
        onSaveCredentialsAndLocale={handleSaveCredentialsAndLocale}
        onToggleBritishBanter={handleToggleBritishBanter}
        onRefreshGeminiModels={handleRefreshGeminiModels}
        onRescanFubarFolders={handleRescanFubarFolders}
        onSelectScannedRootFolder={(folderId) => handleInitializeOrLinkFubarFolders(folderId)}
        onSelectFolderWithPicker={handleSelectFolderWithPicker}
        onManualRelinkFolders={handleManualRelinkFolders}
        onUploadFile={(files, bucket) => handleUploadFiles(files, bucket)}
        onPickFilesFromDrive={handlePickFilesFromDrive}
        onToggleFile={(id, bucket) => handleToggleFile(id, bucket)}
        onRequestDeleteFile={handleRequestDeleteFile}
        onRequestSaveNotes={handleRequestSaveCareerNotes}
        onRecheckPermissions={() => runStartupAccessCheck(undefined, accessToken)}
        onSignOut={handleSignOut}
      />

      {/* Plain-English Guide Modal ("What is F.U.B.A.R.?") */}
      <WhatIsFubarModal
        open={whatIsFubarOpen}
        onClose={() => setWhatIsFubarOpen(false)}
      />

      {/* Explicit Confirmation Dialog for Mutating Drive Operations */}
      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title ?? ''}
        description={pendingConfirm?.description ?? ''}
        items={pendingConfirm?.items}
        confirmLabel={pendingConfirm?.confirmLabel ?? 'Confirm'}
        destructive={pendingConfirm?.destructive}
        busy={isConfirmBusy}
        onConfirm={() => void handleConfirmExecute()}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}
