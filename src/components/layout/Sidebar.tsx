import React from 'react';
import {
  LayoutDashboard,
  PlusCircle,
  Network,
  GitFork,
  FolderTree,
  Webhook,
  Lightbulb,
  Bookmark,
  Download,
  Settings,
  Star,
  X,
} from 'lucide-react';
import type { NavRoute } from '../../types/atlas';
import { cn } from '../../lib/utils';
import { BrandLogo } from './BrandLogo';

export const GITHUB_REPO_URL = 'https://github.com/justalto/repoatlas';

export const NAV_ITEMS: { id: NavRoute; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'new-analysis', label: 'New Analysis', icon: PlusCircle },
  { id: 'architecture', label: 'Architecture Explorer', icon: Network },
  { id: 'dependencies', label: 'Dependency Graph', icon: GitFork },
  { id: 'files', label: 'File Explorer', icon: FolderTree },
  { id: 'api', label: 'API Explorer', icon: Webhook },
  { id: 'insights', label: 'Code Insights', icon: Lightbulb },
  { id: 'saved', label: 'Saved Projects', icon: Bookmark },
  { id: 'export', label: 'Export Center', icon: Download },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface SidebarProps {
  activeRoute: NavRoute;
  onSelect: (route: NavRoute) => void;
  hasProject: boolean;
  apiCount?: number;
  insightCount?: number;
  savedCount?: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeRoute,
  onSelect,
  hasProject,
  apiCount = 0,
  insightCount = 0,
  savedCount = 0,
  mobileOpen,
  onCloseMobile,
}) => {
  const getBadge = (id: NavRoute): number | null => {
    if (id === 'api' && hasProject && apiCount > 0) return apiCount;
    if (id === 'insights' && hasProject && insightCount > 0) return insightCount;
    if (id === 'saved' && savedCount > 0) return savedCount;
    return null;
  };

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center justify-between border-b border-border/70 px-4">
        <BrandLogo />
        <button
          onClick={onCloseMobile}
          className="rounded-md p-1 text-muted-foreground hover:bg-surface-hover hover:text-foreground lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeRoute === item.id;
          const badge = getBadge(item.id);
          return (
            <button
              key={item.id}
              onClick={() => {
                onSelect(item.id);
                onCloseMobile();
              }}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-all',
                active
                  ? 'bg-primary/14 text-foreground shadow-[inset_0_0_0_1px_rgba(139,92,246,0.3)]'
                  : 'text-muted-foreground hover:bg-surface-hover/80 hover:text-foreground',
              )}
            >
              <Icon
                className={cn(
                  'h-4 w-4 shrink-0 transition-colors',
                  active ? 'text-primary' : 'text-muted-foreground/80 group-hover:text-foreground',
                )}
              />
              <span className="truncate">{item.label}</span>
              {badge !== null && (
                <span
                  className={cn(
                    'ml-auto rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums',
                    active
                      ? 'bg-primary/25 text-primary'
                      : 'bg-surface-elevated text-muted-foreground',
                  )}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-border/70 p-3">
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noreferrer"
          className="block rounded-xl border border-border/80 bg-surface-elevated/60 p-3 transition-colors hover:border-primary/40 hover:bg-surface-hover/70"
        >
          <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <Star className="h-3.5 w-3.5 text-amber-400" />
            <span>Open Source & Local</span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            If RepoAtlas helps you understand your codebase, consider starring this repository.
          </p>
        </a>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden h-full w-[240px] shrink-0 border-r border-border/70 bg-surface/75 backdrop-blur-md lg:block">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[260px] border-r border-border bg-surface shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
};
