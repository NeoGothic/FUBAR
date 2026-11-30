import type { DriveFile } from '../types';
import { filterUserDriveFiles, isVaultMarkerFile } from '../utils/vaultSelection';

export interface PickedDriveFolder {
  id: string;
  name: string;
  url?: string;
}

export interface PickedDriveFile {
  id: string;
  name: string;
  mimeType: string;
  url?: string;
  sizeBytes?: number;
}

interface GooglePickerDocsView {
  setIncludeFolders: (include: boolean) => GooglePickerDocsView;
  setSelectFolderEnabled: (enabled: boolean) => GooglePickerDocsView;
  setMimeTypes: (mimeTypes: string) => GooglePickerDocsView;
  setParent?: (parentId: string) => GooglePickerDocsView;
  setLabel?: (label: string) => GooglePickerDocsView;
  setMode?: (mode: string) => GooglePickerDocsView;
}

interface GooglePickerInstance {
  setVisible: (visible: boolean) => void;
}

interface GooglePickerBuilder {
  setTitle: (title: string) => GooglePickerBuilder;
  addView: (view: unknown) => GooglePickerBuilder;
  enableFeature?: (feature: string) => GooglePickerBuilder;
  setOAuthToken: (token: string) => GooglePickerBuilder;
  setAppId: (appId: string) => GooglePickerBuilder;
  setOrigin: (origin: string) => GooglePickerBuilder;
  setCallback: (callback: (data: GooglePickerCallbackData) => void) => GooglePickerBuilder;
  build: () => GooglePickerInstance;
}

export interface GooglePickerDocument {
  id?: string;
  name?: string;
  url?: string;
  mimeType?: string;
  sizeBytes?: number;
}

interface GooglePickerCallbackData {
  action?: string;
  docs?: GooglePickerDocument[];
}

interface GooglePickerNamespace {
  ViewId: {
    FOLDERS: string;
    DOCS: string;
  };
  Feature?: {
    MULTISELECT_ENABLED?: string;
  };
  Action: {
    PICKED: string;
    CANCEL: string;
    LOADED?: string;
  };
  DocsView: new (viewId?: string) => GooglePickerDocsView;
  PickerBuilder: new () => GooglePickerBuilder;
}

declare global {
  interface Window {
    gapi?: {
      load: (
        libraries: string,
        options:
          | (() => void)
          | {
              callback: () => void;
              onerror?: () => void;
              timeout?: number;
              ontimeout?: () => void;
            }
      ) => void;
    };
  }
}

function getGooglePickerNamespace(): GooglePickerNamespace | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { google?: { picker?: GooglePickerNamespace } }).google?.picker;
}

const GAPI_SCRIPT_SRC = 'https://apis.google.com/js/api.js';
const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';
const GOOGLE_DOC_MIME = 'application/vnd.google-apps.document';

export const CAREER_NOTES_PICKER_MIME_TYPES = [
  GOOGLE_DOC_MIME,
  'text/plain',
  'text/markdown',
  'text/x-markdown',
  'application/json',
  'application/pdf',
].join(',');

function isEditableTextNotesFile(file: Pick<DriveFile, 'name' | 'mimeType'>): boolean {
  const lower = file.name.trim().toLowerCase();
  return (
    file.mimeType === 'text/plain' ||
    file.mimeType === 'text/markdown' ||
    file.mimeType === 'text/x-markdown' ||
    file.mimeType === 'application/json' ||
    lower.endsWith('.txt') ||
    lower.endsWith('.md') ||
    lower.endsWith('.json')
  );
}

/**
 * Selects which picked Career Notes file (if any) should be bound as the
 * primary synced `Verified Career Notes` document:
 *   1. A Google Doc named "Verified Career Notes" (case-insensitive)
 *   2. Any picked Google Doc
 *   3. An editable text/markdown/json notes file (only if no Google Doc was picked)
 *   4. Returns `null` when only non-editable binary files (e.g. PDFs) were picked
 *      so the existing writable `Verified Career Notes` Google Doc stays bound for Q&A appends.
 */
export function selectPrimaryCareerNotesDoc(pickedFiles: DriveFile[]): DriveFile | null {
  if (pickedFiles.length === 0) return null;

  const exactGoogleDoc = pickedFiles.find(
    (f) =>
      f.mimeType === GOOGLE_DOC_MIME &&
      f.name.trim().toLowerCase() === 'verified career notes'
  );
  if (exactGoogleDoc) return exactGoogleDoc;

  const anyGoogleDoc = pickedFiles.find((f) => f.mimeType === GOOGLE_DOC_MIME);
  if (anyGoogleDoc) return anyGoogleDoc;

  const editableText = pickedFiles.find((f) => isEditableTextNotesFile(f));
  if (editableText) return editableText;

  return null;
}

/**
 * Extracts the numeric Google Cloud Project Number (App ID) from an OAuth 2.0 Client ID
 * (e.g., `197116676262-c36bkh...apps.googleusercontent.com` -> `197116676262`).
 * Passing `.setAppId(appId)` to Google Picker is essential so Google grants `drive.file`
 * scope permissions for the selected folder or files to this exact OAuth application.
 */
export function extractGoogleAppIdFromClientId(clientId?: string | null): string | null {
  if (!clientId) return null;
  const match = clientId.trim().match(/^(\d+)-/);
  return match?.[1] ?? null;
}

/**
 * Normalizes and deduplicates raw documents returned by Google Picker,
 * excluding folders, missing IDs, and hidden `.fubar-vault.json` marker files.
 */
export function normalizePickedDriveFiles(
  docs: GooglePickerDocument[] | undefined
): PickedDriveFile[] {
  if (!Array.isArray(docs) || docs.length === 0) return [];
  const seen = new Set<string>();
  const result: PickedDriveFile[] = [];

  for (const doc of docs) {
    const id = doc.id?.trim();
    if (!id || seen.has(id)) continue;
    const mimeType = doc.mimeType?.trim() || 'application/octet-stream';
    if (mimeType === DRIVE_FOLDER_MIME) continue;
    const name = doc.name?.trim() || 'Untitled Drive File';
    if (isVaultMarkerFile({ name })) continue;

    seen.add(id);
    result.push({
      id,
      name,
      mimeType,
      url: doc.url,
      sizeBytes: typeof doc.sizeBytes === 'number' && doc.sizeBytes >= 0 ? doc.sizeBytes : undefined,
    });
  }

  return result;
}

/**
 * Merges two DriveFile lists without duplicate IDs, preferring entries from
 * `primary` (e.g. fresh folder listings) and stripping hidden marker files.
 */
export function mergeUniqueDriveFiles(
  primary: DriveFile[],
  secondary: DriveFile[]
): DriveFile[] {
  const byId = new Map<string, DriveFile>();
  for (const file of filterUserDriveFiles(primary)) {
    byId.set(file.id, file);
  }
  for (const file of filterUserDriveFiles(secondary)) {
    if (!byId.has(file.id)) {
      byId.set(file.id, file);
    }
  }
  return Array.from(byId.values());
}

/**
 * Computes the appropriate origin for Google Picker, accounting for embedded preview iframes.
 */
function resolvePickerOrigin(): string {
  if (typeof window === 'undefined') return '';
  const ancestors = window.location.ancestorOrigins;
  if (ancestors && ancestors.length > 0) {
    return ancestors[ancestors.length - 1];
  }
  return window.location.origin;
}

async function ensureGapiScriptLoaded(timeoutMs = 8000): Promise<void> {
  if (typeof window === 'undefined') {
    throw new Error('Google Picker is only available in a browser environment.');
  }
  if (window.gapi?.load) return;

  const existing = document.querySelector<HTMLScriptElement>(
    `script[src^="${GAPI_SCRIPT_SRC}"]`
  );
  if (!existing) {
    const script = document.createElement('script');
    script.src = GAPI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }

  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (window.gapi?.load) return;
    await new Promise((resolve) => window.setTimeout(resolve, 100));
  }

  throw new Error(
    'Google API script (apis.google.com/js/api.js) failed to load. Check your network connection or disable script blockers for apis.google.com.'
  );
}

/**
 * Loads the Google Picker client library via `gapi.load('picker')`.
 */
export async function loadGooglePickerApi(timeoutMs = 8000): Promise<GooglePickerNamespace> {
  await ensureGapiScriptLoaded(timeoutMs);

  const existingPicker = getGooglePickerNamespace();
  if (existingPicker?.PickerBuilder && existingPicker?.DocsView) {
    return existingPicker;
  }

  return new Promise<GooglePickerNamespace>((resolve, reject) => {
    let settled = false;
    const finish = (err?: Error) => {
      if (settled) return;
      settled = true;
      const loadedPicker = getGooglePickerNamespace();
      if (err) {
        reject(err);
      } else if (loadedPicker?.PickerBuilder && loadedPicker?.DocsView) {
        resolve(loadedPicker);
      } else {
        reject(new Error('Google Picker library loaded but PickerBuilder was unavailable.'));
      }
    };

    window.gapi!.load('picker', {
      callback: () => finish(),
      onerror: () =>
        finish(
          new Error('Unable to load the Google Picker library. Please retry or check script blockers.')
        ),
      timeout: timeoutMs,
      ontimeout: () =>
        finish(new Error('Timed out while loading the Google Picker library. Please retry.')),
    });
  });
}

/**
 * Opens Google Picker configured strictly for Google Drive folder selection.
 * Selecting a folder automatically grants F.U.B.A.R. `drive.file` access to that folder
 * and its contents, resolving HTTP 403/404 restrictions for manually created Drive folders.
 */
export async function openGoogleDriveFolderPicker(params: {
  accessToken: string;
  clientId?: string;
  title?: string;
}): Promise<PickedDriveFolder | null> {
  const token = params.accessToken.trim();
  if (!token) {
    throw new Error('Sign in with Google Drive first to open Google Picker.');
  }

  const pickerNs = await loadGooglePickerApi();
  const appId = extractGoogleAppIdFromClientId(params.clientId);
  const pickerOrigin = resolvePickerOrigin();

  return new Promise<PickedDriveFolder | null>((resolve, reject) => {
    try {
      const foldersView = new pickerNs.DocsView(pickerNs.ViewId.FOLDERS)
        .setIncludeFolders(true)
        .setSelectFolderEnabled(true)
        .setMimeTypes(DRIVE_FOLDER_MIME);

      const builder = new pickerNs.PickerBuilder()
        .setTitle(params.title || 'Choose Folder from Google Drive')
        .addView(foldersView)
        .setOAuthToken(token)
        .setOrigin(pickerOrigin)
        .setCallback((data: GooglePickerCallbackData) => {
          if (data.action === pickerNs.Action.PICKED) {
            const doc = data.docs?.[0];
            if (doc?.id) {
              resolve({
                id: doc.id,
                name: doc.name || 'FUBAR-Jobs',
                url: doc.url,
              });
            } else {
              resolve(null);
            }
          } else if (data.action === pickerNs.Action.CANCEL) {
            resolve(null);
          }
        });

      if (appId) {
        builder.setAppId(appId);
      }

      const picker = builder.build();
      picker.setVisible(true);
    } catch (err) {
      reject(
        err instanceof Error
          ? err
          : new Error('Unable to open Google Picker. Allow popups/third-party Google widgets and retry.')
      );
    }
  });
}

/**
 * Opens Google Picker (`DocsView`) scoped to the user's `Current CV` or `Writing Examples`
 * subfolder with multi-select enabled so users can grant `drive.file` access to pre-existing
 * files in Google Drive without re-uploading them.
 */
export async function openGoogleDriveFilePicker(params: {
  accessToken: string;
  clientId?: string;
  parentFolderId?: string;
  parentFolderLabel?: string;
  mimeTypes?: string;
  title?: string;
}): Promise<PickedDriveFile[]> {
  const token = params.accessToken.trim();
  if (!token) {
    throw new Error('Sign in with Google Drive first to open Google Picker.');
  }

  const pickerNs = await loadGooglePickerApi();
  const appId = extractGoogleAppIdFromClientId(params.clientId);
  const pickerOrigin = resolvePickerOrigin();

  return new Promise<PickedDriveFile[]>((resolve, reject) => {
    try {
      const primaryView = new pickerNs.DocsView()
        .setIncludeFolders(true)
        .setSelectFolderEnabled(false);

      if (params.mimeTypes) {
        primaryView.setMimeTypes(params.mimeTypes);
      }
      if (params.parentFolderId && typeof primaryView.setParent === 'function') {
        primaryView.setParent(params.parentFolderId);
      }
      if (params.parentFolderLabel && typeof primaryView.setLabel === 'function') {
        primaryView.setLabel(params.parentFolderLabel);
      }

      const builder = new pickerNs.PickerBuilder()
        .setTitle(params.title || 'Pick Existing Files from Google Drive')
        .addView(primaryView)
        .setOAuthToken(token)
        .setOrigin(pickerOrigin)
        .setCallback((data: GooglePickerCallbackData) => {
          if (data.action === pickerNs.Action.PICKED) {
            resolve(normalizePickedDriveFiles(data.docs));
          } else if (data.action === pickerNs.Action.CANCEL) {
            resolve([]);
          }
        });

      // Also expose an "All Google Drive" tab in case the user wants to authorise a file stored elsewhere
      if (params.parentFolderId) {
        const allDriveView = new pickerNs.DocsView(pickerNs.ViewId.DOCS)
          .setIncludeFolders(true)
          .setSelectFolderEnabled(false);
        if (params.mimeTypes) {
          allDriveView.setMimeTypes(params.mimeTypes);
        }
        if (typeof allDriveView.setLabel === 'function') {
          allDriveView.setLabel('All Google Drive');
        }
        builder.addView(allDriveView);
      }

      const multiselectFeature = pickerNs.Feature?.MULTISELECT_ENABLED;
      if (multiselectFeature && typeof builder.enableFeature === 'function') {
        builder.enableFeature(multiselectFeature);
      }

      if (appId) {
        builder.setAppId(appId);
      }

      const picker = builder.build();
      picker.setVisible(true);
    } catch (err) {
      reject(
        err instanceof Error
          ? err
          : new Error('Unable to open Google Picker. Allow popups/third-party Google widgets and retry.')
      );
    }
  });
}
