import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { extractGoogleAppIdFromClientId } from './googlePicker';
import { DriveFolderAccessError, isDriveFolderAccessError } from './googleDrive';

describe('googlePicker & drive.file access helpers', () => {
  it('extracts numeric Cloud Project Number (App ID) from Google OAuth Client IDs', () => {
    assert.equal(
      extractGoogleAppIdFromClientId(
        '197116676262-c36bkhj3tn67o1iu17bf12h1a1dpv4ai.apps.googleusercontent.com'
      ),
      '197116676262'
    );
    assert.equal(extractGoogleAppIdFromClientId('  555123456789-abc123.apps.googleusercontent.com '), '555123456789');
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
});
