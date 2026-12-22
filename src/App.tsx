import { useCallback, useEffect, useState } from 'react';
import type {
  ActivityEntry,
  AnalysisProgress,
  AnalysisResult,
  AppSettings,
  NavRoute,
  RepoSnapshot,
  SavedProjectMeta,
} from './types/atlas';
import { Sidebar } from './components/layout/Sidebar';
import { TopNav } from './components/layout/TopNav';
import { GlobalSearchModal } from './components/search/GlobalSearchModal';
import { DashboardView } from './views/DashboardView';
import { NewAnalysisView } from './views/NewAnalysisView';
import { ArchitectureExplorerView } from './views/ArchitectureExplorerView';
import { DependencyGraphView } from './views/DependencyGraphView';
import { FileExplorerView } from './views/FileExplorerView';
import { ApiExplorerView } from './views/ApiExplorerView';
import { CodeInsightsView } from './views/CodeInsightsView';
import { SavedProjectsView } from './views/SavedProjectsView';
import { ExportCenterView } from './views/ExportCenterView';
import { SettingsView } from './views/SettingsView';
import { runAnalysisInWorker } from './core/analysis/workerClient';
import {
  DEFAULT_SETTINGS,
  clearAllStoredData,
  deleteSavedProject,
  listActivity,
  listSavedProjects,
  loadSavedProject,
  loadSettings,
  logActivity,
  renameSavedProject,
  saveProjectToDb,
  saveSettings,
} from './core/storage/db';
import { generateJsonGraphExport } from './core/export/exporters';
import { SAMPLE_REPOS } from './data/samples/sampleRepos';
import { downloadTextFile } from './lib/utils';

export function App() {
  const [route, setRoute] = useState<NavRoute>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [githubToken, setGithubToken] = useState(''); // memory-only, never persisted

  const [activeResult, setActiveResult] = useState<AnalysisResult | null>(null);
  const [savedProjects, setSavedProjects] = useState<SavedProjectMeta[]>([]);
  const [activities, setActivities] = useState<ActivityEntry[]>([]);

  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [highlightLine, setHighlightLine] = useState<number | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState<AnalysisProgress | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3000);
  }, []);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [settings.theme]);

  // Initial load from IndexedDB (auto-loads primary sample ONLY if zero saved projects exist so first impression is instant and real!)
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [loadedSettings, saved, acts] = await Promise.all([
        loadSettings(),
        listSavedProjects(),
        listActivity(16),
      ]);
      if (!mounted) return;
      setSettings(loadedSettings);
      setSavedProjects(saved);
      setActivities(acts);

      if (saved.length > 0) {
        const latest = await loadSavedProject(saved[0].id);
        if (mounted && latest) setActiveResult(latest);
      } else {
        // Parse built-in sample live on first visit so user gets immediate interactive value
        const sample = SAMPLE_REPOS[0].snapshot();
        const res = await runAnalysisInWorker(sample, {
          includeTests: loadedSettings.includeTests,
        });
        if (!mounted) return;
        setActiveResult(res);
        await saveProjectToDb(res);
        await logActivity('analysis', `Analyzed sample repository ${res.projectName}`, res.projectName);
        setSavedProjects(await listSavedProjects());
        setActivities(await listActivity(16));
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Global Cmd/Ctrl+K search shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const refreshMeta = useCallback(async () => {
    const [saved, acts] = await Promise.all([listSavedProjects(), listActivity(16)]);
    setSavedProjects(saved);
    setActivities(acts);
  }, []);

  const handleAnalyzeSnapshot = useCallback(
    async (snapshot: RepoSnapshot) => {
      setAnalyzing(true);
      setProgress({ stage: 'reading', percent: 5, message: 'Starting analysis worker...' });
      try {
        const result = await runAnalysisInWorker(snapshot, {
          includeTests: settings.includeTests,
          onProgress: (p) => setProgress(p),
        });
        setActiveResult(result);
        setSelectedPath(null);
        setHighlightLine(null);
        await saveProjectToDb(result);
        await logActivity(
          'analysis',
          `Analyzed ${result.projectName} (${result.summary.totalFiles} files, ${result.summary.totalInternalEdges} edges)`,
          result.projectName,
        );
        await refreshMeta();
        setRoute('architecture');
        showToast(`Mapped ${result.projectName} in ${result.summary.durationMs}ms`);
      } finally {
        setAnalyzing(false);
        setProgress(null);
      }
    },
    [settings.includeTests, refreshMeta, showToast],
  );

  const handleLoadSample = useCallback(
    async (sampleId?: string) => {
      const target = SAMPLE_REPOS.find((s) => s.id === sampleId) ?? SAMPLE_REPOS[0];
      await handleAnalyzeSnapshot(target.snapshot());
    },
    [handleAnalyzeSnapshot],
  );

  const handleLoadSavedProject = useCallback(
    async (id: string) => {
      const loaded = await loadSavedProject(id);
      if (loaded) {
        setActiveResult(loaded);
        setSelectedPath(null);
        setHighlightLine(null);
        showToast(`Opened ${loaded.projectName}`);
        if (route === 'saved') setRoute('architecture');
      }
    },
    [route, showToast],
  );

  const handleUpdateSettings = useCallback(
    async (next: AppSettings) => {
      setSettings(next);
      await saveSettings(next);
    },
    [],
  );

  const handleToggleTheme = useCallback(() => {
    handleUpdateSettings({
      ...settings,
      theme: settings.theme === 'dark' ? 'light' : 'dark',
    });
  }, [settings, handleUpdateSettings]);

  const handleSaveCurrent = useCallback(async () => {
    if (!activeResult) return;
    await saveProjectToDb(activeResult);
    await logActivity('save', `Saved snapshot of ${activeResult.projectName}`, activeResult.projectName);
    await refreshMeta();
    showToast('Project saved locally to IndexedDB');
  }, [activeResult, refreshMeta, showToast]);

  const handleRenameProject = useCallback(
    async (id: string, newName: string) => {
      await renameSavedProject(id, newName);
      if (activeResult?.projectId === id) {
        setActiveResult({ ...activeResult, projectName: newName });
      }
      await logActivity('rename', `Renamed project to ${newName}`, newName);
      await refreshMeta();
      showToast(`Renamed to ${newName}`);
    },
    [activeResult, refreshMeta, showToast],
  );

  const handleDeleteProject = useCallback(
    async (id: string) => {
      const meta = savedProjects.find((p) => p.id === id);
      await deleteSavedProject(id);
      if (activeResult?.projectId === id) {
        setActiveResult(null);
        setSelectedPath(null);
      }
      await logActivity('delete', `Deleted ${meta?.name ?? 'project'} from local storage`, meta?.name);
      await refreshMeta();
      showToast('Project removed from IndexedDB');
    },
    [savedProjects, activeResult, refreshMeta, showToast],
  );

  const handleExportProject = useCallback(
    async (id: string) => {
      const res = activeResult?.projectId === id ? activeResult : await loadSavedProject(id);
      if (!res) return;
      downloadTextFile(
        `${res.projectName.replace(/[^\w-]/g, '_')}-graph.json`,
        generateJsonGraphExport(res),
        'application/json',
      );
      await logActivity('export', `Exported JSON graph for ${res.projectName}`, res.projectName);
      await refreshMeta();
      showToast(`Exported ${res.projectName} JSON`);
    },
    [activeResult, refreshMeta, showToast],
  );

  const handleClearAllData = useCallback(async () => {
    await clearAllStoredData();
    setSavedProjects([]);
    setActivities([]);
    setActiveResult(null);
    setSelectedPath(null);
    setSettings(DEFAULT_SETTINGS);
    showToast('All local RepoAtlas data cleared');
  }, [showToast]);

  const handleOpenFile = useCallback((path: string, line?: number) => {
    setSelectedPath(path);
    setHighlightLine(line ?? null);
    setRoute('files');
  }, []);

  const handleJumpToArchitecture = useCallback((path: string) => {
    setSelectedPath(path);
    setHighlightLine(null);
    setRoute('architecture');
  }, []);

  const handleGlobalJump = useCallback((view: NavRoute, filePath: string, line?: number) => {
    if (filePath) setSelectedPath(filePath);
    setHighlightLine(line ?? null);
    setRoute(view);
  }, []);

  const isFullHeightView =
    route === 'architecture' || route === 'dependencies' || route === 'files';

  return (
    <div className="atlas-ambient flex h-screen w-screen overflow-hidden bg-background text-foreground">
      <Sidebar
        activeRoute={route}
        onSelect={setRoute}
        hasProject={Boolean(activeResult)}
        apiCount={activeResult?.summary.totalApiEndpoints}
        insightCount={activeResult?.insights.length}
        savedCount={savedProjects.length}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopNav
          activeResult={activeResult}
          savedProjects={savedProjects}
          theme={settings.theme}
          onToggleTheme={handleToggleTheme}
          onOpenSearch={() => setSearchOpen(true)}
          onNavigate={setRoute}
          onLoadProject={handleLoadSavedProject}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className={isFullHeightView ? 'min-h-0 flex-1 overflow-hidden' : 'min-h-0 flex-1 overflow-y-auto'}>
          {route === 'dashboard' && (
            <DashboardView
              activeResult={activeResult}
              savedProjects={savedProjects}
              activities={activities}
              onNavigate={setRoute}
              onLoadProject={handleLoadSavedProject}
              onLoadSample={handleLoadSample}
            />
          )}

          {route === 'new-analysis' && (
            <NewAnalysisView
              githubToken={githubToken}
              maxFileSizeBytes={settings.maxFileSizeBytes}
              maxFiles={settings.maxFilesToAnalyze}
              onAnalyzeSnapshot={handleAnalyzeSnapshot}
              progress={progress}
              analyzing={analyzing}
            />
          )}

          {route === 'architecture' && (
            <ArchitectureExplorerView
              result={activeResult}
              selectedPath={selectedPath}
              theme={settings.theme}
              aiConfig={settings.aiConfig}
              onSelectPath={setSelectedPath}
              onOpenInFileExplorer={(p) => handleOpenFile(p)}
              onNavigate={setRoute}
              onLoadSample={() => handleLoadSample()}
            />
          )}

          {route === 'dependencies' && (
            <DependencyGraphView
              result={activeResult}
              theme={settings.theme}
              onSelectFile={(p) => handleOpenFile(p)}
              onNavigate={setRoute}
              onLoadSample={() => handleLoadSample()}
            />
          )}

          {route === 'files' && (
            <FileExplorerView
              result={activeResult}
              selectedPath={selectedPath}
              highlightLine={highlightLine}
              onSelectPath={(p) => {
                setSelectedPath(p);
                setHighlightLine(null);
              }}
              onJumpToArchitecture={handleJumpToArchitecture}
              onNavigate={setRoute}
              onLoadSample={() => handleLoadSample()}
            />
          )}

          {route === 'api' && (
            <ApiExplorerView
              result={activeResult}
              theme={settings.theme}
              onOpenFile={handleOpenFile}
              onNavigate={setRoute}
              onLoadSample={() => handleLoadSample()}
            />
          )}

          {route === 'insights' && (
            <CodeInsightsView
              result={activeResult}
              onOpenFile={(p) => handleOpenFile(p)}
              onJumpToArchitecture={handleJumpToArchitecture}
              onNavigate={setRoute}
              onLoadSample={() => handleLoadSample()}
            />
          )}

          {route === 'saved' && (
            <SavedProjectsView
              projects={savedProjects}
              activeProjectId={activeResult?.projectId ?? null}
              activeResult={activeResult}
              onOpenProject={handleLoadSavedProject}
              onSaveCurrent={handleSaveCurrent}
              onRenameProject={handleRenameProject}
              onDeleteProject={handleDeleteProject}
              onExportProject={handleExportProject}
              onClearAll={handleClearAllData}
              onNavigate={setRoute}
            />
          )}

          {route === 'export' && (
            <ExportCenterView
              result={activeResult}
              theme={settings.theme}
              onExportLogged={async (label) => {
                await logActivity('export', `Exported ${label} for ${activeResult?.projectName}`, activeResult?.projectName);
                await refreshMeta();
                showToast(`Exported ${label}`);
              }}
              onNavigate={setRoute}
              onLoadSample={() => handleLoadSample()}
            />
          )}

          {route === 'settings' && (
            <SettingsView
              settings={settings}
              githubToken={githubToken}
              onChangeGithubToken={setGithubToken}
              onUpdateSettings={handleUpdateSettings}
              onClearAllData={handleClearAllData}
            />
          )}
        </main>
      </div>

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        result={activeResult}
        onJump={handleGlobalJump}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 rounded-xl border border-primary/40 bg-surface/95 px-4 py-2.5 text-xs font-medium text-foreground shadow-glow backdrop-blur-md animate-atlas-in"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
