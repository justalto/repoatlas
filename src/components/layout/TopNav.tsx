import React from 'react';
import {
  Search,
  Sun,
  Moon,
  BookOpen,
  Plus,
  Menu,
  FolderGit2,
} from 'lucide-react';
import type { AnalysisResult, NavRoute, SavedProjectMeta } from '../../types/atlas';
import { Button } from '../ui/primitives';
import { GITHUB_REPO_URL } from './Sidebar';
import { GitHubIcon } from './BrandLogo';

interface TopNavProps {
  activeResult: AnalysisResult | null;
  savedProjects: SavedProjectMeta[];
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onNavigate: (route: NavRoute) => void;
  onLoadProject: (id: string) => void;
  onOpenMobileMenu: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeResult,
  savedProjects,
  theme,
  onToggleTheme,
  onOpenSearch,
  onNavigate,
  onLoadProject,
  onOpenMobileMenu,
}) => {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border/70 bg-surface/75 px-3 backdrop-blur-md sm:px-5">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={onOpenMobileMenu}
          className="shrink-0 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4 w-4" />
        </Button>

        <div className="flex min-w-0 flex-1 items-center gap-2">
          <FolderGit2 className="hidden h-4 w-4 shrink-0 text-primary sm:block" />
          <label htmlFor="project-selector" className="sr-only">
            Active Project
          </label>
          <select
            id="project-selector"
            value={activeResult?.projectId ?? ''}
            onChange={(e) => {
              if (e.target.value) onLoadProject(e.target.value);
            }}
            className="h-8 w-full min-w-0 max-w-[165px] truncate rounded-lg border border-border bg-surface-elevated/80 px-2 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring/50 sm:max-w-[230px] sm:px-2.5"
          >
            {!activeResult && <option value="">No project loaded</option>}
            {activeResult && !savedProjects.some((p) => p.id === activeResult.projectId) && (
              <option value={activeResult.projectId}>{activeResult.projectName}</option>
            )}
            {savedProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.totalFiles} files)
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <button
          id="global-search-trigger"
          onClick={onOpenSearch}
          className="flex h-8 items-center gap-2 rounded-lg border border-border bg-surface-elevated/70 px-2.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground sm:w-[210px] sm:justify-between"
          aria-label="Search files, symbols, and routes"
        >
          <span className="flex items-center gap-1.5">
            <Search className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Search codebase...</span>
          </span>
          <kbd className="hidden rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline">
            ⌘K
          </kbd>
        </button>

        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label="Toggle color theme"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>

        <a
          href={`${GITHUB_REPO_URL}#readme`}
          target="_blank"
          rel="noreferrer"
          className="hidden h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground sm:inline-flex"
          title="Documentation"
          aria-label="Open documentation on GitHub"
        >
          <BookOpen className="h-4 w-4" />
        </a>

        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
          title="RepoAtlas on GitHub"
          aria-label="Open RepoAtlas GitHub repository"
        >
          <GitHubIcon className="h-4 w-4" />
        </a>

        <Button
          size="sm"
          onClick={() => onNavigate('new-analysis')}
          className="ml-0.5"
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">New Analysis</span>
        </Button>
      </div>
    </header>
  );
};
