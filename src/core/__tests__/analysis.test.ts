import { describe, expect, it } from 'vitest';
import { parseTypeScriptOrJs } from '../parsers/tsParser';
import { parsePython } from '../parsers/pythonParser';
import { parseJson } from '../parsers/jsonParser';
import { parseCss, parseHtml } from '../parsers/webParser';
import { analyzeRepository } from '../analysis/analyzer';
import { computeSubgraphByDepth } from '../analysis/dependencyEngine';
import { querySearchIndex } from '../search/searchIndex';
import {
  generateAnalysisReport,
  generateArchitectureSvg,
  generateJsonGraphExport,
  generateMarkdownDocumentation,
  generateMermaidArchitecture,
} from '../export/exporters';
import { SAMPLE_REPOS } from '../../data/samples/sampleRepos';

describe('TypeScript / JavaScript AST Parser', () => {
  it('extracts imports, exports, components, hooks, interfaces, and Express routes', () => {
    const code = `
      import React from 'react';
      import { authMiddleware } from './auth';
      import type { User } from '@/types/user';

      export interface UserProps { id: string; }
      export function useSession() { return null; }
      export const ProfileCard = ({ id }: UserProps) => <div>{id}</div>;
      export function helper(a: number) { return a + 1; }

      const router = createRouter();
      router.get('/api/users/:id', authMiddleware, getUser);
    `;
    const out = parseTypeScriptOrJs('src/ProfileCard.tsx', code, 'tsx');

    expect(out.imports.map((i) => i.specifier)).toContain('react');
    expect(out.imports.map((i) => i.specifier)).toContain('./auth');
    expect(out.imports.find((i) => i.specifier === '@/types/user')?.isTypeOnly).toBe(true);

    expect(out.symbols.find((s) => s.name === 'ProfileCard')?.kind).toBe('component');
    expect(out.symbols.find((s) => s.name === 'useSession')?.kind).toBe('hook');
    expect(out.symbols.find((s) => s.name === 'UserProps')?.kind).toBe('interface');
    expect(out.symbols.find((s) => s.name === 'helper')?.kind).toBe('function');

    expect(out.apiEndpoints).toHaveLength(1);
    expect(out.apiEndpoints[0].method).toBe('GET');
    expect(out.apiEndpoints[0].path).toBe('/api/users/:id');
    expect(out.apiEndpoints[0].middleware).toContain('authMiddleware');
    expect(out.apiEndpoints[0].handler).toBe('getUser');
  });

  it('detects Next.js App Router endpoint handlers', () => {
    const code = `
      export async function GET() { return new Response('ok'); }
      export async function POST() { return new Response('created', { status: 201 }); }
    `;
    const out = parseTypeScriptOrJs('src/app/api/orders/[id]/route.ts', code, 'typescript');
    expect(out.apiEndpoints.map((e) => e.method).sort()).toEqual(['GET', 'POST']);
    expect(out.apiEndpoints[0].path).toBe('/api/orders/:id');
    expect(out.apiEndpoints[0].framework).toBe('nextjs');
  });
});

describe('Python Structural Parser', () => {
  it('extracts imports, classes, methods, functions, and FastAPI/Flask routes', () => {
    const py = `
"""Sample module docstring."""
from fastapi import FastAPI
from .services import runner
import json, os

app = FastAPI()

class JobService:
    def run(self, job_id: str):
        return job_id

@app.get("/jobs/{job_id}")
async def read_job(job_id: str):
    return {"id": job_id}

@app.route("/legacy", methods=["GET", "POST"])
def legacy():
    return "ok"
`;
    const out = parsePython('api/main.py', py);
    expect(out.imports.map((i) => i.specifier)).toEqual(
      expect.arrayContaining(['fastapi', '.services', 'json', 'os']),
    );
    expect(out.symbols.some((s) => s.name === 'JobService' && s.kind === 'class')).toBe(true);
    expect(out.symbols.some((s) => s.name === 'JobService.run' && s.kind === 'method')).toBe(true);
    expect(out.apiEndpoints.some((e) => e.method === 'GET' && e.path === '/jobs/{job_id}' && e.framework === 'fastapi')).toBe(true);
    expect(out.apiEndpoints.filter((e) => e.framework === 'flask')).toHaveLength(2);
  });
});

describe('JSON / CSS / HTML Parsers', () => {
  it('extracts package.json dependencies and entry hints', () => {
    const out = parseJson(
      'package.json',
      JSON.stringify({ main: 'src/index.ts', dependencies: { react: '19' }, devDependencies: { vitest: '2' } }),
    );
    expect(out.packageDeps).toEqual(['react']);
    expect(out.packageDevDeps).toEqual(['vitest']);
    expect(out.entryHints).toEqual(['src/index.ts']);
  });

  it('extracts CSS imports and variables', () => {
    const out = parseCss('src/theme.css', '@import "./reset.css";\n:root { --ra-accent: #8b5cf6; }');
    expect(out.imports[0].specifier).toBe('./reset.css');
    expect(out.symbols[0].name).toBe('--ra-accent');
  });

  it('extracts HTML script and stylesheet references', () => {
    const out = parseHtml('index.html', '<html><head><title>Demo</title><link rel="stylesheet" href="./a.css"/></head><body><script src="./main.ts"></script></body></html>');
    expect(out.imports.map((i) => i.specifier)).toEqual(expect.arrayContaining(['./a.css', './main.ts']));
  });
});

describe('Full Repository Analyzer, Graph, Search & Exporters', () => {
  it('analyzes pulseflow sample repo accurately including cycle candidate and orphan detection', () => {
    const snapshot = SAMPLE_REPOS[0].snapshot();
    const result = analyzeRepository(snapshot);

    expect(result.summary.totalFiles).toBe(snapshot.files.length);
    expect(result.summary.totalInternalEdges).toBeGreaterThan(10);
    expect(result.summary.totalApiEndpoints).toBeGreaterThanOrEqual(7); // Express + FastAPI routes
    expect(result.summary.circularCandidateCount).toBeGreaterThanOrEqual(1); // workflowService <-> schedulerService
    expect(result.summary.orphanCount).toBeGreaterThanOrEqual(1); // legacyChecksum.ts

    const cycleFiles = result.summary.circularClusters.flat();
    expect(cycleFiles).toContain('src/server/services/workflowService.ts');
    expect(cycleFiles).toContain('src/server/services/schedulerService.ts');

    // Direct vs transitive subgraph traversal
    const sub = computeSubgraphByDepth('src/App.tsx', result.edges, 2, 'outgoing');
    expect(sub.nodeDepths.get('src/App.tsx')).toBe(0);
    expect(sub.nodeDepths.get('src/hooks/useWorkflows.ts')).toBe(1);
    expect(sub.nodeDepths.get('src/services/apiClient.ts')).toBe(2);

    // Search index hits
    const apiHits = querySearchIndex(result.searchIndex, '/worker/jobs');
    expect(apiHits[0]?.type).toBe('api');

    // Exporters produce valid structured output
    const mermaid = generateMermaidArchitecture(result);
    expect(mermaid).toContain('flowchart LR');

    const svg = generateArchitectureSvg(result, 'dark');
    expect(svg).toContain('<svg');
    expect(svg).toContain('pulseflow-platform');

    const json = JSON.parse(generateJsonGraphExport(result));
    expect(json.generator).toBe('RepoAtlas');
    expect(json.nodes.length).toBe(result.files.length);

    const md = generateMarkdownDocumentation(result);
    expect(md).toContain('```mermaid');

    const report = generateAnalysisReport(result);
    expect(report).toContain('Methodology & Limitations');
  });
});
