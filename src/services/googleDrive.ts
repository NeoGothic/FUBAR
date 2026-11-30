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

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

export const FOLDER_MIME = 'application/vnd.google-apps.folder';
export const GOOGLE_DOC_MIME = 'application/vnd.google-apps.document';
export const CAREER_NOTES_TITLE = 'Verified Career Notes';
export { FUBAR_ROOT_FOLDER_NAME };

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
      )}?fields=id,name,mimeType,trashed,webViewLink,parents`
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
    `${DRIVE_API}/files?q=${q}&fields=files(id,name,mimeType,webViewLink,modifiedTime)&pageSize=25&orderBy=modifiedTime desc`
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
    `${DRIVE_API}/files?q=${q}&fields=files(id,name,mimeType,webViewLink,modifiedTime)&pageSize=50&orderBy=modifiedTime desc`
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
    `${DRIVE_API}/files?q=${q}&fields=files(id,name,mimeType,webViewLink,modifiedTime)&pageSize=10&orderBy=modifiedTime desc`
  );
  const data = (await res.json()) as { files?: DriveFile[] };
  return data.files && data.files.length > 0 ? data.files[0] : null;
}

export async function createFolder(
  accessToken: string,
  name: string,
  parentId?: string
): Promise<DriveFile> {
  const metadata: Record<string, unknown> = {
    name,
    mimeType: FOLDER_MIME,
  };
  if (parentId) {
    metadata.parents = [parentId];
  }

  const res = await driveFetch(
    accessToken,
    `${DRIVE_API}/files?fields=id,name,mimeType,webViewLink,modifiedTime`,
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
 * Given a resolved root folder, queries its child folders in one call to bind
 * `Current CV`, `Writing Examples`, and `Career Notes` (creating any missing subfolder
 * only if it does not yet exist) plus `Verified Career Notes` inside `Career Notes`.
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
  const findChild = (expectedName: string) =>
    children.find((c) => c.name.trim().toLowerCase() === expectedName.toLowerCase()) ?? null;

  const resolveSubfolder = async (
    expectedName: string,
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

    const childMatch = findChild(expectedName);
    if (childMatch) return childMatch;

    if (cachedId) {
      const cachedMeta = await getDriveFileMetadata(accessToken, cachedId);
      if (cachedMeta && cachedMeta.mimeType === FOLDER_MIME) {
        return cachedMeta;
      }
    }

    return createFolder(accessToken, expectedName, rootFolder.id);
  };

  const [cvFolder, writingFolder, notesFolder] = await Promise.all([
    resolveSubfolder(
      'Current CV',
      options?.manualOverrides?.cvFolderId,
      options?.savedFolders?.cvFolderId
    ),
    resolveSubfolder(
      'Writing Examples',
      options?.manualOverrides?.writingFolderId,
      options?.savedFolders?.writingFolderId
    ),
    resolveSubfolder(
      'Career Notes',
      options?.manualOverrides?.notesFolderId,
      options?.savedFolders?.notesFolderId
    ),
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
    careerNotesDocLink:
      careerNotesDoc.webViewLink ||
      `https://docs.google.com/document/d/${careerNotesDoc.id}/edit`,
  };
}

/**
 * Ensures the fixed `FUBAR-Jobs` root folder (or a specifically selected root folder ID),
 * `Current CV`, `Writing Examples`, `Career Notes`, and `Verified Career Notes` Google Doc
 * all exist without creating duplicates.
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
    rootFolder = matches[0] ?? (await createFolder(accessToken, FUBAR_ROOT_FOLDER_NAME));
  }

  return bindWorkspaceToRootFolder(accessToken, rootFolder);
}

/**
 * Automatic Cross-Device / New-Browser Discovery on Sign-In:
 * 1. If a cached `rootFolderId` exists in localStorage, verifies it is still valid & non-trashed.
 * 2. Otherwise queries Drive for `name = 'FUBAR-Jobs' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`.
 * 3. If found, automatically binds `Current CV`, `Writing Examples`, and `Career Notes`
 *    (creating any missing subfolder only if one of the three doesn't exist yet).
 * 4. If no `FUBAR-Jobs` folder exists yet (brand-new user), returns `null` without creating anything prematurely.
 */
export async function detectExistingWorkspaceFolders(
  accessToken: string,
  savedFolders: WorkspaceFolders | null
): Promise<{ folders: WorkspaceFolders; matchingRoots: DriveFile[] } | null> {
  const matchingRoots = await findFubarRootFolders(accessToken);
  let rootFolder: DriveFile | null = null;

  if (savedFolders?.rootFolderId) {
    const cachedMeta = await getDriveFileMetadata(accessToken, savedFolders.rootFolderId);
    if (cachedMeta && cachedMeta.mimeType === FOLDER_MIME) {
      rootFolder = cachedMeta;
    }
  }
  if (!rootFolder && matchingRoots.length > 0) {
    rootFolder = matchingRoots[0];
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
    )}?fields=id,name,mimeType,trashed,webViewLink,parents`,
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
    `'${escapeDriveQuery(folderId)}' in parents and trashed = false and mimeType != '${FOLDER_MIME}'`
  );
  const res = await driveFetch(
    accessToken,
    `${DRIVE_API}/files?q=${q}&fields=files(id,name,mimeType,size,modifiedTime,webViewLink)&orderBy=modifiedTime desc&pageSize=100`
  );
  const data = (await res.json()) as { files?: DriveFile[] };
  return data.files ?? [];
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
    `${DRIVE_API}/files?q=${q}&fields=files(id,name,mimeType,webViewLink,modifiedTime)&orderBy=modifiedTime desc&pageSize=50`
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
  docId: string
): Promise<string> {
  const res = await driveFetch(
    accessToken,
    `${DRIVE_API}/files/${encodeURIComponent(docId)}/export?mimeType=text/plain`
  );
  return (await res.text()).replace(/^\uFEFF/, '').trim();
}

export async function updateCareerNotesDoc(
  accessToken: string,
  docId: string,
  plainTextContent: string
): Promise<void> {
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
