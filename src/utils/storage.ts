import type { ApplicationRecord, AppSettings, SpellingLocale, WorkspaceFolders } from '../types';

const STORAGE_KEYS = {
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
  accessToken: 'veritycv_oauth_access_token',
  tokenExpiry: 'veritycv_oauth_token_expiry',
} as const;

function safeGetLocal(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? '';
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

export function getEnvGoogleClientId(): string {
  return (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? '';
}

export function getEnvGeminiApiKey(): string {
  return (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim() ?? '';
}

export function loadSettings(): AppSettings {
  const envClientId = getEnvGoogleClientId();
  const envGeminiKey = getEnvGeminiApiKey();

  const savedClientId = safeGetLocal(STORAGE_KEYS.googleClientId).trim();
  const savedGeminiKey = safeGetLocal(STORAGE_KEYS.geminiApiKey).trim();
  const rootFolderName = safeGetLocal(STORAGE_KEYS.rootFolderName).trim() || 'Job Applications';
  const localeRaw = safeGetLocal(STORAGE_KEYS.spellingLocale) as SpellingLocale;
  const spellingLocale: SpellingLocale =
    localeRaw === 'en-GB' || localeRaw === 'en-US' || localeRaw === 'en-AU' || localeRaw === 'en-CA'
      ? localeRaw
      : 'en-GB';

  let folders: WorkspaceFolders | null = null;
  try {
    const rawFolders = safeGetLocal(STORAGE_KEYS.folders);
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
    const rawCv = safeGetLocal(STORAGE_KEYS.activeCvIds);
    if (rawCv) activeCvFileIds = JSON.parse(rawCv) as string[];
  } catch {
    activeCvFileIds = [];
  }
  try {
    const rawWriting = safeGetLocal(STORAGE_KEYS.activeWritingIds);
    if (rawWriting) activeWritingFileIds = JSON.parse(rawWriting) as string[];
  } catch {
    activeWritingFileIds = [];
  }

  return {
    googleClientId: savedClientId || envClientId,
    geminiApiKey: savedGeminiKey || envGeminiKey,
    rootFolderName,
    spellingLocale,
    folders,
    activeCvFileIds,
    activeWritingFileIds,
  };
}

export function saveGoogleClientId(clientId: string): void {
  safeSetLocal(STORAGE_KEYS.googleClientId, clientId.trim());
}

export function saveGeminiApiKey(apiKey: string): void {
  safeSetLocal(STORAGE_KEYS.geminiApiKey, apiKey.trim());
}

export function saveRootFolderName(name: string): void {
  safeSetLocal(STORAGE_KEYS.rootFolderName, name.trim() || 'Job Applications');
}

export function saveSpellingLocale(locale: SpellingLocale): void {
  safeSetLocal(STORAGE_KEYS.spellingLocale, locale);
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
    const raw = safeGetLocal(STORAGE_KEYS.history);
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
