export type SupportedLanguage =
  | 'typescript'
  | 'tsx'
  | 'javascript'
  | 'jsx'
  | 'python'
  | 'json'
  | 'css'
  | 'html'
  | 'markdown'
  | 'other';

export type ArchitectureLayer =
  | 'entry'
  | 'route'
  | 'controller'
  | 'service'
  | 'component'
  | 'state'
  | 'data'
  | 'utility'
  | 'config'
  | 'style'
  | 'view'
  | 'test'
  | 'module';

export type RelationshipConfidence = 'detected' | 'inferred';

export type ImportKind = 'static' | 'dynamic' | 'require' | 're-export' | 'asset' | 'python';

export interface SourceFileInput {
  path: string;
  content: string;
  size: number;
  truncated?: boolean;
}

export interface RepoSnapshot {
  id: string;
  name: string;
  source: 'github' | 'zip' | 'local' | 'sample';
  sourceUrl?: string;
  owner?: string;
  repoName?: string;
  branch?: string;
  description?: string;
  files: SourceFileInput[];
  ignoredCount: number;
  truncatedCount: number;
  importedAt: number;
}

export interface SymbolItem {
  id: string;
  name: string;
  kind: 'function' | 'class' | 'component' | 'hook' | 'interface' | 'type' | 'variable' | 'method';
  filePath: string;
  line: number;
  exported: boolean;
  signature?: string;
  confidence: RelationshipConfidence;
}

export interface RawImport {
  specifier: string;
  symbols: string[];
  kind: ImportKind;
  line: number;
  isTypeOnly?: boolean;
}

export interface RawExport {
  name: string;
  kind: 'default' | 'named' | 're-export' | 'namespace';
  source?: string;
  line: number;
}

export interface ApiEndpoint {
  id: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS' | 'HEAD' | 'ALL';
  path: string;
  filePath: string;
  line: number;
  handler: string;
  middleware: string[];
  framework: 'express' | 'fastify' | 'hono' | 'nextjs' | 'fastapi' | 'flask' | 'django' | 'inferred';
  confidence: RelationshipConfidence;
  controllerRef?: string;
}

export interface ParsedFile {
  path: string;
  name: string;
  directory: string;
  extension: string;
  language: SupportedLanguage;
  layer: ArchitectureLayer;
  layerConfidence: RelationshipConfidence;
  layerReason: string;
  size: number;
  lines: number;
  nonEmptyLines: number;
  content: string;
  truncated?: boolean;
  symbols: SymbolItem[];
  imports: RawImport[];
  exports: RawExport[];
  apiEndpoints: ApiEndpoint[];
  parser: 'typescript-ast' | 'python-structural' | 'json-structural' | 'css-structural' | 'html-structural' | 'basic';
  parseErrors: string[];
  packageDeps?: string[];
  packageDevDeps?: string[];
  entryHints?: string[];
}

export interface DependencyEdge {
  id: string;
  source: string;
  target: string;
  targetType: 'internal' | 'external';
  specifier: string;
  symbols: string[];
  kind: ImportKind;
  confidence: RelationshipConfidence;
  isCircular?: boolean;
  isTypeOnly?: boolean;
  line: number;
}

export interface GraphGroup {
  id: string;
  label: string;
  directory: string;
  layer: ArchitectureLayer;
  filePaths: string[];
}

export interface FileMetrics {
  path: string;
  fanIn: number;
  fanOut: number;
  externalDepCount: number;
  symbolCount: number;
  exportCount: number;
  lines: number;
  size: number;
  isOrphan: boolean;
  isEntryPoint: boolean;
  inCycle: boolean;
  couplingScore: number;
}

export type InsightSeverity = 'info' | 'notice' | 'attention';
export type InsightCategory =
  | 'size'
  | 'connectivity'
  | 'cycle'
  | 'orphan'
  | 'coupling'
  | 'entry'
  | 'dependency'
  | 'distribution';

export interface CodeInsight {
  id: string;
  category: InsightCategory;
  severity: InsightSeverity;
  title: string;
  description: string;
  evidence: string;
  relatedPaths: string[];
  metricValue?: string;
}

export interface SearchDocument {
  id: string;
  type: 'file' | 'symbol' | 'module' | 'api' | 'package';
  title: string;
  subtitle: string;
  filePath: string;
  line?: number;
  badge: string;
  targetView: NavRoute;
}

export interface LanguageStat {
  language: SupportedLanguage;
  files: number;
  lines: number;
  bytes: number;
  share: number;
}

export interface AnalysisSummary {
  totalFiles: number;
  totalLines: number;
  totalBytes: number;
  totalSymbols: number;
  totalInternalEdges: number;
  totalExternalDeps: number;
  totalApiEndpoints: number;
  circularCandidateCount: number;
  orphanCount: number;
  entryPointCount: number;
  ignoredCount: number;
  truncatedCount: number;
  durationMs: number;
  languageStats: LanguageStat[];
  externalPackages: { name: string; count: number; files: string[] }[];
  circularClusters: string[][];
}

export interface AnalysisResult {
  projectId: string;
  projectName: string;
  source: RepoSnapshot['source'];
  sourceUrl?: string;
  owner?: string;
  repoName?: string;
  branch?: string;
  description?: string;
  analyzedAt: number;
  files: ParsedFile[];
  edges: DependencyEdge[];
  groups: GraphGroup[];
  metrics: Record<string, FileMetrics>;
  apiEndpoints: ApiEndpoint[];
  insights: CodeInsight[];
  searchIndex: SearchDocument[];
  summary: AnalysisSummary;
  tsconfigPaths: Record<string, string[]>;
}

export interface SavedProjectMeta {
  id: string;
  name: string;
  source: RepoSnapshot['source'];
  sourceUrl?: string;
  owner?: string;
  repoName?: string;
  branch?: string;
  analyzedAt: number;
  totalFiles: number;
  totalEdges: number;
  totalSymbols: number;
  totalApiEndpoints: number;
}

export interface ActivityEntry {
  id: string;
  timestamp: number;
  type: 'analysis' | 'save' | 'rename' | 'delete' | 'export' | 'import';
  message: string;
  projectName?: string;
}

export type NavRoute =
  | 'dashboard'
  | 'new-analysis'
  | 'architecture'
  | 'dependencies'
  | 'files'
  | 'api'
  | 'insights'
  | 'saved'
  | 'export'
  | 'settings';

export type AiProviderType = 'none' | 'openai-compatible' | 'gemini' | 'anthropic' | 'local';

export interface AiProviderConfig {
  provider: AiProviderType;
  endpointUrl: string;
  model: string;
  apiKey: string;
  consentGranted: boolean;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  maxFileSizeBytes: number;
  maxFilesToAnalyze: number;
  includeTests: boolean;
  githubTokenSessionOnly: boolean;
  aiConfig: AiProviderConfig;
}

export interface AnalysisProgress {
  stage: 'reading' | 'parsing' | 'resolving' | 'graphing' | 'insights' | 'indexing' | 'done';
  percent: number;
  message: string;
  detail?: string;
}
