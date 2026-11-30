import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { DriveFile } from '../types';
import {
  extractGoogleAppIdFromClientId,
  mergeUniqueDriveFiles,
  normalizePickedDriveFiles,
} from './googlePicker';
import { DriveFolderAccessError, isDriveFolderAccessError } from './googleDrive';

describe('googlePicker & drive.file access helpers', () => {
  it('extracts numeric Cloud Project Number (App ID) from Google OAuth Client IDs', () => {
    assert.equal(
      extractGoogleAppIdFromClientId(
        '197116676262-c36bkhj3tn67o1iu17bf12h1a1dpv4ai.apps.googleusercontent.com'
      ),
      '197116676262'
    );
    assert.equal(
      extractGoogleAppIdFromClientId('  555123456789-abc123.apps.googleusercontent.com '),
      '555123456789'
    );
    assert.equal(extractGoogleAppIdFromClientId('not-a-valid-client-id'), null);
    assert.equal(extractGoogleAppIdFromClientId(''), null);
    assert.equal(extractGoogleAppIdFromClientId(undefined), null);
  });

  it('identifies DriveFolderAccessError cleanly for HTTP 403/404 drive.file restrictions', () => {
    const err404 = new DriveFolderAccessError('Unable to access folder.', 404);
    const err403 = new DriveFolderAccessError('Permission denied.', 403);
    const genericErr = new Error('Network offline');

    assert.equal(isDriveFolderAccessError(err404), true);
    assert.equal(err404.status, 404);
    assert.equal(err404.code, 'DRIVE_FILE_PERMISSION_REQUIRED');

    assert.equal(isDriveFolderAccessError(err403), true);
    assert.equal(err403.status, 403);

    assert.equal(isDriveFolderAccessError(genericErr), false);
    assert.equal(isDriveFolderAccessError(null), false);
  });

  it('normalizes multi-select picked files while excluding folders, marker files, and duplicates', () => {
    const picked = normalizePickedDriveFiles([
      {
        id: 'file-cv-1',
        name: 'Master_CV_2026.pdf',
        mimeType: 'application/pdf',
        url: 'https://drive.google.com/file/d/file-cv-1/view',
        sizeBytes: 184320,
      },
      {
        id: 'file-cv-1',
        name: 'Master_CV_2026.pdf',
        mimeType: 'application/pdf',
      },
      {
        id: 'folder-ignored',
        name: 'Archive',
        mimeType: 'application/vnd.google-apps.folder',
      },
      {
        id: 'marker-ignored',
        name: '.fubar-vault.json',
        mimeType: 'application/json',
      },
      {
        id: 'file-doc-2',
        name: 'Senior PM CV',
        mimeType: 'application/vnd.google-apps.document',
      },
      {
        name: 'Missing ID',
        mimeType: 'text/plain',
      },
    ]);

    assert.equal(picked.length, 2);
    assert.deepEqual(
      picked.map((p) => p.id),
      ['file-cv-1', 'file-doc-2']
    );
    assert.equal(picked[0].sizeBytes, 184320);
  });

  it('merges folder listings with picked files without duplicates or marker files', () => {
    const listed: DriveFile[] = [
      {
        id: 'file-1',
        name: 'Master_CV_2026.pdf',
        mimeType: 'application/pdf',
        size: '204800',
      },
      {
        id: 'marker-1',
        name: '.fubar-vault.json',
        mimeType: 'application/json',
      },
    ];
    const picked: DriveFile[] = [
      {
        id: 'file-1',
        name: 'Master_CV_2026.pdf',
        mimeType: 'application/pdf',
      },
      {
        id: 'file-2',
        name: 'Legacy_Cover_Letter.docx',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        size: '45120',
      },
    ];

    const merged = mergeUniqueDriveFiles(listed, picked);
    assert.deepEqual(
      merged.map((f) => f.id),
      ['file-1', 'file-2']
    );
    // Primary metadata (with size) preserved for overlapping file-1
    assert.equal(merged[0].size, '204800');
  });
});
