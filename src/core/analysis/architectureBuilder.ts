import type {
  ApiEndpoint,
  ArchitectureLayer,
  GraphGroup,
  ParsedFile,
  RelationshipConfidence,
  SupportedLanguage,
  SymbolItem,
} from '../../types/atlas';
import { getDirectory } from '../../lib/utils';

export function classifyArchitectureLayer(
  filePath: string,
  language: SupportedLanguage,
  symbols: SymbolItem[],
  apiEndpoints: ApiEndpoint[],
  entryHints: Set<string>,
): { layer: ArchitectureLayer; confidence: RelationshipConfidence; reason: string } {
  const lower = filePath.toLowerCase();
  const base = lower.split('/').pop() ?? lower;

  // Detected directly from explicit framework/test/asset signatures
  if (language === 'css') {
    return { layer: 'style', confidence: 'detected', reason: 'Stylesheet file extension' };
  }
  if (language === 'html') {
    return { layer: 'view', confidence: 'detected', reason: 'HTML document markup' };
  }
  if (language === 'json' || base.endsWith('.config.ts') || base.endsWith('.config.js') || base.endsWith('.config.mjs')) {
    return { layer: 'config', confidence: 'detected', reason: 'Configuration or manifest file' };
  }
  if (/\.(test|spec)\.(ts|tsx|js|jsx|mjs|py)$/.test(base) || /(^|\/)(tests?|__tests__|e2e)\//.test(lower)) {
    return { layer: 'test', confidence: 'detected', reason: 'Test file naming or directory convention' };
  }
  if (apiEndpoints.length > 0) {
    return {
      layer: 'route',
      confidence: 'detected',
      reason: `Declares ${apiEndpoints.length} API endpoint${apiEndpoints.length === 1 ? '' : 's'}`,
    };
  }
  if (
    entryHints.has(filePath) ||
    /^(main|index|app|server|cli|manage|wsgi|asgi)\.(ts|tsx|js|jsx|mjs|py)$/.test(base) ||
    /(^|\/)src\/(main|index|app|server)\.(ts|tsx|js|jsx|py)$/.test(lower)
  ) {
    return {
      layer: 'entry',
      confidence: entryHints.has(filePath) ? 'detected' : 'inferred',
      reason: entryHints.has(filePath) ? 'Declared in package.json entry field' : 'Conventional bootstrap filename',
    };
  }

  // Inferred from directory/filename conventions and symbol kinds
  if (/(^|\/)(routes?|routers?|endpoints?|api)\//.test(lower) || /route(s|r)?\./.test(base)) {
    return { layer: 'route', confidence: 'inferred', reason: 'Path matches routing convention' };
  }
  if (/(^|\/)(controllers?|handlers?|middleware)\//.test(lower) || /(controller|handler|middleware)\./.test(base)) {
    return { layer: 'controller', confidence: 'inferred', reason: 'Path matches controller/middleware convention' };
  }
  if (/(^|\/)(services?|domain|core|workers?|engine|analysis)\//.test(lower) || /(service|worker|engine)\./.test(base)) {
    return { layer: 'service', confidence: 'inferred', reason: 'Path matches service/business logic convention' };
  }
  if (/(^|\/)(store|stores|state|context|contexts|hooks|redux|atoms)\//.test(lower) || /^use[A-Z]/.test(filePath.split('/').pop() ?? '')) {
    return { layer: 'state', confidence: 'inferred', reason: 'Path matches state or hook convention' };
  }
  if (/(^|\/)(models?|schemas?|db|database|repositories?|prisma|entities|migrations|data|types)\//.test(lower) || /(model|schema|repo|repository|entity)\./.test(base)) {
    return { layer: 'data', confidence: 'inferred', reason: 'Path matches data layer convention' };
  }
  if (
    /(^|\/)(components?|views?|pages?|screens?|ui|layouts?)\//.test(lower) ||
    symbols.some((s) => s.kind === 'component')
  ) {
    const hasComp = symbols.some((s) => s.kind === 'component');
    return {
      layer: 'component',
      confidence: hasComp ? 'detected' : 'inferred',
      reason: hasComp ? 'Exports React/UI component(s)' : 'Path matches UI component directory',
    };
  }
  if (/(^|\/)(utils?|helpers?|lib|shared|common)\//.test(lower) || /(util|utils|helper|helpers|format|logger)\./.test(base)) {
    return { layer: 'utility', confidence: 'inferred', reason: 'Path matches utility/helper convention' };
  }

  return { layer: 'module', confidence: 'inferred', reason: 'General source module' };
}

export function buildArchitectureGroups(files: ParsedFile[]): GraphGroup[] {
  const byDir = new Map<string, ParsedFile[]>();
  for (const file of files) {
    if (file.language === 'markdown') continue;
    const dir = getDirectory(file.path) || '(root)';
    if (!byDir.has(dir)) byDir.set(dir, []);
    byDir.get(dir)!.push(file);
  }

  const groups: GraphGroup[] = [];
  for (const [dir, dirFiles] of byDir.entries()) {
    // Dominant layer inside this folder
    const layerCounts = new Map<ArchitectureLayer, number>();
    for (const f of dirFiles) {
      layerCounts.set(f.layer, (layerCounts.get(f.layer) ?? 0) + 1);
    }
    const dominantLayer = Array.from(layerCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'module';

    groups.push({
      id: `group:${dir}`,
      label: dir === '(root)' ? 'Root' : dir,
      directory: dir,
      layer: dominantLayer,
      filePaths: dirFiles.map((f) => f.path).sort(),
    });
  }

  return groups.sort((a, b) => b.filePaths.length - a.filePaths.length || a.label.localeCompare(b.label));
}
