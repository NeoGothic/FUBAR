import { CheckCircle2, AlertCircle, Settings, ShieldCheck } from 'lucide-react';
import type { ConnectionStatus, MainView } from '../types';
import { BrandLogo } from './BrandLogo';

interface TopBarProps {
  activeView: MainView;
  onSelectView: (view: MainView) => void;
  onOpenSettings: () => void;
  showWorkspaceNav: boolean;
  connectionStatus: ConnectionStatus;
  isSandbox: boolean;
  onExitSandbox?: () => void;
}

export function TopBar({
  activeView,
  onSelectView,
  onOpenSettings,
  showWorkspaceNav,
  connectionStatus,
  isSandbox,
  onExitSandbox,
}: TopBarProps) {
  const driveConnected = isSandbox || (connectionStatus.driveAuthState === 'passed' && connectionStatus.hasRequiredScopes);
  const geminiConnected = isSandbox || connectionStatus.geminiState === 'passed';

  const shortScopes = isSandbox
    ? 'drive.file · drive.readonly (Preview)'
    : connectionStatus.grantedScopes
        .filter((s) => s.includes('drive'))
        .map((s) => s.replace('https://www.googleapis.com/auth/', ''))
        .join(' · ') || 'No Drive scopes granted';

  return (
    <div className="bg-white border-b border-slate-200">
      {/* Top Bar with F.U.B.A.R. BrandLogo lockup */}
      <header className="mx-auto flex min-h-16 max-w-[1440px] items-center justify-between gap-4 sm:gap-8 px-4 py-2.5 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onSelectView('studio')}
          aria-label="F.U.B.A.R. — Formatted Uniquely to Beat Automated Recruiters"
          className="min-w-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-700"
        >
          <BrandLogo variant="compact" />
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {showWorkspaceNav ? (
            <>
              <button
                type="button"
                onClick={() => onSelectView('studio')}
                aria-current={activeView === 'studio' ? 'page' : undefined}
                className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeView === 'studio'
                    ? 'border-accent-700 text-slate-950 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-950'
                }`}
              >
                Application Studio
              </button>
              <button
                type="button"
                onClick={() => onSelectView('vault')}
                aria-current={activeView === 'vault' ? 'page' : undefined}
                className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeView === 'vault'
                    ? 'border-accent-700 text-slate-950 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-950'
                }`}
              >
                Drive Vault
              </button>
              <button
                type="button"
                onClick={() => onSelectView('notes')}
                aria-current={activeView === 'notes' ? 'page' : undefined}
                className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeView === 'notes'
                    ? 'border-accent-700 text-slate-950 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-950'
                }`}
              >
                Career Notes
              </button>
            </>
          ) : (
            <span className="text-sm text-slate-500 whitespace-nowrap shrink-0">
              Connection &amp; Workspace Setup
            </span>
          )}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 sm:px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-700 whitespace-nowrap shrink-0"
          >
            <Settings className="h-4 w-4 text-slate-600" aria-hidden="true" />
            <span>Settings</span>
          </button>
        </div>
      </header>

      {/* Mobile navigation strip (keeps top bar uncluttered and prevents clipping on 390px screens) */}
      {showWorkspaceNav && (
        <nav
          aria-label="Mobile navigation"
          className="flex md:hidden items-center gap-5 overflow-x-auto border-t border-slate-100 px-4 text-xs font-medium"
        >
          <button
            type="button"
            onClick={() => onSelectView('studio')}
            aria-current={activeView === 'studio' ? 'page' : undefined}
            className={`py-3 border-b-2 whitespace-nowrap shrink-0 ${
              activeView === 'studio'
                ? 'border-accent-700 text-slate-950 font-semibold'
                : 'border-transparent text-slate-600'
            }`}
          >
            Application Studio
          </button>
          <button
            type="button"
            onClick={() => onSelectView('vault')}
            aria-current={activeView === 'vault' ? 'page' : undefined}
            className={`py-3 border-b-2 whitespace-nowrap shrink-0 ${
              activeView === 'vault'
                ? 'border-accent-700 text-slate-950 font-semibold'
                : 'border-transparent text-slate-600'
            }`}
          >
            Drive Vault
          </button>
          <button
            type="button"
            onClick={() => onSelectView('notes')}
            aria-current={activeView === 'notes' ? 'page' : undefined}
            className={`py-3 border-b-2 whitespace-nowrap shrink-0 ${
              activeView === 'notes'
                ? 'border-accent-700 text-slate-950 font-semibold'
                : 'border-transparent text-slate-600'
            }`}
          >
            Career Notes
          </button>
        </nav>
      )}

      {/* Connection Status Context Bar (explicit text + icons, zero pills, wraps cleanly on mobile) */}
      <div className="border-t border-slate-100 bg-slate-50/80">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2 text-xs text-slate-600 sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-1.5">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
              {driveConnected ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 text-amber-700 shrink-0" aria-hidden="true" />
              )}
              <span className="font-semibold text-slate-800 whitespace-nowrap">Google Drive:</span>
              <span className="text-slate-700 break-all sm:break-normal">
                {driveConnected
                  ? connectionStatus.driveUser?.emailAddress || 'Connected'
                  : 'Action required'}
              </span>
              {driveConnected && (
                <>
                  <span aria-hidden="true" className="hidden text-slate-300 sm:inline">
                    ·
                  </span>
                  <span className="font-mono text-[11px] text-slate-500 break-words">
                    {shortScopes}
                  </span>
                </>
              )}
            </div>

            <span aria-hidden="true" className="hidden text-slate-300 md:inline">
              /
            </span>

            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
              {geminiConnected ? (
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 text-amber-700 shrink-0" aria-hidden="true" />
              )}
              <span className="font-semibold text-slate-800 whitespace-nowrap">Gemini API:</span>
              <span className="text-slate-700">
                {isSandbox
                  ? `Local Preview Engine · ${connectionStatus.activeGeminiModel || 'gemini-3.8-flash'}`
                  : geminiConnected
                    ? `Connected · ${connectionStatus.activeGeminiModel || 'gemini-3.8-flash'}`
                    : 'API key required'}
              </span>
            </div>
          </div>

          {isSandbox && onExitSandbox && (
            <button
              type="button"
              onClick={onExitSandbox}
              className="text-xs font-semibold text-accent-700 underline underline-offset-2 hover:text-accent-900 whitespace-nowrap shrink-0"
            >
              Connect live Google Drive &amp; Gemini
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
