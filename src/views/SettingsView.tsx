import React from 'react';
import {
  ShieldCheck,
  Sparkles,
  Sun,
  Moon,
  Trash2,
  KeyRound,
  AlertTriangle,
} from 'lucide-react';
import { GitHubIcon } from '../components/layout/BrandLogo';
import type { AiProviderType, AppSettings } from '../types/atlas';
import { Button, Card, Input } from '../components/ui/primitives';
import { GITHUB_REPO_URL } from '../components/layout/Sidebar';

interface SettingsViewProps {
  settings: AppSettings;
  githubToken: string;
  onChangeGithubToken: (token: string) => void;
  onUpdateSettings: (next: AppSettings) => void;
  onClearAllData: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  githubToken,
  onChangeGithubToken,
  onUpdateSettings,
  onClearAllData,
}) => {
  const updateAi = (patch: Partial<AppSettings['aiConfig']>) => {
    onUpdateSettings({
      ...settings,
      aiConfig: { ...settings.aiConfig, ...patch },
    });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6 lg:p-8 animate-atlas-in">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Customize theme, analysis safety limits, optional GitHub authentication, and optional BYO-key AI integrations.
        </p>
      </div>

      {/* Appearance & Limits */}
      <Card className="p-5 space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Appearance</h2>
            <p className="text-xs text-muted-foreground">Dark mode is enabled by default for optimal graph contrast.</p>
          </div>
          <div className="inline-flex rounded-lg border border-border bg-surface-elevated p-0.5">
            <button
              onClick={() => onUpdateSettings({ ...settings, theme: 'dark' })}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${settings.theme === 'dark' ? 'bg-surface text-foreground shadow-sm' : 'text-muted-foreground'}`}
            >
              <Moon className="h-3.5 w-3.5" /> Dark
            </button>
            <button
              onClick={() => onUpdateSettings({ ...settings, theme: 'light' })}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${settings.theme === 'light' ? 'bg-surface text-foreground shadow-sm' : 'text-muted-foreground'}`}
            >
              <Sun className="h-3.5 w-3.5" /> Light
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-border/70 pt-4 sm:grid-cols-2">
          <div>
            <label htmlFor="max-files-input" className="text-xs font-medium text-foreground">
              Max Files per Analysis
            </label>
            <Input
              id="max-files-input"
              type="number"
              min={20}
              max={1000}
              value={settings.maxFilesToAnalyze}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  maxFilesToAnalyze: Math.max(20, Math.min(1000, Number(e.target.value) || 320)),
                })
              }
              className="mt-1.5"
            />
          </div>
          <div>
            <label htmlFor="max-size-input" className="text-xs font-medium text-foreground">
              Max File Size (KB)
            </label>
            <Input
              id="max-size-input"
              type="number"
              min={32}
              max={2048}
              value={Math.round(settings.maxFileSizeBytes / 1024)}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  maxFileSizeBytes: Math.max(32, Math.min(2048, Number(e.target.value) || 300)) * 1024,
                })
              }
              className="mt-1.5"
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-xs text-foreground">
          <input
            type="checkbox"
            checked={settings.includeTests}
            onChange={(e) => onUpdateSettings({ ...settings, includeTests: e.target.checked })}
            className="h-4 w-4 rounded accent-primary"
          />
          Include test files in architecture & dependency analysis
        </label>
      </Card>

      {/* Optional GitHub Token */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-accent" />
          <h2 className="text-sm font-semibold text-foreground">Optional GitHub Token (Session Only)</h2>
        </div>
        <p className="text-xs text-muted-foreground">
          Public repositories work without authentication. If you encounter GitHub's 60 requests/hour unauthenticated rate limit, you may paste a temporary read-only fine-grained token. It is held strictly in memory for this browser tab and never persisted or sent anywhere except <code className="font-mono">api.github.com</code>.
        </p>
        <Input
          type="password"
          placeholder="github_pat_... (never stored to disk)"
          value={githubToken}
          onChange={(e) => onChangeGithubToken(e.target.value)}
        />
      </Card>

      {/* Optional AI Provider Interface */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">Optional AI Provider (BYO Key)</h2>
          </div>
          <span className="rounded-md border border-border bg-surface-elevated px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
            Core app works 100% without AI
          </span>
        </div>

        <p className="text-xs text-muted-foreground">
          Connect your own provider if you want optional module explanations inside the Architecture Explorer. API keys are never persisted in IndexedDB and code snippets are never transmitted without your explicit consent below.
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="ai-provider" className="text-xs font-medium text-foreground">Provider</label>
            <select
              id="ai-provider"
              value={settings.aiConfig.provider}
              onChange={(e) => updateAi({ provider: e.target.value as AiProviderType })}
              className="mt-1.5 h-9 w-full rounded-lg border border-input bg-surface-elevated/70 px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring/50"
            >
              <option value="none">Disabled (Default)</option>
              <option value="openai-compatible">OpenAI-Compatible API</option>
              <option value="gemini">Google Gemini API</option>
              <option value="anthropic">Anthropic API</option>
              <option value="local">Local Model (e.g. Ollama)</option>
            </select>
          </div>
          <div>
            <label htmlFor="ai-model" className="text-xs font-medium text-foreground">Model Name</label>
            <Input
              id="ai-model"
              placeholder="e.g. gpt-4o-mini / gemini-2.0-flash"
              value={settings.aiConfig.model}
              onChange={(e) => updateAi({ model: e.target.value })}
              disabled={settings.aiConfig.provider === 'none'}
              className="mt-1.5"
            />
          </div>
        </div>

        {settings.aiConfig.provider !== 'none' && (
          <div className="space-y-3">
            {(settings.aiConfig.provider === 'openai-compatible' || settings.aiConfig.provider === 'local') && (
              <div>
                <label htmlFor="ai-endpoint" className="text-xs font-medium text-foreground">Endpoint URL</label>
                <Input
                  id="ai-endpoint"
                  placeholder={
                    settings.aiConfig.provider === 'local'
                      ? 'http://localhost:11434/v1/chat/completions'
                      : 'https://api.openai.com/v1/chat/completions'
                  }
                  value={settings.aiConfig.endpointUrl}
                  onChange={(e) => updateAi({ endpointUrl: e.target.value })}
                  className="mt-1.5"
                />
              </div>
            )}

            {settings.aiConfig.provider !== 'local' && (
              <div>
                <label htmlFor="ai-key" className="text-xs font-medium text-foreground">API Key (Memory Only)</label>
                <Input
                  id="ai-key"
                  type="password"
                  placeholder="Enter key for this session only..."
                  value={settings.aiConfig.apiKey}
                  onChange={(e) => updateAi({ apiKey: e.target.value })}
                  className="mt-1.5"
                />
              </div>
            )}

            <label className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/8 p-3 text-xs text-amber-200">
              <input
                type="checkbox"
                checked={settings.aiConfig.consentGranted}
                onChange={(e) => updateAi({ consentGranted: e.target.checked })}
                className="mt-0.5 h-4 w-4 rounded accent-primary"
              />
              <span>
                <strong className="flex items-center gap-1"><AlertTriangle className="h-3.5 w-3.5" /> Explicit Data Consent</strong>
                I understand that clicking "AI Explain" will send the selected file snippet (up to 4,000 chars) directly from my browser to the provider configured above.
              </span>
            </label>
          </div>
        )}
      </Card>

      {/* Privacy & Data Management */}
      <Card className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>Local Storage & Privacy</span>
          </div>
          <p className="text-xs text-muted-foreground">
            RepoAtlas runs static analysis locally without backend uploads. You can wipe all saved IndexedDB data at any time.
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <a
            href={`${GITHUB_REPO_URL}/blob/main/SECURITY.md`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-3 text-xs font-medium text-foreground hover:bg-surface-hover"
          >
            <GitHubIcon className="h-3.5 w-3.5" /> Security Policy
          </a>
          <Button size="sm" variant="destructive" onClick={onClearAllData}>
            <Trash2 className="h-3.5 w-3.5" /> Clear Data
          </Button>
        </div>
      </Card>
    </div>
  );
};
