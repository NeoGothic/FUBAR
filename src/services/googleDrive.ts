import type {
  DriveFile,
  ExportedDocsResult,
  JobCompatibility,
  ParsedSourceDocument,
  TailoredCoverLetter,
  TailoredCV,
  WorkspaceFolders,
} from '../types';
import {
  buildApplicationDetailsHtml,
  buildCoverLetterHtml,
  buildCvHtml,
  careerNotesTextToHtml,
} from '../utils/docFormatter';
import { sanitizeHttpUrl } from '../utils/jobUrl';
import { extractDriveFolderId, FUBAR_ROOT_FOLDER_NAME } from '../utils/driveFolderId';
import { arrayBufferToBase64, extractDocxText } from '../utils/fileParser';
import {
  buildVaultMarkerPayload,
  filterUserDriveFiles,
  FUBAR_VAULT_MARKER_FILENAME,
  rankFolderCandidates,
  type FubarFolderRole,
} from '../utils/vaultSelection';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

export const FOLDER_MIME = 'application/vnd.google-apps.folder';
export const GOOGLE_DOC_MIME = 'application/vnd.google-apps.document';
export const CAREER_NOTES_TITLE = 'Verified Career Notes';
export { FUBAR_ROOT_FOLDER_NAME, FUBAR_VAULT_MARKER_FILENAME, type FubarFolderRole };

export class DriveFolderAccessError extends Error {
  readonly code = 'DRIVE_FILE_PERMISSION_REQUIRED' as const;
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'DriveFolderAccessError';
    this.status = status;
  }
}

export function isDriveFolderAccessError(err: unknown): err is DriveFolderAccessError {
  return (
    err instanceof DriveFolderAccessError ||
    (typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code?: unknown }).code === 'DRIVE_FILE_PERMISSION_REQUIRED')
  );
}

function escapeDriveQuery(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function driveFetch(
  accessToken: string,
  url: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await fetch(url, { ...init, headers });
  if (!res.ok) {
    let detail = `Google Drive API error (HTTP ${res.status})`;
    try {
      const errJson = (await res.json()) as { error?: { message?: string } };
      if (errJson?.error?.message) {
        detail = errJson.error.message;
      }
    } catch {
      // Keep generic detail
    }
    throw new Error(detail);
  }
  return res;
}

export async function getDriveFileMetadata(
  accessToken: string,
  fileId: string
): Promise<DriveFile | null> {
  try {
    const res = await driveFetch(
      accessToken,
      `${DRIVE_API}/files/${encodeURIComponent(
        fileId
      )}?fields=id,name,mimeType,size,trashed,webViewLink,parents,modifiedTime,appProperties`
    );
    const data = (await res.json()) as DriveFile & { trashed?: boolean };
    if (data.trashed) return null;
    return data;
  } catch {
    return null;
  }
}

/**
 * Searches Google Drive for all non-trashed folders named exactly `FUBAR-Jobs`
 * (regardless of parent location) so signing in on a new machine or cleared browser
 * automatically discovers an existing workspace without creating duplicates.
 */
export async function findFubarRootFolders(accessToken: string): Promise<DriveFile[]> {
  const q = encodeURIComponent(
    `name = '${escapeDriveQuery(
      FUBAR_ROOT_FOLDER_NAME
    )}' and mimeType = '${FOLDER_MIME}' and trashed = false`
  );
  const res = await driveFetch(
    accessToken,
    `${DRIVE_API}/files?q=${q}&fields=files(id,name,mimeType,webViewLink,modifiedTime,appProperties)&pageSize=25&orderBy=modifiedTime desc`
  );
  const data = (await res.json()) as { files?: DriveFile[] };
  return data.files ?? [];
}

/**
 * Lists immediate child folders inside a given Drive folder ID.
 */
export async function listChildFolders(
  accessToken: string,
  parentId: string
): Promise<DriveFile[]> {
  const q = encodeURIComponent(
    `'${escapeDriveQuery(parentId)}' in parents and mimeType = '${FOLDER_MIME}' and trashed = false`
  );
  const res = await driveFetch(
    accessToken,
    `${DRIVE_API}/files?q=${q}&fields=files(id,name,mimeType,webViewLink,modifiedTime,appProperties)&pageSize=50&orderBy=modifiedTime desc`
  );
  const data = (await res.json()) as { files?: DriveFile[] };
  return data.files ?? [];
}

export async function findFolderByName(
  accessToken: string,
  name: string,
  parentId?: string
): Promise<DriveFile | null> {
  const parts = [
    `mimeType = '${FOLDER_MIME}'`,
    `name = '${escapeDriveQuery(name)}'`,
    'trashed = false',
  ];
  if (parentId) {
    parts.push(`'${escapeDriveQuery(parentId)}' in parents`);
  }

  const q = encodeURIComponent(parts.join(' and '));
  const res = await driveFetch(
    accessToken,
    `${DRIVE_API}/files?q=${q}&fields=files(id,name,mimeType,webViewLink,modifiedTime,appProperties)&pageSize=10&orderBy=modifiedTime desc`
  );
  const data = (await res.json()) as { files?: DriveFile[] };
  return data.files && data.files.length > 0 ? data.files[0] : null;
}

export async function createFolder(
  accessToken: string,
  name: string,
  parentId?: string,
  appProperties?: Record<string, string>
): Promise<DriveFile> {
  const metadata: Record<string, unknown> = {
    name,
    mimeType: FOLDER_MIME,
  };
  if (parentId) {
    metadata.parents = [parentId];
  }
  if (appProperties) {
    metadata.appProperties = appProperties;
  }

  const res = await driveFetch(
    accessToken,
    `${DRIVE_API}/files?fields=id,name,mimeType,webViewLink,modifiedTime,appProperties`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(metadata),
    }
  );
  return (await res.json()) as DriveFile;
}

export async function findOrCreateFolder(
  accessToken: string,
  name: string,
  parentId?: string
): Promise<DriveFile> {
  const existing = await findFolderByName(accessToken, name, parentId);
  if (existing) return existing;
  return createFolder(accessToken, name, parentId);
}

async function findVaultMarkerFile(
  accessToken: string,
  folderId: string
): Promise<DriveFile | null> {
  try {
    const q = encodeURIComponent(
      `'${escapeDriveQuery(folderId)}' in parents and name = '${escapeDriveQuery(
        FUBAR_VAULT_MARKER_FILENAME
      )}' and trashed = false`
    );
    const res = await driveFetch(
      accessToken,
      `${DRIVE_API}/files?q=${q}&fields=files(id,name,mimeType)&pageSize=1`
    );
    const data = (await res.json()) as { files?: DriveFile[] };
    return data.files && data.files.length > 0 ? data.files[0] : null;
  } catch {
    return null;
  }
}

/**
 * Stamps a verified F.U.B.A.R. folder with both `appProperties.fubarRole`
 * and a `.fubar-vault.json` confirmation marker file (creating the marker only
 * if one is not already present) so subsequent sessions always recognise the
 * canonical folder without creating duplicates.
 */
export async function ensureFolderVaultMarker(
  accessToken: string,
  folder: DriveFile,
  role: FubarFolderRole
): Promise<void> {
  // 1. Tag folder metadata with appProperties.fubarRole if missing
  if (folder.appProperties?.fubarRole !== role) {
    try {
      await driveFetch(
        accessToken,
        `${DRIVE_API}/files/${encodeURIComponent(folder.id)}?fields=id,appProperties`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            appProperties: {
              ...(folder.appProperties ?? {}),
              fubarRole: role,
            },
          }),
        }
      );
    } catch {
      // Fail-soft if Drive rejects metadata patch on a shared/restricted folder
    }
  }

  // 2. Write .fubar-vault.json inside the folder if not already present
  try {
    const existingMarker = await findVaultMarkerFile(accessToken, folder.id);
    if (existingMarker) return;

    const boundary = `fubar_marker_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const metadata = {
      name: FUBAR_VAULT_MARKER_FILENAME,
      mimeType: 'application/json',
      parents: [folder.id],
      appProperties: {
        fubarMarker: 'true',
        fubarRole: role,
      },
    };
    const payload = JSON.stringify(buildVaultMarkerPayload(role), null, 2);

    const multipartBody = [
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      JSON.stringify(metadata),
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      payload,
      `--${boundary}--`,
    ].join('\r\n');

    await driveFetch(
      accessToken,
      `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id,name`,
      {
        method: 'POST',
        headers: {
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body: multipartBody,
      }
    );
  } catch {
    // Fail-soft so marker write issues never block binding an accessible folder
  }
}

async function countFolderEntriesForRanking(
  accessToken: string,
  folderId: string,
  mode: 'root_children' | 'user_files'
): Promise<number> {
  try {
    const parts = [
      `'${escapeDriveQuery(folderId)}' in parents`,
      'trashed = false',
      `name != '${escapeDriveQuery(FUBAR_VAULT_MARKER_FILENAME)}'`,
    ];
    if (mode === 'user_files') {
      parts.push(`mimeType != '${FOLDER_MIME}'`);
    }
    const q = encodeURIComponent(parts.join(' and '));
    const res = await driveFetch(
      accessToken,
      `${DRIVE_API}/files?q=${q}&fields=files(id,name)&pageSize=100`
    );
    const data = (await res.json()) as { files?: DriveFile[] };
    return filterUserDriveFiles(data.files ?? []).length;
  } catch {
    return 0;
  }
}

async function rankMatchingDriveFolders(
  accessToken: string,
  candidates: DriveFile[],
  role: FubarFolderRole,
  countMode: 'root_children' | 'user_files'
): Promise<DriveFile[]> {
  if (candidates.length <= 1) return candidates;

  const scored = await Promise.all(
    candidates.map(async (folder) => {
      const [marker, childCount] = await Promise.all([
        findVaultMarkerFile(accessToken, folder.id),
        countFolderEntriesForRanking(accessToken, folder.id, countMode),
      ]);
      return {
        folder,
        hasMarkerFile: Boolean(marker),
        hasMatchingAppProperty: folder.appProperties?.fubarRole === role,
        childCount,
      };
    })
  );

  return rankFolderCandidates(scored).map((entry) => entry.folder);
}

/**
 * Ranks all discovered `FUBAR-Jobs` root folders so the verified folder containing
 * `.fubar-vault.json` (or the most subfolders/files) is selected first.
 */
export async function selectBestFubarRootFolder(
  accessToken: string,
  candidates: DriveFile[]
): Promise<{ best: DriveFile | null; ranked: DriveFile[] }> {
  if (candidates.length === 0) {
    return { best: null, ranked: [] };
  }
  const ranked = await rankMatchingDriveFolders(accessToken, candidates, 'root', 'root_children');
  return { best: ranked[0] ?? null, ranked };
}

export async function findDocByName(
  accessToken: string,
  name: string,
  parentId: string
): Promise<DriveFile | null> {
  const q = encodeURIComponent(
    `mimeType = '${GOOGLE_DOC_MIME}' and name = '${escapeDriveQuery(
      name
    )}' and '${escapeDriveQuery(parentId)}' in parents and trashed = false`
  );
  const res = await driveFetch(
    accessToken,
    `${DRIVE_API}/files?q=${q}&fields=files(id,name,mimeType,webViewLink,modifiedTime)&pageSize=5`
  );
  const data = (await res.json()) as { files?: DriveFile[] };
  return data.files && data.files.length > 0 ? data.files[0] : null;
}

/**
 * Uploads clean semantic HTML via Drive v3 multipart upload and converts it to an editable Google Doc.
 */
export async function createEditableGoogleDoc(
  accessToken: string,
  parentFolderId: string,
  title: string,
  htmlContent: string
): Promise<DriveFile> {
  const boundary = `fubar_boundary_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const metadata = {
    name: title,
    mimeType: GOOGLE_DOC_MIME,
    parents: [parentFolderId],
  };

  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    '',
    htmlContent,
    `--${boundary}--`,
  ].join('\r\n');

  const res = await driveFetch(
    accessToken,
    `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id,name,mimeType,webViewLink`,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
  const created = (await res.json()) as DriveFile;
  return {
    ...created,
    webViewLink: created.webViewLink || `https://docs.google.com/document/d/${created.id}/edit`,
  };
}

export interface SubfolderIdOverrides {
  cvFolderId?: string;
  writingFolderId?: string;
  notesFolderId?: string;
}

/**
 * Given a resolved root folder, queries all child folders in one call to bind
 * `Current CV`, `Writing Examples`, and `Career Notes` without ever creating
 * duplicates (ranking duplicates by `.fubar-vault.json` marker and file count),
 * stamps `.fubar-vault.json` + `appProperties.fubarRole` on all verified folders,
 * and ensures `Verified Career Notes` exists inside `Career Notes`.
 */
export async function bindWorkspaceToRootFolder(
  accessToken: string,
  rootFolder: DriveFile,
  options?: {
    savedFolders?: WorkspaceFolders | null;
    manualOverrides?: SubfolderIdOverrides;
  }
): Promise<WorkspaceFolders> {
  const children = await listChildFolders(accessToken, rootFolder.id);
  const findMatchingChildren = (expectedName: string) =>
    children.filter((c) => c.name.trim().toLowerCase() === expectedName.toLowerCase());

  const resolveSubfolder = async (
    expectedName: string,
    role: Exclude<FubarFolderRole, 'root'>,
    manualId?: string,
    cachedId?: string
  ): Promise<DriveFile> => {
    if (manualId) {
      const manualMeta = await getDriveFileMetadata(accessToken, manualId);
      if (!manualMeta || manualMeta.mimeType !== FOLDER_MIME) {
        throw new Error(
          `Could not access the manual "${expectedName}" folder ID (${manualId}). Check the folder URL/ID and ensure it is accessible in your Google Drive.`
        );
      }
      return manualMeta;
    }

    const matches = findMatchingChildren(expectedName);
    if (matches.length === 1) {
      return matches[0];
    }
    if (matches.length > 1) {
      const ranked = await rankMatchingDriveFolders(accessToken, matches, role, 'user_files');
      return ranked[0];
    }

    if (cachedId) {
      const cachedMeta = await getDriveFileMetadata(accessToken, cachedId);
      if (cachedMeta && cachedMeta.mimeType === FOLDER_MIME) {
        return cachedMeta;
      }
    }

    return createFolder(accessToken, expectedName, rootFolder.id, { fubarRole: role });
  };

  const [cvFolder, writingFolder, notesFolder] = await Promise.all([
    resolveSubfolder(
      'Current CV',
      'current_cv',
      options?.manualOverrides?.cvFolderId,
      options?.savedFolders?.cvFolderId
    ),
    resolveSubfolder(
      'Writing Examples',
      'writing_examples',
      options?.manualOverrides?.writingFolderId,
      options?.savedFolders?.writingFolderId
    ),
    resolveSubfolder(
      'Career Notes',
      'career_notes',
      options?.manualOverrides?.notesFolderId,
      options?.savedFolders?.notesFolderId
    ),
  ]);

  // Stamp root and all 3 subfolders with .fubar-vault.json + appProperties.fubarRole
  await Promise.all([
    ensureFolderVaultMarker(accessToken, rootFolder, 'root'),
    ensureFolderVaultMarker(accessToken, cvFolder, 'current_cv'),
    ensureFolderVaultMarker(accessToken, writingFolder, 'writing_examples'),
    ensureFolderVaultMarker(accessToken, notesFolder, 'career_notes'),
  ]);

  let careerNotesDoc = options?.savedFolders?.careerNotesDocId
    ? await getDriveFileMetadata(accessToken, options.savedFolders.careerNotesDocId)
    : null;
  if (!careerNotesDoc) {
    careerNotesDoc = await findDocByName(accessToken, CAREER_NOTES_TITLE, notesFolder.id);
  }
  if (!careerNotesDoc) {
    const initialText =
      'Verified Career Notes\nConfirmed facts, timeline explanations, and clarifications verified by the candidate.';
    careerNotesDoc = await createEditableGoogleDoc(
      accessToken,
      notesFolder.id,
      CAREER_NOTES_TITLE,
      careerNotesTextToHtml(initialText)
    );
  }

  return {
    rootFolderId: rootFolder.id,
    rootFolderName: rootFolder.name,
    rootFolderLink:
      rootFolder.webViewLink || `https://drive.google.com/drive/folders/${rootFolder.id}`,
    cvFolderId: cvFolder.id,
    cvFolderName: cvFolder.name,
    writingFolderId: writingFolder.id,
    writingFolderName: writingFolder.name,
    notesFolderId: notesFolder.id,
    notesFolderName: notesFolder.name,
    careerNotesDocId: careerNotesDoc.id,
    careerNotesDocName: careerNotesDoc.name || CAREER_NOTES_TITLE,
    careerNotesDocLink:
      careerNotesDoc.webViewLink ||
      `https://docs.google.com/document/d/${careerNotesDoc.id}/edit`,
  };
}

/**
 * Ensures the fixed `FUBAR-Jobs` root folder (or a specifically selected root folder ID),
 * `Current CV`, `Writing Examples`, `Career Notes`, and `Verified Career Notes` Google Doc
 * all exist without creating duplicates, stamping every verified folder with `.fubar-vault.json`.
 */
export async function setupWorkspaceFolders(
  accessToken: string,
  existingRootId?: string
): Promise<WorkspaceFolders> {
  let rootFolder: DriveFile | null = null;
  if (existingRootId) {
    const meta = await getDriveFileMetadata(accessToken, existingRootId);
    if (meta && meta.mimeType === FOLDER_MIME) {
      rootFolder = meta;
    }
  }
  if (!rootFolder) {
    const matches = await findFubarRootFolders(accessToken);
    if (matches.length > 0) {
      const { best } = await selectBestFubarRootFolder(accessToken, matches);
      rootFolder = best;
    }
  }
  if (!rootFolder) {
    rootFolder = await createFolder(accessToken, FUBAR_ROOT_FOLDER_NAME, undefined, {
      fubarRole: 'root',
    });
  }

  return bindWorkspaceToRootFolder(accessToken, rootFolder);
}

/**
 * Automatic Cross-Device / New-Browser Discovery on Sign-In:
 * 1. Queries Drive for `name = 'FUBAR-Jobs' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`.
 * 2. Ranks matching folders by `.fubar-vault.json` confirmation marker and child count.
 * 3. If a cached `rootFolderId` exists and is still valid & non-trashed, keeps it; otherwise binds
 *    immediately to the highest-ranked `FUBAR-Jobs` folder without creating any duplicates.
 * 4. Stamps `.fubar-vault.json` on the root and all 3 subfolders (`Current CV`, `Writing Examples`, `Career Notes`).
 * 5. If no `FUBAR-Jobs` folder exists yet (brand-new user), returns `null` without creating anything prematurely.
 */
export async function detectExistingWorkspaceFolders(
  accessToken: string,
  savedFolders: WorkspaceFolders | null
): Promise<{ folders: WorkspaceFolders; matchingRoots: DriveFile[] } | null> {
  const rawMatches = await findFubarRootFolders(accessToken);
  const { best, ranked: matchingRoots } = await selectBestFubarRootFolder(accessToken, rawMatches);
  let rootFolder: DriveFile | null = null;

  if (savedFolders?.rootFolderId) {
    const cachedMeta = await getDriveFileMetadata(accessToken, savedFolders.rootFolderId);
    if (cachedMeta && cachedMeta.mimeType === FOLDER_MIME) {
      rootFolder = cachedMeta;
    }
  }
  if (!rootFolder && best) {
    rootFolder = best;
  }
  if (!rootFolder) {
    return null;
  }

  const folders = await bindWorkspaceToRootFolder(accessToken, rootFolder, {
    savedFolders,
  });

  return { folders, matchingRoots };
}

async function fetchFolderMetadataStrict(
  accessToken: string,
  folderId: string,
  label: string
): Promise<DriveFile> {
  const res = await fetch(
    `${DRIVE_API}/files/${encodeURIComponent(
      folderId
    )}?fields=id,name,mimeType,trashed,webViewLink,parents,modifiedTime,appProperties`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (res.status === 403 || res.status === 404) {
    throw new DriveFolderAccessError(
      `Unable to access the "${label}" Google Drive folder (HTTP ${res.status}). Because F.U.B.A.R. uses Google's privacy-first drive.file scope, folders created manually in Drive must be authorised once via Google Picker.`,
      res.status
    );
  }

  if (!res.ok) {
    let detail = `Google Drive API error (HTTP ${res.status})`;
    try {
      const json = (await res.json()) as { error?: { message?: string } };
      if (json?.error?.message) {
        detail = `Google Drive error (${res.status}): ${json.error.message}`;
      }
    } catch {
      // Keep default status detail
    }
    throw new Error(detail);
  }

  const data = (await res.json()) as DriveFile & { trashed?: boolean };
  if (data.trashed) {
    throw new Error(
      `The "${label}" Google Drive folder is in the trash. Restore it in Google Drive or choose another folder.`
    );
  }
  if (data.mimeType !== FOLDER_MIME) {
    throw new Error(
      `The "${label}" Google Drive link points to a file rather than a folder. Please paste a folder URL/ID or use Google Picker.`
    );
  }
  return data;
}

/**
 * Manual Relink override from Settings: parses Drive folder URLs or raw folder IDs,
 * validates that the root folder (and any optional subfolder overrides) exist and are
 * accessible under `drive.file`, and rebinds subfolders.
 */
export async function manualRelinkWorkspaceFolders(
  accessToken: string,
  inputs: {
    rootFolderInput: string;
    cvFolderInput?: string;
    writingFolderInput?: string;
    notesFolderInput?: string;
  }
): Promise<WorkspaceFolders> {
  const rootId = extractDriveFolderId(inputs.rootFolderInput);
  if (!rootId) {
    throw new Error(
      'Enter a valid Google Drive folder URL (e.g. https://drive.google.com/drive/folders/...) or Folder ID.'
    );
  }

  const rootMeta = await fetchFolderMetadataStrict(accessToken, rootId, FUBAR_ROOT_FOLDER_NAME);

  const parseOptional = (raw: string | undefined, label: string): string | undefined => {
    const trimmed = raw?.trim();
    if (!trimmed) return undefined;
    const id = extractDriveFolderId(trimmed);
    if (!id) {
      throw new Error(`Invalid Google Drive URL or Folder ID for "${label}".`);
    }
    return id;
  };

  const cvOverrideId = parseOptional(inputs.cvFolderInput, 'Current CV');
  const writingOverrideId = parseOptional(inputs.writingFolderInput, 'Writing Examples');
  const notesOverrideId = parseOptional(inputs.notesFolderInput, 'Career Notes');

  if (cvOverrideId) {
    await fetchFolderMetadataStrict(accessToken, cvOverrideId, 'Current CV');
  }
  if (writingOverrideId) {
    await fetchFolderMetadataStrict(accessToken, writingOverrideId, 'Writing Examples');
  }
  if (notesOverrideId) {
    await fetchFolderMetadataStrict(accessToken, notesOverrideId, 'Career Notes');
  }

  return bindWorkspaceToRootFolder(accessToken, rootMeta, {
    manualOverrides: {
      cvFolderId: cvOverrideId,
      writingFolderId: writingOverrideId,
      notesFolderId: notesOverrideId,
    },
  });
}

export async function listFolderFiles(
  accessToken: string,
  folderId: string
): Promise<DriveFile[]> {
  const q = encodeURIComponent(
    `'${escapeDriveQuery(folderId)}' in parents and trashed = false and mimeType != '${FOLDER_MIME}' and name != '${escapeDriveQuery(
      FUBAR_VAULT_MARKER_FILENAME
    )}'`
  );
  const res = await driveFetch(
    accessToken,
    `${DRIVE_API}/files?q=${q}&fields=files(id,name,mimeType,size,modifiedTime,webViewLink)&orderBy=modifiedTime desc&pageSize=100`
  );
  const data = (await res.json()) as { files?: DriveFile[] };
  return filterUserDriveFiles(data.files ?? []);
}

export async function listDriveFolders(
  accessToken: string,
  parentId?: string
): Promise<DriveFile[]> {
  const parts = [`mimeType = '${FOLDER_MIME}'`, 'trashed = false'];
  if (parentId) {
    parts.push(`'${escapeDriveQuery(parentId)}' in parents`);
  }
  const q = encodeURIComponent(parts.join(' and '));
  const res = await driveFetch(
    accessToken,
    `${DRIVE_API}/files?q=${q}&fields=files(id,name,mimeType,webViewLink,modifiedTime,appProperties)&orderBy=modifiedTime desc&pageSize=50`
  );
  const data = (await res.json()) as { files?: DriveFile[] };
  return data.files ?? [];
}

export async function uploadFileToFolder(
  accessToken: string,
  folderId: string,
  file: File
): Promise<DriveFile> {
  const metadata = {
    name: file.name,
    parents: [folderId],
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', file);

  const res = await driveFetch(
    accessToken,
    `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink`,
    {
      method: 'POST',
      body: form,
    }
  );
  return (await res.json()) as DriveFile;
}

export async function deleteDriveFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  // Move to trash rather than irreversible purge where possible, or delete
  await driveFetch(accessToken, `${DRIVE_API}/files/${encodeURIComponent(fileId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ trashed: true }),
  });
}

export async function readCareerNotesDoc(
  accessToken: string,
  docId: string,
  mimeType?: string
): Promise<string> {
  const resolvedMime =
    mimeType || (await getDriveFileMetadata(accessToken, docId))?.mimeType || GOOGLE_DOC_MIME;

  if (resolvedMime === GOOGLE_DOC_MIME) {
    const res = await driveFetch(
      accessToken,
      `${DRIVE_API}/files/${encodeURIComponent(docId)}/export?mimeType=text/plain`
    );
    return (await res.text()).replace(/^\uFEFF/, '').trim();
  }

  const res = await driveFetch(
    accessToken,
    `${DRIVE_API}/files/${encodeURIComponent(docId)}?alt=media`
  );
  return (await res.text()).replace(/^\uFEFF/, '').trim();
}

export async function updateCareerNotesDoc(
  accessToken: string,
  docId: string,
  plainTextContent: string,
  mimeType?: string
): Promise<void> {
  const resolvedMime =
    mimeType || (await getDriveFileMetadata(accessToken, docId))?.mimeType || GOOGLE_DOC_MIME;

  if (resolvedMime === GOOGLE_DOC_MIME) {
    const html = careerNotesTextToHtml(plainTextContent);
    await driveFetch(
      accessToken,
      `${DRIVE_UPLOAD_API}/files/${encodeURIComponent(docId)}?uploadType=media`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'text/html; charset=UTF-8',
        },
        body: html,
      }
    );
    return;
  }

  await driveFetch(
    accessToken,
    `${DRIVE_UPLOAD_API}/files/${encodeURIComponent(docId)}?uploadType=media`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type':
          resolvedMime === 'application/json'
            ? 'application/json; charset=UTF-8'
            : 'text/plain; charset=UTF-8',
      },
      body: plainTextContent,
    }
  );
}

/**
 * Reads a Drive file into either native PDF base64 (for Gemini `inlineData`)
 * or extracted UTF-8 text (via Google Docs export, mammoth for `.docx`, or direct UTF-8 for `.txt`/`.md`).
 */
export async function readDriveSourceDocument(
  accessToken: string,
  file: DriveFile
): Promise<ParsedSourceDocument> {
  const lower = file.name.toLowerCase();

  if (file.mimeType === GOOGLE_DOC_MIME) {
    const res = await driveFetch(
      accessToken,
      `${DRIVE_API}/files/${encodeURIComponent(file.id)}/export?mimeType=text/plain`
    );
    const text = (await res.text()).replace(/^\uFEFF/, '').trim();
    return {
      id: file.id,
      name: file.name,
      mimeType: file.mimeType,
      kind: 'text',
      text,
    };
  }

  const mediaRes = await driveFetch(
    accessToken,
    `${DRIVE_API}/files/${encodeURIComponent(file.id)}?alt=media`
  );

  if (file.mimeType === 'application/pdf' || lower.endsWith('.pdf')) {
    const buffer = await mediaRes.arrayBuffer();
    return {
      id: file.id,
      name: file.name,
      mimeType: 'application/pdf',
      kind: 'pdf_base64',
      base64Data: arrayBufferToBase64(buffer),
    };
  }

  if (
    file.mimeType ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    lower.endsWith('.docx')
  ) {
    const buffer = await mediaRes.arrayBuffer();
    const text = await extractDocxText(buffer);
    return {
      id: file.id,
      name: file.name,
      mimeType: file.mimeType,
      kind: 'text',
      text,
    };
  }

  const text = await mediaRes.text();
  return {
    id: file.id,
    name: file.name,
    mimeType: file.mimeType || 'text/plain',
    kind: 'text',
    text: text.trim(),
  };
}

/**
 * Creates the `{job_title}-{date}-{job_source}` subfolder inside Root Folder,
 * uploads `{job_title} - CV` and `{job_title} - Cover Letter` as editable Google Docs,
 * and saves an `Application Details` Google Doc containing the Job Posting URL and metadata.
 */
export async function exportTailoredDocsToDrive(
  accessToken: string,
  rootFolderId: string,
  folderName: string,
  jobTitle: string,
  cv: TailoredCV,
  coverLetter: TailoredCoverLetter,
  jobMeta?: {
    date: string;
    jobSource: string;
    jobUrl?: string;
    compatibility?: JobCompatibility;
    initialCompatibilityScore?: number;
  }
): Promise<ExportedDocsResult> {
  const appFolder = await findOrCreateFolder(accessToken, folderName, rootFolderId);

  const cvTitle = `${jobTitle.trim()} - CV`;
  const coverLetterTitle = `${jobTitle.trim()} - Cover Letter`;
  const cleanJobUrl = sanitizeHttpUrl(jobMeta?.jobUrl);
  const shouldCreateDetailsDoc = Boolean(cleanJobUrl || jobMeta?.compatibility);

  const uploadPromises: [
    Promise<DriveFile>,
    Promise<DriveFile>,
    Promise<DriveFile | null>,
  ] = [
    createEditableGoogleDoc(accessToken, appFolder.id, cvTitle, buildCvHtml(cv)),
    createEditableGoogleDoc(
      accessToken,
      appFolder.id,
      coverLetterTitle,
      buildCoverLetterHtml(coverLetter)
    ),
    shouldCreateDetailsDoc
      ? createEditableGoogleDoc(
          accessToken,
          appFolder.id,
          'Application Details',
          buildApplicationDetailsHtml({
            jobTitle,
            date: jobMeta?.date ?? '',
            jobSource: jobMeta?.jobSource ?? '',
            jobUrl: cleanJobUrl,
            folderName: appFolder.name,
            compatibility: jobMeta?.compatibility,
            initialCompatibilityScore: jobMeta?.initialCompatibilityScore,
          })
        )
      : Promise.resolve(null),
  ];

  const [cvDoc, coverLetterDoc, detailsDoc] = await Promise.all(uploadPromises);

  return {
    folderId: appFolder.id,
    folderName: appFolder.name,
    folderLink:
      appFolder.webViewLink || `https://drive.google.com/drive/folders/${appFolder.id}`,
    cvDocId: cvDoc.id,
    cvDocName: cvDoc.name,
    cvDocLink: cvDoc.webViewLink || `https://docs.google.com/document/d/${cvDoc.id}/edit`,
    coverLetterDocId: coverLetterDoc.id,
    coverLetterDocName: coverLetterDoc.name,
    coverLetterDocLink:
      coverLetterDoc.webViewLink ||
      `https://docs.google.com/document/d/${coverLetterDoc.id}/edit`,
    detailsDocId: detailsDoc?.id,
    detailsDocName: detailsDoc?.name,
    detailsDocLink: detailsDoc
      ? detailsDoc.webViewLink || `https://docs.google.com/document/d/${detailsDoc.id}/edit`
      : undefined,
    jobUrl: cleanJobUrl || undefined,
  };
}
