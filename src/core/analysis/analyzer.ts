import type {
  AnalysisProgress,
  AnalysisResult,
  LanguageStat,
  ParsedFile,
  RepoSnapshot,
  SupportedLanguage,
} from '../../types/atlas';
import { getDirectory, getExtension, getFileName, normalizePath } from '../../lib/utils';
import { detectLanguage } from '../importer/ignoreRules';
import { parseTypeScriptOrJs, type ParseOutput } from '../parsers/tsParser';
import { parsePython } from '../parsers/pythonParser';
import { parseJson } from '../parsers/jsonParser';
import { parseCss, parseHtml } from '../parsers/webParser';
import { buildArchitectureGroups, classifyArchitectureLayer } from './architectureBuilder';
import { buildDependencyGraph } from './dependencyEngine';
import { generateInsights } from './insightsEngine';
import { buildSearchIndex } from '../search/searchIndex';

export interface AnalyzeOptions {
  includeTests?: boolean;
  onProgress?: (progress: AnalysisProgress) => void;
}

export function analyzeRepository(
  snapshot: RepoSnapshot,
  options: AnalyzeOptions = {},
): AnalysisResult {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const includeTests = options.includeTests ?? true;
  const emit = options.onProgress;

  emit?.({
    stage: 'reading',
    percent: 8,
    message: `Preparing ${snapshot.files.length} files from ${snapshot.name}...`,
  });

  const tsconfigPaths: Record<string, string[]> = {};
  const entryHints = new Set<string>();
  const parsedFiles: ParsedFile[] = [];

  const total = snapshot.files.length;
  for (let i = 0; i < total; i++) {
    const input = snapshot.files[i];
    const path = normalizePath(input.path);
    const language = detectLanguage(path);
    const linesArr = input.content.split(/\r?\n/);
    const nonEmptyLines = linesArr.filter((l) => l.trim().length > 0).length;

    let parser: ParsedFile['parser'] = 'basic';
    let parsed: ParseOutput = {
      symbols: [],
      imports: [],
      exports: [],
      apiEndpoints: [],
      parseErrors: [],
    };

    if (language === 'typescript' || language === 'tsx' || language === 'javascript' || language === 'jsx') {
      parser = 'typescript-ast';
      parsed = parseTypeScriptOrJs(path, input.content, language);
    } else if (language === 'python') {
      parser = 'python-structural';
      parsed = parsePython(path, input.content);
    } else if (language === 'json') {
      parser = 'json-structural';
      const jsonOut = parseJson(path, input.content);
      parsed = jsonOut;
      if (jsonOut.tsconfigPaths) {
        Object.assign(tsconfigPaths, jsonOut.tsconfigPaths);
      }
      if (jsonOut.entryHints) {
        for (const hint of jsonOut.entryHints) {
          entryHints.add(normalizePath(hint.replace(/^\.\//, '')));
        }
      }
    } else if (language === 'css') {
      parser = 'css-structural';
      parsed = parseCss(path, input.content);
    } else if (language === 'html') {
      parser = 'html-structural';
      parsed = parseHtml(path, input.content);
    }

    const layerInfo = classifyArchitectureLayer(
      path,
      language,
      parsed.symbols,
      parsed.apiEndpoints,
      entryHints,
    );

    if (!includeTests && layerInfo.layer === 'test') {
      continue;
    }

    parsedFiles.push({
      path,
      name: getFileName(path),
      directory: getDirectory(path),
      extension: getExtension(path),
      language,
      layer: layerInfo.layer,
      layerConfidence: layerInfo.confidence,
      layerReason: layerInfo.reason,
      size: input.size,
      lines: linesArr.length,
      nonEmptyLines,
      content: input.content,
      truncated: input.truncated,
      symbols: parsed.symbols,
      imports: parsed.imports,
      exports: parsed.exports,
      apiEndpoints: parsed.apiEndpoints,
      parser,
      parseErrors: parsed.parseErrors,
      packageDeps: parsed.packageDeps,
      packageDevDeps: parsed.packageDevDeps,
      entryHints: parsed.entryHints,
    });

    if (i % 15 === 0 || i === total - 1) {
      emit?.({
        stage: 'parsing',
        percent: 12 + Math.round(((i + 1) / Math.max(1, total)) * 45),
        message: `Parsing AST & symbols (${i + 1}/${total})...`,
        detail: path,
      });
    }
  }

  // Re-evaluate entry points once all package.json hints are collected
  for (const pf of parsedFiles) {
    if (entryHints.has(pf.path) && pf.layer !== 'entry') {
      pf.layer = 'entry';
      pf.layerConfidence = 'detected';
      pf.layerReason = 'Declared in package.json entry field';
    }
  }

  emit?.({
    stage: 'resolving',
    percent: 66,
    message: 'Resolving imports and detecting circular dependency candidates...',
  });

  const { edges, metrics, circularClusters, externalPackages } = buildDependencyGraph(
    parsedFiles,
    tsconfigPaths,
  );

  emit?.({
    stage: 'graphing',
    percent: 78,
    message: 'Building architecture groups and API map...',
  });

  const groups = buildArchitectureGroups(parsedFiles);
  const apiEndpoints = parsedFiles
    .flatMap((f) => f.apiEndpoints)
    .sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method));

  // Language distribution
  const langMap = new Map<SupportedLanguage, { files: number; lines: number; bytes: number }>();
  for (const f of parsedFiles) {
    const cur = langMap.get(f.language) ?? { files: 0, lines: 0, bytes: 0 };
    cur.files++;
    cur.lines += f.lines;
    cur.bytes += f.size;
    langMap.set(f.language, cur);
  }
  const totalBytes = parsedFiles.reduce((acc, f) => acc + f.size, 0);
  const totalLines = parsedFiles.reduce((acc, f) => acc + f.lines, 0);
  const languageStats: LanguageStat[] = Array.from(langMap.entries())
    .map(([language, stat]) => ({
      language,
      ...stat,
      share: parsedFiles.length > 0 ? Math.round((stat.files / parsedFiles.length) * 100) : 0,
    }))
    .sort((a, b) => b.files - a.files || b.lines - a.lines);

  emit?.({
    stage: 'insights',
    percent: 88,
    message: 'Synthesizing factual code insights...',
  });

  const insights = generateInsights(
    parsedFiles,
    edges,
    metrics,
    circularClusters,
    externalPackages,
    languageStats,
  );

  emit?.({
    stage: 'indexing',
    percent: 95,
    message: 'Indexing files, symbols, and routes for instant search...',
  });

  const searchIndex = buildSearchIndex(parsedFiles, apiEndpoints, externalPackages);

  const durationMs = Math.max(
    1,
    Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - start),
  );

  const internalEdges = edges.filter((e) => e.targetType === 'internal');

  emit?.({
    stage: 'done',
    percent: 100,
    message: `Analysis complete in ${durationMs}ms`,
  });

  return {
    projectId: snapshot.id,
    projectName: snapshot.name,
    source: snapshot.source,
    sourceUrl: snapshot.sourceUrl,
    owner: snapshot.owner,
    repoName: snapshot.repoName,
    branch: snapshot.branch,
    description: snapshot.description,
    analyzedAt: Date.now(),
    files: parsedFiles.sort((a, b) => a.path.localeCompare(b.path)),
    edges,
    groups,
    metrics,
    apiEndpoints,
    insights,
    searchIndex,
    tsconfigPaths,
    summary: {
      totalFiles: parsedFiles.length,
      totalLines,
      totalBytes,
      totalSymbols: parsedFiles.reduce((acc, f) => acc + f.symbols.length, 0),
      totalInternalEdges: internalEdges.length,
      totalExternalDeps: externalPackages.length,
      totalApiEndpoints: apiEndpoints.length,
      circularCandidateCount: circularClusters.length,
      orphanCount: Object.values(metrics).filter((m) => m.isOrphan).length,
      entryPointCount: parsedFiles.filter((f) => f.layer === 'entry').length,
      ignoredCount: snapshot.ignoredCount,
      truncatedCount: snapshot.truncatedCount,
      durationMs,
      languageStats,
      externalPackages,
      circularClusters,
    },
  };
}
