import type { ApplicationRecord, AppSettings, SpellingLocale, WorkspaceFolders } from '../types';
import { DEFAULT_GEMINI_MODEL, normalizeModelId } from './geminiModels';

const STORAGE_KEYS = {
  googleClientId: 'fubar_google_client_id',
  geminiApiKey: 'fubar_gemini_api_key',
  geminiModel: 'fubar_gemini_model',
  rootFolderName: 'fubar_root_folder_name',
  spellingLocale: 'fubar_spelling_locale',
  britishBanter: 'fubar_british_banter',
  folders: 'fubar_folders_v1',
  activeCvIds: 'fubar_active_cv_ids',
  activeWritingIds: 'fubar_active_writing_ids',
  history: 'fubar_application_history',
} as const;

const LEGACY_STORAGE_KEYS = {
  googleClientId: 'veritycv_google_client_id',
  geminiApiKey: 'veritycv_gemini_api_key',
  rootFolderName: 'veritycv_root_folder_name',
  spellingLocale: 'veritycv_spelling_locale',
  folders: 'veritycv_folders_v1',
  activeCvIds: 'veritycv_active_cv_ids',
  activeWritingIds: 'veritycv_active_writing_ids',
  history: 'veritycv_application_history',
} as const;

const SESSION_KEYS = {
  accessToken: 'fubar_oauth_access_token',
  tokenExpiry: 'fubar_oauth_token_expiry',
} as const;

function safeGetLocal(key: string, legacyKey?: string): string {
  try {
    const val = window.localStorage.getItem(key);
    if (val !== null) return val;
    if (legacyKey) {
      const legacyVal = window.localStorage.getItem(legacyKey);
      if (legacyVal !== null) return legacyVal;
    }
    return '';
  } catch {
    return '';
  }
}

function safeSetLocal(key: string, value: string): void {
  try {
    if (!value) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota errors in restricted contexts
  }
}

export const DEFAULT_GOOGLE_CLIENT_ID =
  '197116676262-c36bkhj3tn67o1iu17bf12h1a1dpv4ai.apps.googleusercontent.com';

export function getDefaultGoogleClientId(): string {
  return (
    (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ||
    DEFAULT_GOOGLE_CLIENT_ID
  );
}

export function getEnvGoogleClientId(): string {
  return getDefaultGoogleClientId();
}

export function getEnvGeminiApiKey(): string {
  return (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim() ?? '';
}

export function loadSettings(): AppSettings {
  const envClientId = getEnvGoogleClientId();
  const envGeminiKey = getEnvGeminiApiKey();

  const savedClientId = safeGetLocal(
    STORAGE_KEYS.googleClientId,
    LEGACY_STORAGE_KEYS.googleClientId
  ).trim();
  const savedGeminiKey = safeGetLocal(
    STORAGE_KEYS.geminiApiKey,
    LEGACY_STORAGE_KEYS.geminiApiKey
  ).trim();

  const savedModelRaw = normalizeModelId(safeGetLocal(STORAGE_KEYS.geminiModel));
  const geminiModel = savedModelRaw || DEFAULT_GEMINI_MODEL;

  const rootFolderName =
    safeGetLocal(STORAGE_KEYS.rootFolderName, LEGACY_STORAGE_KEYS.rootFolderName).trim() ||
    'Job Applications';
  const localeRaw = safeGetLocal(
    STORAGE_KEYS.spellingLocale,
    LEGACY_STORAGE_KEYS.spellingLocale
  ) as SpellingLocale;
  const spellingLocale: SpellingLocale =
    localeRaw === 'en-GB' || localeRaw === 'en-US' || localeRaw === 'en-AU' || localeRaw === 'en-CA'
      ? localeRaw
      : 'en-GB';

  let folders: WorkspaceFolders | null = null;
  try {
    const rawFolders = safeGetLocal(STORAGE_KEYS.folders, LEGACY_STORAGE_KEYS.folders);
    if (rawFolders) {
      const parsed = JSON.parse(rawFolders) as WorkspaceFolders;
      if (parsed && parsed.rootFolderId && parsed.cvFolderId) {
        folders = parsed;
      }
    }
  } catch {
    folders = null;
  }

  let activeCvFileIds: string[] = [];
  let activeWritingFileIds: string[] = [];
  try {
    const rawCv = safeGetLocal(STORAGE_KEYS.activeCvIds, LEGACY_STORAGE_KEYS.activeCvIds);
    if (rawCv) activeCvFileIds = JSON.parse(rawCv) as string[];
  } catch {
    activeCvFileIds = [];
  }
  try {
    const rawWriting = safeGetLocal(
      STORAGE_KEYS.activeWritingIds,
      LEGACY_STORAGE_KEYS.activeWritingIds
    );
    if (rawWriting) activeWritingFileIds = JSON.parse(rawWriting) as string[];
  } catch {
    activeWritingFileIds = [];
  }

  const banterRaw = safeGetLocal(STORAGE_KEYS.britishBanter);
  const includeBritishBanter = banterRaw === 'false' ? false : true;

  return {
    googleClientId: savedClientId || envClientId,
    geminiApiKey: savedGeminiKey || envGeminiKey,
    geminiModel,
    rootFolderName,
    spellingLocale,
    includeBritishBanter,
    folders,
    activeCvFileIds,
    activeWritingFileIds,
  };
}

export function hasCustomGoogleClientId(): boolean {
  const saved = safeGetLocal(
    STORAGE_KEYS.googleClientId,
    LEGACY_STORAGE_KEYS.googleClientId
  ).trim();
  return Boolean(saved && saved !== getDefaultGoogleClientId());
}

export function saveGoogleClientId(clientId: string): void {
  const trimmed = clientId.trim();
  if (!trimmed || trimmed === getDefaultGoogleClientId()) {
    safeSetLocal(STORAGE_KEYS.googleClientId, '');
    return;
  }
  safeSetLocal(STORAGE_KEYS.googleClientId, trimmed);
}

export function saveGeminiApiKey(apiKey: string): void {
  safeSetLocal(STORAGE_KEYS.geminiApiKey, apiKey.trim());
}

export function saveGeminiModel(model: string): void {
  const normalized = normalizeModelId(model);
  safeSetLocal(STORAGE_KEYS.geminiModel, normalized || DEFAULT_GEMINI_MODEL);
}

export function saveRootFolderName(name: string): void {
  safeSetLocal(STORAGE_KEYS.rootFolderName, name.trim() || 'Job Applications');
}

export function saveSpellingLocale(locale: SpellingLocale): void {
  safeSetLocal(STORAGE_KEYS.spellingLocale, locale);
}

export function saveIncludeBritishBanter(enabled: boolean): void {
  safeSetLocal(STORAGE_KEYS.britishBanter, enabled ? 'true' : 'false');
}

export function saveWorkspaceFolders(folders: WorkspaceFolders | null): void {
  if (!folders) {
    safeSetLocal(STORAGE_KEYS.folders, '');
    return;
  }
  safeSetLocal(STORAGE_KEYS.folders, JSON.stringify(folders));
}

export function saveActiveCvFileIds(ids: string[]): void {
  safeSetLocal(STORAGE_KEYS.activeCvIds, JSON.stringify(ids));
}

export function saveActiveWritingFileIds(ids: string[]): void {
  safeSetLocal(STORAGE_KEYS.activeWritingIds, JSON.stringify(ids));
}

export function loadApplicationHistory(): ApplicationRecord[] {
  try {
    const raw = safeGetLocal(STORAGE_KEYS.history, LEGACY_STORAGE_KEYS.history);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ApplicationRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveApplicationRecord(record: ApplicationRecord): ApplicationRecord[] {
  const existing = loadApplicationHistory().filter((item) => item.id !== record.id);
  const next = [record, ...existing].slice(0, 20);
  safeSetLocal(STORAGE_KEYS.history, JSON.stringify(next));
  return next;
}

// Short-lived in-memory + sessionStorage cache for the OAuth access token (never in localStorage)
let inMemoryToken: string | null = null;
let inMemoryTokenExpiry = 0;

export function cacheSessionAccessToken(token: string, expiresInSeconds = 3500): void {
  const expiry = Date.now() + Math.max(60, expiresInSeconds - 60) * 1000;
  inMemoryToken = token;
  inMemoryTokenExpiry = expiry;
  try {
    window.sessionStorage.setItem(SESSION_KEYS.accessToken, token);
    window.sessionStorage.setItem(SESSION_KEYS.tokenExpiry, String(expiry));
  } catch {
    // Ignore sessionStorage restrictions
  }
}

export function getCachedSessionAccessToken(): string | null {
  if (inMemoryToken && Date.now() < inMemoryTokenExpiry) {
    return inMemoryToken;
  }
  try {
    const token = window.sessionStorage.getItem(SESSION_KEYS.accessToken);
    const expiry = Number(window.sessionStorage.getItem(SESSION_KEYS.tokenExpiry) ?? '0');
    if (token && expiry > Date.now()) {
      inMemoryToken = token;
      inMemoryTokenExpiry = expiry;
      return token;
    }
  } catch {
    // Ignore
  }
  return null;
}

export function clearCachedSessionAccessToken(): void {
  inMemoryToken = null;
  inMemoryTokenExpiry = 0;
  try {
    window.sessionStorage.removeItem(SESSION_KEYS.accessToken);
    window.sessionStorage.removeItem(SESSION_KEYS.tokenExpiry);
  } catch {
    // Ignore
  }
}
