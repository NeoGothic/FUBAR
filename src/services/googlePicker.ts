export interface PickedDriveFolder {
  id: string;
  name: string;
  url?: string;
}

interface GooglePickerDocsView {
  setIncludeFolders: (include: boolean) => GooglePickerDocsView;
  setSelectFolderEnabled: (enabled: boolean) => GooglePickerDocsView;
  setMimeTypes: (mimeTypes: string) => GooglePickerDocsView;
  setMode?: (mode: string) => GooglePickerDocsView;
}

interface GooglePickerInstance {
  setVisible: (visible: boolean) => void;
}

interface GooglePickerBuilder {
  setTitle: (title: string) => GooglePickerBuilder;
  addView: (view: unknown) => GooglePickerBuilder;
  setOAuthToken: (token: string) => GooglePickerBuilder;
  setAppId: (appId: string) => GooglePickerBuilder;
  setOrigin: (origin: string) => GooglePickerBuilder;
  setCallback: (callback: (data: GooglePickerCallbackData) => void) => GooglePickerBuilder;
  build: () => GooglePickerInstance;
}

interface GooglePickerDocument {
  id?: string;
  name?: string;
  url?: string;
  mimeType?: string;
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

/**
 * Extracts the numeric Google Cloud Project Number (App ID) from an OAuth 2.0 Client ID
 * (e.g., `197116676262-c36bkh...apps.googleusercontent.com` -> `197116676262`).
 * Passing `.setAppId(appId)` to Google Picker is essential so Google grants `drive.file`
 * scope permissions for the selected folder to this exact OAuth application.
 */
export function extractGoogleAppIdFromClientId(clientId?: string | null): string | null {
  if (!clientId) return null;
  const match = clientId.trim().match(/^(\d+)-/);
  return match?.[1] ?? null;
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
        .setMimeTypes('application/vnd.google-apps.folder');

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
