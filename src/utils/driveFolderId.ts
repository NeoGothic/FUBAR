export const FUBAR_ROOT_FOLDER_NAME = 'FUBAR-Jobs';

const DRIVE_ID_PATTERN = /^[a-zA-Z0-9_-]{10,}$/;

/**
 * Extracts a Google Drive folder ID from either:
 * - A raw Drive folder ID (e.g. `1AbCdEfGhIjKlMnOpQrStUvWxYz`)
 * - A standard Drive folder URL (`https://drive.google.com/drive/folders/{id}`, `/drive/u/0/folders/{id}`, `/drive/mobile/folders/{id}`)
 * - A Drive open/share URL (`https://drive.google.com/open?id={id}`)
 *
 * Returns `null` if the input cannot be parsed as a valid Drive folder ID.
 */
export function extractDriveFolderId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Handle full Google Drive URLs
  if (/^https?:\/\//i.test(trimmed) || trimmed.includes('drive.google.com')) {
    const candidateUrl = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      const parsed = new URL(candidateUrl);
      if (!parsed.hostname.toLowerCase().endsWith('google.com')) {
        return null;
      }

      // Match /folders/{id} in paths like /drive/folders/{id} or /drive/u/0/folders/{id}
      const folderMatch = parsed.pathname.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
      if (folderMatch && folderMatch[1]) {
        return folderMatch[1];
      }

      // Match ?id={id}
      const queryId = parsed.searchParams.get('id')?.trim();
      if (queryId && DRIVE_ID_PATTERN.test(queryId)) {
        return queryId;
      }

      return null;
    } catch {
      return null;
    }
  }

  // Raw Drive folder ID
  return DRIVE_ID_PATTERN.test(trimmed) ? trimmed : null;
}
