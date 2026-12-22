import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { ActivityEntry, AnalysisResult, AppSettings, SavedProjectMeta } from '../../types/atlas';
import { DEFAULT_MAX_FILES, DEFAULT_MAX_FILE_SIZE } from '../importer/ignoreRules';
import { createId } from '../../lib/utils';

interface RepoAtlasSchema extends DBSchema {
  projects: {
    key: string;
    value: {
      meta: SavedProjectMeta;
      result: AnalysisResult;
    };
  };
  activity: {
    key: string;
    value: ActivityEntry;
  };
  meta: {
    key: string;
    value: unknown;
  };
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  maxFileSizeBytes: DEFAULT_MAX_FILE_SIZE,
  maxFilesToAnalyze: DEFAULT_MAX_FILES,
  includeTests: true,
  githubTokenSessionOnly: true,
  aiConfig: {
    provider: 'none',
    endpointUrl: '',
    model: '',
    apiKey: '',
    consentGranted: false,
  },
};

const DB_NAME = 'repoatlas-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<RepoAtlasSchema>> | null = null;

function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

function getDb(): Promise<IDBPDatabase<RepoAtlasSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<RepoAtlasSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('projects')) {
          db.createObjectStore('projects', { keyPath: 'meta.id' });
        }
        if (!db.objectStoreNames.contains('activity')) {
          db.createObjectStore('activity', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta');
        }
      },
    });
  }
  return dbPromise;
}

export async function saveProjectToDb(result: AnalysisResult): Promise<SavedProjectMeta> {
  const meta: SavedProjectMeta = {
    id: result.projectId,
    name: result.projectName,
    source: result.source,
    sourceUrl: result.sourceUrl,
    owner: result.owner,
    repoName: result.repoName,
    branch: result.branch,
    analyzedAt: result.analyzedAt,
    totalFiles: result.summary.totalFiles,
    totalEdges: result.summary.totalInternalEdges,
    totalSymbols: result.summary.totalSymbols,
    totalApiEndpoints: result.summary.totalApiEndpoints,
  };

  if (!isIndexedDbAvailable()) return meta;
  const db = await getDb();
  await db.put('projects', { meta, result });
  return meta;
}

export async function listSavedProjects(): Promise<SavedProjectMeta[]> {
  if (!isIndexedDbAvailable()) return [];
  const db = await getDb();
  const all = await db.getAll('projects');
  return all.map((entry) => entry.meta).sort((a, b) => b.analyzedAt - a.analyzedAt);
}

export async function loadSavedProject(id: string): Promise<AnalysisResult | null> {
  if (!isIndexedDbAvailable()) return null;
  const db = await getDb();
  const entry = await db.get('projects', id);
  return entry?.result ?? null;
}

export async function renameSavedProject(id: string, newName: string): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await getDb();
  const entry = await db.get('projects', id);
  if (!entry) return;
  entry.meta.name = newName;
  entry.result.projectName = newName;
  await db.put('projects', entry);
}

export async function deleteSavedProject(id: string): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await getDb();
  await db.delete('projects', id);
}

export async function logActivity(
  type: ActivityEntry['type'],
  message: string,
  projectName?: string,
): Promise<ActivityEntry> {
  const entry: ActivityEntry = {
    id: createId('act'),
    timestamp: Date.now(),
    type,
    message,
    projectName,
  };
  if (!isIndexedDbAvailable()) return entry;
  const db = await getDb();
  await db.put('activity', entry);

  // Keep latest 60 entries
  const all = await db.getAll('activity');
  if (all.length > 60) {
    const stale = all.sort((a, b) => a.timestamp - b.timestamp).slice(0, all.length - 60);
    for (const s of stale) await db.delete('activity', s.id);
  }
  return entry;
}

export async function listActivity(limit = 16): Promise<ActivityEntry[]> {
  if (!isIndexedDbAvailable()) return [];
  const db = await getDb();
  const all = await db.getAll('activity');
  return all.sort((a, b) => b.timestamp - a.timestamp).slice(0, limit);
}

export async function loadSettings(): Promise<AppSettings> {
  if (!isIndexedDbAvailable()) return DEFAULT_SETTINGS;
  const db = await getDb();
  const saved = (await db.get('meta', 'settings')) as Partial<AppSettings> | undefined;
  if (!saved) return DEFAULT_SETTINGS;
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    // Never persist API keys in IndexedDB; keep session-only memory unless user re-enters
    aiConfig: {
      ...DEFAULT_SETTINGS.aiConfig,
      ...saved.aiConfig,
      apiKey: '',
    },
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await getDb();
  const safeCopy: AppSettings = {
    ...settings,
    aiConfig: {
      ...settings.aiConfig,
      apiKey: '', // explicitly stripped before persistence
    },
  };
  await db.put('meta', safeCopy, 'settings');
}

export async function clearAllStoredData(): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await getDb();
  await db.clear('projects');
  await db.clear('activity');
  await db.clear('meta');
}
