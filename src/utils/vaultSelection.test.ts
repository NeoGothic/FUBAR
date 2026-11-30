import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { DriveFile } from '../types';
import {
  buildVaultMarkerPayload,
  DEFAULT_GOOGLE_CLIENT_ID,
  filterUserDriveFiles,
  FUBAR_VAULT_MARKER_FILENAME,
  isLegacyGoogleClientId,
  isVaultMarkerFile,
  rankFolderCandidates,
  resolveMigratedGoogleClientId,
  selectBestFolderCandidate,
} from './vaultSelection';

describe('vaultSelection & legacy OAuth migration helpers', () => {
  it('migrates the retired 85929324619-... Client ID to the new 197116676262-... default', () => {
    const oldId = '85929324619-7v0ft65m0klvgt4prgv9sdiu5mrstg32.apps.googleusercontent.com';
    assert.equal(isLegacyGoogleClientId(oldId), true);
    assert.equal(isLegacyGoogleClientId(DEFAULT_GOOGLE_CLIENT_ID), false);
    assert.equal(isLegacyGoogleClientId('999111222333-custom.apps.googleusercontent.com'), false);

    const migrated = resolveMigratedGoogleClientId(oldId);
    assert.deepEqual(migrated, {
      clientId: DEFAULT_GOOGLE_CLIENT_ID,
      migrated: true,
      isCustom: false,
    });

    const empty = resolveMigratedGoogleClientId('');
    assert.deepEqual(empty, {
      clientId: DEFAULT_GOOGLE_CLIENT_ID,
      migrated: false,
      isCustom: false,
    });

    const custom = resolveMigratedGoogleClientId(
      '999111222333-custom.apps.googleusercontent.com'
    );
    assert.deepEqual(custom, {
      clientId: '999111222333-custom.apps.googleusercontent.com',
      migrated: false,
      isCustom: true,
    });
  });

  it('hides .fubar-vault.json marker files from all user file listings (case-insensitive)', () => {
    assert.equal(isVaultMarkerFile({ name: FUBAR_VAULT_MARKER_FILENAME }), true);
    assert.equal(isVaultMarkerFile({ name: '  .FUBAR-VAULT.JSON  ' }), true);
    assert.equal(isVaultMarkerFile({ name: 'Master_CV_2026.pdf' }), false);

    const files: DriveFile[] = [
      { id: '1', name: '.fubar-vault.json', mimeType: 'application/json' },
      { id: '2', name: 'Master_CV_2026.pdf', mimeType: 'application/pdf' },
      { id: '3', name: '.FUBAR-VAULT.json', mimeType: 'application/json' },
      { id: '4', name: 'Cover_Letter_Sample.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
    ];

    const visible = filterUserDriveFiles(files);
    assert.deepEqual(
      visible.map((f) => f.id),
      ['2', '4']
    );
  });

  it('builds valid .fubar-vault.json confirmation payloads for each folder role', () => {
    const payload = buildVaultMarkerPayload('current_cv', '2026-11-30T10:00:00.000Z');
    assert.deepEqual(payload, {
      app: 'F.U.B.A.R.',
      role: 'current_cv',
      verifiedAt: '2026-11-30T10:00:00.000Z',
    });
  });

  it('selects the folder containing .fubar-vault.json over unmarked folders even if newer', () => {
    const winner = selectBestFolderCandidate([
      {
        folder: {
          id: 'newer-empty-dup',
          name: 'FUBAR-Jobs',
          mimeType: 'application/vnd.google-apps.folder',
          modifiedTime: '2026-11-30T12:00:00.000Z',
        },
        hasMarkerFile: false,
        hasMatchingAppProperty: false,
        childCount: 5,
      },
      {
        folder: {
          id: 'verified-vault',
          name: 'FUBAR-Jobs',
          mimeType: 'application/vnd.google-apps.folder',
          modifiedTime: '2026-10-01T12:00:00.000Z',
        },
        hasMarkerFile: true,
        hasMatchingAppProperty: true,
        childCount: 3,
      },
    ]);

    assert.equal(winner?.id, 'verified-vault');
  });

  it('falls back to matching appProperties, then highest file/subfolder count, then newest modifiedTime', () => {
    const ranked = rankFolderCandidates([
      {
        folder: {
          id: 'empty-new',
          name: 'Current CV',
          mimeType: 'application/vnd.google-apps.folder',
          modifiedTime: '2026-11-30T12:00:00.000Z',
        },
        hasMarkerFile: false,
        hasMatchingAppProperty: false,
        childCount: 0,
      },
      {
        folder: {
          id: 'populated-older',
          name: 'Current CV',
          mimeType: 'application/vnd.google-apps.folder',
          modifiedTime: '2026-11-01T12:00:00.000Z',
        },
        hasMarkerFile: false,
        hasMatchingAppProperty: false,
        childCount: 4,
      },
      {
        folder: {
          id: 'tagged-folder',
          name: 'Current CV',
          mimeType: 'application/vnd.google-apps.folder',
          modifiedTime: '2026-10-15T12:00:00.000Z',
        },
        hasMarkerFile: false,
        hasMatchingAppProperty: true,
        childCount: 1,
      },
    ]);

    assert.deepEqual(
      ranked.map((r) => r.folder.id),
      ['tagged-folder', 'populated-older', 'empty-new']
    );
  });

  it('picks the folder with the most user files when neither duplicate has a marker yet', () => {
    const winner = selectBestFolderCandidate([
      {
        folder: {
          id: 'dup-0-files',
          name: 'Current CV',
          mimeType: 'application/vnd.google-apps.folder',
          modifiedTime: '2026-11-30T12:00:00.000Z',
        },
        hasMarkerFile: false,
        hasMatchingAppProperty: false,
        childCount: 0,
      },
      {
        folder: {
          id: 'real-3-files',
          name: 'Current CV',
          mimeType: 'application/vnd.google-apps.folder',
          modifiedTime: '2026-09-10T12:00:00.000Z',
        },
        hasMarkerFile: false,
        hasMatchingAppProperty: false,
        childCount: 3,
      },
    ]);

    assert.equal(winner?.id, 'real-3-files');
  });
});
