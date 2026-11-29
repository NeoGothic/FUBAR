import type { GoogleUserInfo } from '../types';
import {
  cacheSessionAccessToken,
  clearCachedSessionAccessToken,
  getCachedSessionAccessToken,
} from '../utils/storage';

export const REQUIRED_DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
] as const;

export const REQUIRED_SCOPES_STRING = REQUIRED_DRIVE_SCOPES.join(' ');

const GOOGLE_SESSION_HINT_KEY = 'fubar_has_google_session';

function markGoogleSessionHint(): void {
  try {
    localStorage.setItem(GOOGLE_SESSION_HINT_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

function clearGoogleSessionHint(): void {
  try {
    localStorage.removeItem(GOOGLE_SESSION_HINT_KEY);
  } catch {
    // Ignore storage errors
  }
}

function hasGoogleSessionHint(): boolean {
  try {
    return localStorage.getItem(GOOGLE_SESSION_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: GoogleTokenResponse) => void;
            error_callback?: (error: { type?: string; message?: string }) => void;
          }) => GoogleTokenClient;
          revoke?: (token: string, callback?: () => void) => void;
        };
      };
    };
  }
}

export interface TokenValidationResult {
  valid: boolean;
  user: GoogleUserInfo | null;
  grantedScopes: string[];
  hasRequiredScopes: boolean;
  error?: string;
}

/**
 * Waits up to timeoutMs for the Google Identity Services script to finish loading.
 */
export async function waitForGisLoaded(timeoutMs = 5000): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (window.google?.accounts?.oauth2?.initTokenClient) return true;

  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    await new Promise((resolve) => setTimeout(resolve, 120));
    if (window.google?.accounts?.oauth2?.initTokenClient) {
      return true;
    }
  }
  return false;
}

/**
 * Validates an OAuth access token against Google Drive `about?fields=user`
 * and checks granted scopes via OAuth2 tokeninfo.
 */
export async function validateDriveToken(
  accessToken: string,
  knownScopeString?: string
): Promise<TokenValidationResult> {
  try {
    const aboutRes = await fetch(
      'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,photoLink)',
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!aboutRes.ok) {
      return {
        valid: false,
        user: null,
        grantedScopes: [],
        hasRequiredScopes: false,
        error: `Google Drive returned HTTP ${aboutRes.status}. Token may be expired or revoked.`,
      };
    }

    const aboutJson = (await aboutRes.json()) as {
      user?: { displayName?: string; emailAddress?: string; photoLink?: string };
    };

    let grantedScopes: string[] = knownScopeString
      ? knownScopeString.split(/\s+/).filter(Boolean)
      : [];

    try {
      const infoRes = await fetch(
        `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(
          accessToken
        )}`
      );
      if (infoRes.ok) {
        const infoJson = (await infoRes.json()) as { scope?: string };
        if (infoJson.scope) {
          grantedScopes = infoJson.scope.split(/\s+/).filter(Boolean);
        }
      }
    } catch {
      // Fall back to knownScopeString if tokeninfo request is blocked
    }

    const hasDriveFile =
      grantedScopes.includes('https://www.googleapis.com/auth/drive.file') ||
      grantedScopes.includes('https://www.googleapis.com/auth/drive');
    const hasRequiredScopes = hasDriveFile;

    const user: GoogleUserInfo = {
      emailAddress: aboutJson.user?.emailAddress || 'Connected Google Account',
      displayName: aboutJson.user?.displayName,
      photoLink: aboutJson.user?.photoLink,
    };

    return {
      valid: true,
      user,
      grantedScopes,
      hasRequiredScopes,
      error: hasRequiredScopes
        ? undefined
        : 'Missing required Google Drive permission (drive.file).',
    };
  } catch (err) {
    return {
      valid: false,
      user: null,
      grantedScopes: [],
      hasRequiredScopes: false,
      error: err instanceof Error ? err.message : 'Unable to reach Google Drive API.',
    };
  }
}

/**
 * Requests an OAuth access token via Google Identity Services.
 * Pass `silent: true` for startup automatic check (`prompt: ''`).
 */
export async function requestGoogleAccessToken(
  clientId: string,
  options: { silent?: boolean; forceConsent?: boolean } = {}
): Promise<{ accessToken: string; scope: string; expiresIn: number }> {
  const ready = await waitForGisLoaded(options.silent ? 3500 : 6000);
  if (!ready || !window.google?.accounts?.oauth2?.initTokenClient) {
    throw new Error(
      'Google Identity Services script failed to load. Check network access or disable script blockers for accounts.google.com.'
    );
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const timeout = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(
          new Error(
            options.silent
              ? 'Silent Google session check timed out.'
              : 'Google sign-in popup was closed or timed out.'
          )
        );
      }
    }, options.silent ? 7000 : 120000);

    const tokenClient = window.google!.accounts!.oauth2!.initTokenClient({
      client_id: clientId,
      scope: REQUIRED_SCOPES_STRING,
      callback: (response) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);

        if (response.error || !response.access_token) {
          reject(
            new Error(
              response.error_description ||
                response.error ||
                'Google authorization was not granted.'
            )
          );
          return;
        }

        const expiresIn = Number(response.expires_in) || 3500;
        cacheSessionAccessToken(response.access_token, expiresIn);
        markGoogleSessionHint();
        resolve({
          accessToken: response.access_token,
          scope: response.scope || REQUIRED_SCOPES_STRING,
          expiresIn,
        });
      },
      error_callback: (err) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);
        reject(
          new Error(
            err?.message ||
              (err?.type === 'popup_closed'
                ? 'Sign-in window closed before completing authorization.'
                : 'Google sign-in could not open. Allow popups for this site.')
          )
        );
      },
    });

    const promptValue = options.silent
      ? ''
      : options.forceConsent
        ? 'consent'
        : 'select_account';

    tokenClient.requestAccessToken({ prompt: promptValue });
  });
}

/**
 * Attempts automatic silent startup token validation:
 * 1. Validates any cached session token first.
 * 2. If the user previously signed in on this browser, attempts GIS silent acquisition (`prompt: ''`).
 *    First-time visitors are not interrupted by an unsolicited OAuth popup on page load.
 */
export async function attemptSilentGoogleAuth(
  clientId: string
): Promise<{ accessToken: string; validation: TokenValidationResult } | null> {
  const cached = getCachedSessionAccessToken();
  if (cached) {
    const validation = await validateDriveToken(cached);
    if (validation.valid && validation.hasRequiredScopes) {
      return { accessToken: cached, validation };
    }
    clearCachedSessionAccessToken();
  }

  if (!hasGoogleSessionHint()) {
    return null;
  }

  try {
    const tokenResult = await requestGoogleAccessToken(clientId, { silent: true });
    const validation = await validateDriveToken(tokenResult.accessToken, tokenResult.scope);
    if (validation.valid) {
      return { accessToken: tokenResult.accessToken, validation };
    }
    return null;
  } catch {
    return null;
  }
}

export function signOutGoogle(accessToken: string | null): void {
  clearCachedSessionAccessToken();
  clearGoogleSessionHint();
  if (accessToken && window.google?.accounts?.oauth2?.revoke) {
    try {
      window.google.accounts.oauth2.revoke(accessToken);
    } catch {
      // Ignore revoke errors
    }
  }
}
