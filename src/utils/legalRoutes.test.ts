import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getCanonicalLegalPath, resolveLegalPage } from './legalRoutes.ts';

describe('legalRoutes', () => {
  it('resolveLegalPage matches /Privacy and /TOS case-insensitively with optional trailing slash', () => {
    assert.equal(resolveLegalPage('/Privacy'), 'privacy');
    assert.equal(resolveLegalPage('/privacy'), 'privacy');
    assert.equal(resolveLegalPage('/PRIVACY/'), 'privacy');
    assert.equal(resolveLegalPage('/TOS'), 'tos');
    assert.equal(resolveLegalPage('/tos'), 'tos');
    assert.equal(resolveLegalPage('/ToS///'), 'tos');
  });

  it('resolveLegalPage returns null for root and non-legal paths', () => {
    assert.equal(resolveLegalPage('/'), null);
    assert.equal(resolveLegalPage(''), null);
    assert.equal(resolveLegalPage('/settings'), null);
    assert.equal(resolveLegalPage('/privacy/extra'), null);
  });

  it('getCanonicalLegalPath returns exact /Privacy and /TOS paths', () => {
    assert.equal(getCanonicalLegalPath('privacy'), '/Privacy');
    assert.equal(getCanonicalLegalPath('tos'), '/TOS');
  });
});
