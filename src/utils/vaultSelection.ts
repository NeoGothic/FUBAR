import type { DriveFile } from '../types';

export const FUBAR_VAULT_MARKER_FILENAME = '.fubar-vault.json';

export type FubarFolderRole =
  | 'root'
  | 'current_cv'
  | 'writing_examples'
  | 'career_notes';

export const DEFAULT_GOOGLE_CLIENT_ID =
  '197116676262-c36bkhj3tn67o1iu17bf12h1a1dpv4ai.apps.googleusercontent.com';

const LEGACY_GOOGLE_CLIENT_IDS: readonly string[] = [
  '85929324619-7v0ft65m0klvgt4prgv9sdiu5mrstg32.apps.googleusercontent.com',
];

const LEGACY_GOOGLE_PROJECT_PREFIX = '85929324619-';

/**
 * Returns true if a stored Google OAuth Client ID belongs to the retired
 * legacy Cloud project (`85929324619-...`) and should be automatically
 * migrated to the dedicated F.U.B.A.R. Cloud project (`197116676262-...`).
 */
export function isLegacyGoogleClientId(clientId: string | null | undefined): boolean {
  const trimmed = (clientId ?? '').trim();
  if (!trimmed) return false;
  if (LEGACY_GOOGLE_CLIENT_IDS.includes(trimmed)) return true;
  return (
    trimmed.startsWith(LEGACY_GOOGLE_PROJECT_PREFIX) &&
    trimmed.endsWith('.apps.googleusercontent.com')
  );
}

/**
 * Resolves the active Google OAuth Client ID from a saved localStorage value,
 * migrating any retired `85929324619-...` Client ID to the new default while
 * preserving deliberate third-party developer overrides.
 */
export function resolveMigratedGoogleClientId(
  savedClientId: string | null | undefined,
  defaultClientId: string = DEFAULT_GOOGLE_CLIENT_ID
): {
  clientId: string;
  migrated: boolean;
  isCustom: boolean;
} {
  const trimmed = (savedClientId ?? '').trim();
  if (!trimmed) {
    return { clientId: defaultClientId, migrated: false, isCustom: false };
  }
  if (isLegacyGoogleClientId(trimmed)) {
    return { clientId: defaultClientId, migrated: true, isCustom: false };
  }
  if (trimmed === defaultClientId) {
    return { clientId: defaultClientId, migrated: false, isCustom: false };
  }
  return { clientId: trimmed, migrated: false, isCustom: true };
}

/**
 * Returns true when a Drive file entry is F.U.B.A.R.'s hidden vault confirmation
 * marker file (`.fubar-vault.json`), which must never appear in user file lists
 * or document counts.
 */
export function isVaultMarkerFile(file: Pick<DriveFile, 'name'>): boolean {
  return file.name.trim().toLowerCase() === FUBAR_VAULT_MARKER_FILENAME;
}

/**
 * Strips `.fubar-vault.json` marker files from any Drive file listing.
 */
export function filterUserDriveFiles<T extends Pick<DriveFile, 'name'>>(files: T[]): T[] {
  return files.filter((file) => !isVaultMarkerFile(file));
}

export interface VaultMarkerPayload {
  app: 'F.U.B.A.R.';
  role: FubarFolderRole;
  verifiedAt: string;
}

export function buildVaultMarkerPayload(
  role: FubarFolderRole,
  verifiedAt: string = new Date().toISOString()
): VaultMarkerPayload {
  return {
    app: 'F.U.B.A.R.',
    role,
    verifiedAt,
  };
}

export interface FolderCandidateScore<T extends DriveFile = DriveFile> {
  folder: T;
  hasMarkerFile: boolean;
  hasMatchingAppProperty: boolean;
  childCount: number;
}

function parseModifiedMs(modifiedTime?: string): number {
  if (!modifiedTime) return 0;
  const parsed = Date.parse(modifiedTime);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Ranks duplicate Google Drive folders with the same name so F.U.B.A.R. always
 * binds deterministically to the verified, populated folder instead of creating
 * a duplicate:
 *   1. Folder containing `.fubar-vault.json`
 *   2. Folder tagged with matching `appProperties.fubarRole`
 *   3. Folder with the highest number of subfolders / user files
 *   4. Most recently modified folder
 */
export function rankFolderCandidates<T extends DriveFile>(
  candidates: FolderCandidateScore<T>[]
): FolderCandidateScore<T>[] {
  return [...candidates].sort((a, b) => {
    if (a.hasMarkerFile !== b.hasMarkerFile) {
      return a.hasMarkerFile ? -1 : 1;
    }
    if (a.hasMatchingAppProperty !== b.hasMatchingAppProperty) {
      return a.hasMatchingAppProperty ? -1 : 1;
    }
    if (a.childCount !== b.childCount) {
      return b.childCount - a.childCount;
    }
    return parseModifiedMs(b.folder.modifiedTime) - parseModifiedMs(a.folder.modifiedTime);
  });
}

export function selectBestFolderCandidate<T extends DriveFile>(
  candidates: FolderCandidateScore<T>[]
): T | null {
  if (candidates.length === 0) return null;
  const ranked = rankFolderCandidates(candidates);
  return ranked[0]?.folder ?? null;
}
