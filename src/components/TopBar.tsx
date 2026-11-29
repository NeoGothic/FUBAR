import { useState } from 'react';
import { CheckCircle2, AlertCircle, HelpCircle, Settings, ShieldCheck } from 'lucide-react';
import type { ConnectionStatus, MainView } from '../types';
import {
  buildModelDropdownOptions,
  DEFAULT_GEMINI_MODEL,
  normalizeModelId,
} from '../utils/geminiModels';
import { BrandLogo } from './BrandLogo';

interface TopBarProps {
  activeView: MainView;
  onSelectView: (view: MainView) => void;
  onOpenWhatIsFubar: () => void;
  onOpenSettings: () => void;
  showWorkspaceNav: boolean;
  connectionStatus: ConnectionStatus;
  selectedGeminiModel: string;
  onSelectGeminiModel: (modelId: string) => void;
  isSandbox: boolean;
  onExitSandbox?: () => void;
}

export function TopBar({
  activeView,
  onSelectView,
  onOpenWhatIsFubar,
  onOpenSettings,
  showWorkspaceNav,
  connectionStatus,
  selectedGeminiModel,
  onSelectGeminiModel,
  isSandbox,
  onExitSandbox,
}: TopBarProps) {
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [customDraft, setCustomDraft] = useState('');

  const driveConnected = isSandbox || (connectionStatus.driveAuthState === 'passed' && connectionStatus.hasRequiredScopes);
  const geminiConnected = isSandbox || connectionStatus.geminiState === 'passed';
  const activeModel =
    normalizeModelId(selectedGeminiModel || connectionStatus.activeGeminiModel) ||
    DEFAULT_GEMINI_MODEL;
  const modelOptions = buildModelDropdownOptions(
    connectionStatus.availableGeminiModels,
    activeModel
  );

  const shortScopes = isSandbox
    ? 'drive.file (Preview)'
    : connectionStatus.grantedScopes
        .filter((s) => s.includes('drive'))
        .map((s) => s.replace('https://www.googleapis.com/auth/', ''))
        .join(' · ') || 'No Drive scopes granted';

  return (
    <div className="bg-white border-b border-slate-200">
      {/* Top Bar with F.U.B.A.R. BrandLogo lockup */}
      <header className="mx-auto flex min-h-16 max-w-[1440px] items-center justify-between gap-2 sm:gap-8 px-3 py-2.5 sm:px-6 lg:px-8">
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

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            data-testid="open-what-is-fubar"
            onClick={onOpenWhatIsFubar}
            className="inline-flex items-center gap-1 sm:gap-2 rounded-md border border-slate-200 bg-slate-50/80 px-2 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-sm font-medium text-slate-700 hover:bg-slate-100 hover:border-slate-300 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-700 whitespace-nowrap shrink-0"
          >
            <HelpCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-accent-700 shrink-0" aria-hidden="true" />
            <span>What is F.U.B.A.R.?</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1 sm:gap-2 rounded-md border border-slate-300 bg-white px-2 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-sm font-medium text-slate-800 hover:bg-slate-50 hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-700 whitespace-nowrap shrink-0"
          >
            <Settings className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-slate-600 shrink-0" aria-hidden="true" />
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

            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              {geminiConnected ? (
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 text-amber-700 shrink-0" aria-hidden="true" />
              )}
              <span className="font-semibold text-slate-800 whitespace-nowrap">Gemini:</span>
              {!geminiConnected && (
                <span className="text-slate-700 whitespace-nowrap">API key required ·</span>
              )}
              {isSandbox && (
                <span className="text-slate-500 whitespace-nowrap">Preview ·</span>
              )}
              <label htmlFor="header-gemini-model-select" className="sr-only">
                Active Gemini Model
              </label>
              <select
                id="header-gemini-model-select"
                aria-label="Active Gemini Model"
                value={isCustomMode ? '__custom__' : activeModel}
                onChange={(e) => {
                  if (e.target.value === '__custom__') {
                    setIsCustomMode(true);
                    setCustomDraft(activeModel);
                    return;
                  }
                  setIsCustomMode(false);
                  onSelectGeminiModel(e.target.value);
                }}
                className="max-w-[230px] sm:max-w-[270px] rounded border border-slate-300 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-slate-900 focus:border-accent-700 focus:outline-none"
              >
                {modelOptions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.id}
                  </option>
                ))}
                <option value="__custom__">Custom model ID...</option>
              </select>

              {isCustomMode && (
                <span className="inline-flex items-center gap-1">
                  <input
                    id="header-custom-gemini-model"
                    type="text"
                    value={customDraft}
                    onChange={(e) => setCustomDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const cleaned = normalizeModelId(customDraft);
                        if (cleaned) {
                          onSelectGeminiModel(cleaned);
                          setIsCustomMode(false);
                        }
                      } else if (e.key === 'Escape') {
                        setIsCustomMode(false);
                      }
                    }}
                    placeholder="model-id"
                    aria-label="Custom Gemini model ID"
                    className="w-36 rounded border border-slate-300 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-900 focus:border-accent-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const cleaned = normalizeModelId(customDraft);
                      if (cleaned) {
                        onSelectGeminiModel(cleaned);
                        setIsCustomMode(false);
                      }
                    }}
                    className="rounded bg-accent-700 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-accent-800"
                  >
                    Set
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsCustomMode(false)}
                    className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] text-slate-600 hover:bg-slate-50"
                  >
                    ×
                  </button>
                </span>
              )}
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
