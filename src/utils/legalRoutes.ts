export type LegalPage = 'privacy' | 'tos' | null;

/**
 * Resolves a browser pathname to a dedicated legal page (case-insensitive).
 * Matches `/Privacy`, `/privacy`, `/TOS`, `/tos` (with or without trailing slashes).
 */
export function resolveLegalPage(pathname: string): LegalPage {
  const normalized = pathname.trim().replace(/\/+$/, '').toLowerCase();
  if (normalized === '/privacy') return 'privacy';
  if (normalized === '/tos') return 'tos';
  return null;
}

export function getCanonicalLegalPath(page: Exclude<LegalPage, null>): '/Privacy' | '/TOS' {
  return page === 'privacy' ? '/Privacy' : '/TOS';
}
