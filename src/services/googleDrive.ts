import type {
  DriveFile,
  ExportedDocsResult,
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
import { arrayBufferToBase64, extractDocxText } from '../utils/fileParser';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

export const FOLDER_MIME = 'application/vnd.google-apps.folder';
export const GOOGLE_DOC_MIME = 'application/vnd.google-apps.document';
export const CAREER_NOTES_TITLE = 'Verified Career Notes';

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
  } else {
    parts.push("'root' in parents");
  }

  const q = encodeURIComponent(parts.join(' and '));
  const res = await driveFetch(
    accessToken,
    `${DRIVE_API}/files?q=${q}&fields=files(id,name,mimeType,webViewLink,modifiedTime)&pageSize=5&orderBy=modifiedTime desc`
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

/**
 * Ensures the Root Folder, `Current CV`, `Writing Examples`, `Career Notes`,
 * and `Verified Career Notes` Google Doc all exist without creating duplicates.
 */
export async function setupWorkspaceFolders(
  accessToken: string,
  rootFolderName: string,
  existingRootId?: string
): Promise<WorkspaceFolders> {
  let rootFolder: DriveFile | null = null;
  if (existingRootId) {
    rootFolder = await getDriveFileMetadata(accessToken, existingRootId);
  }
  if (!rootFolder) {
    rootFolder = await findOrCreateFolder(accessToken, rootFolderName.trim() || 'Job Applications');
  }

  const [cvFolder, writingFolder, notesFolder] = await Promise.all([
    findOrCreateFolder(accessToken, 'Current CV', rootFolder.id),
    findOrCreateFolder(accessToken, 'Writing Examples', rootFolder.id),
    findOrCreateFolder(accessToken, 'Career Notes', rootFolder.id),
  ]);

  let careerNotesDoc = await findDocByName(accessToken, CAREER_NOTES_TITLE, notesFolder.id);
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
 * Automatically reconnects to an existing Root Folder and its three subfolders on startup
 * WITHOUT creating any new folders or duplicates.
 */
export async function detectExistingWorkspaceFolders(
  accessToken: string,
  rootFolderName: string,
  savedFolders: WorkspaceFolders | null
): Promise<WorkspaceFolders | null> {
  let rootFolder: DriveFile | null = null;

  if (savedFolders?.rootFolderId) {
    rootFolder = await getDriveFileMetadata(accessToken, savedFolders.rootFolderId);
  }
  if (!rootFolder) {
    rootFolder = await findFolderByName(accessToken, rootFolderName);
  }
  if (!rootFolder) {
    return null;
  }

  const [cvFolder, writingFolder, notesFolder] = await Promise.all([
    savedFolders?.cvFolderId
      ? getDriveFileMetadata(accessToken, savedFolders.cvFolderId).then(
          (f) => f ?? findFolderByName(accessToken, 'Current CV', rootFolder!.id)
        )
      : findFolderByName(accessToken, 'Current CV', rootFolder.id),
    savedFolders?.writingFolderId
      ? getDriveFileMetadata(accessToken, savedFolders.writingFolderId).then(
          (f) => f ?? findFolderByName(accessToken, 'Writing Examples', rootFolder!.id)
        )
      : findFolderByName(accessToken, 'Writing Examples', rootFolder.id),
    savedFolders?.notesFolderId
      ? getDriveFileMetadata(accessToken, savedFolders.notesFolderId).then(
          (f) => f ?? findFolderByName(accessToken, 'Career Notes', rootFolder!.id)
        )
      : findFolderByName(accessToken, 'Career Notes', rootFolder.id),
  ]);

  if (!cvFolder || !writingFolder || !notesFolder) {
    return null;
  }

  let careerNotesDoc = savedFolders?.careerNotesDocId
    ? await getDriveFileMetadata(accessToken, savedFolders.careerNotesDocId)
    : null;
  if (!careerNotesDoc) {
    careerNotesDoc = await findDocByName(accessToken, CAREER_NOTES_TITLE, notesFolder.id);
  }
  if (!careerNotesDoc) {
    // Create the Career Notes doc only if the three folders already exist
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
  jobMeta?: { date: string; jobSource: string; jobUrl?: string }
): Promise<ExportedDocsResult> {
  const appFolder = await findOrCreateFolder(accessToken, folderName, rootFolderId);

  const cvTitle = `${jobTitle.trim()} - CV`;
  const coverLetterTitle = `${jobTitle.trim()} - Cover Letter`;
  const cleanJobUrl = sanitizeHttpUrl(jobMeta?.jobUrl);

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
    cleanJobUrl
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
