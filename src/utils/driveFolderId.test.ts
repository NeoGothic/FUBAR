import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { extractDriveFolderId, FUBAR_ROOT_FOLDER_NAME } from './driveFolderId.ts';

describe('driveFolderId', () => {
  it('FUBAR_ROOT_FOLDER_NAME is strictly FUBAR-Jobs', () => {
    assert.equal(FUBAR_ROOT_FOLDER_NAME, 'FUBAR-Jobs');
  });

  it('extractDriveFolderId parses standard and multi-account Google Drive folder URLs', () => {
    assert.equal(
      extractDriveFolderId('https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz'),
      '1AbCdEfGhIjKlMnOpQrStUvWxYz'
    );
    assert.equal(
      extractDriveFolderId(
        'https://drive.google.com/drive/u/0/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz?usp=sharing'
      ),
      '1AbCdEfGhIjKlMnOpQrStUvWxYz'
    );
    assert.equal(
      extractDriveFolderId(
        'https://drive.google.com/drive/mobile/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz/'
      ),
      '1AbCdEfGhIjKlMnOpQrStUvWxYz'
    );
    assert.equal(
      extractDriveFolderId('https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrStUvWxYz'),
      '1AbCdEfGhIjKlMnOpQrStUvWxYz'
    );
  });

  it('extractDriveFolderId accepts raw Drive folder IDs and rejects invalid strings', () => {
    assert.equal(
      extractDriveFolderId('  1AbCdEfGhIjKlMnOpQrStUvWxYz_123  '),
      '1AbCdEfGhIjKlMnOpQrStUvWxYz_123'
    );
    assert.equal(extractDriveFolderId(''), null);
    assert.equal(extractDriveFolderId('short'), null);
    assert.equal(extractDriveFolderId('https://example.com/drive/folders/1AbCdEfGhIjKlMn'), null);
    assert.equal(extractDriveFolderId('https://drive.google.com/drive/my-drive'), null);
  });
});
