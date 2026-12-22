import { describe, expect, it } from 'vitest';
import { parseGitHubUrl } from '../importer/githubImporter';
import { shouldIgnorePath, detectLanguage, stripCommonRoot } from '../importer/ignoreRules';
import { isAiConfigured } from '../ai/provider';

describe('GitHub URL Validator & Parser', () => {
  it('parses full URLs, shorthand, and branch URLs', () => {
    expect(parseGitHubUrl('https://github.com/vercel/swr')).toMatchObject({
      owner: 'vercel',
      repo: 'swr',
      normalizedUrl: 'https://github.com/vercel/swr',
    });
    expect(parseGitHubUrl('pmndrs/zustand')).toMatchObject({
      owner: 'pmndrs',
      repo: 'zustand',
    });
    expect(parseGitHubUrl('https://github.com/facebook/react/tree/main')).toMatchObject({
      owner: 'facebook',
      repo: 'react',
      branch: 'main',
    });
  });

  it('rejects non-GitHub hosts and incomplete URLs', () => {
    expect(() => parseGitHubUrl('https://gitlab.com/org/repo')).toThrow();
    expect(() => parseGitHubUrl('https://github.com/onlyowner')).toThrow();
    expect(() => parseGitHubUrl('')).toThrow();
  });
});

describe('Ignore Rules & Language Detection', () => {
  it('ignores node_modules, lockfiles, and binaries while keeping source files', () => {
    expect(shouldIgnorePath('node_modules/react/index.js').ignore).toBe(true);
    expect(shouldIgnorePath('package-lock.json').ignore).toBe(true);
    expect(shouldIgnorePath('assets/logo.png').ignore).toBe(true);
    expect(shouldIgnorePath('src/app.tsx').ignore).toBe(false);
    expect(shouldIgnorePath('worker/main.py').ignore).toBe(false);
  });

  it('detects supported languages accurately', () => {
    expect(detectLanguage('a.ts')).toBe('typescript');
    expect(detectLanguage('b.tsx')).toBe('tsx');
    expect(detectLanguage('c.py')).toBe('python');
    expect(detectLanguage('d.css')).toBe('css');
    expect(detectLanguage('e.html')).toBe('html');
    expect(detectLanguage('f.json')).toBe('json');
  });

  it('strips shared ZIP root prefix cleanly', () => {
    expect(stripCommonRoot(['repo-main/src/a.ts', 'repo-main/package.json'])).toBe('repo-main/');
    expect(stripCommonRoot(['src/a.ts', 'package.json'])).toBe('');
  });
});

describe('AI Provider Consent Gate', () => {
  it('never reports configured without provider, key/endpoint, and explicit consent', () => {
    expect(
      isAiConfigured({ provider: 'none', endpointUrl: '', model: '', apiKey: '', consentGranted: false }),
    ).toBe(false);
    expect(
      isAiConfigured({ provider: 'gemini', endpointUrl: '', model: 'gemini-2.0-flash', apiKey: 'sk-test', consentGranted: false }),
    ).toBe(false);
    expect(
      isAiConfigured({ provider: 'gemini', endpointUrl: '', model: 'gemini-2.0-flash', apiKey: 'sk-test', consentGranted: true }),
    ).toBe(true);
    expect(
      isAiConfigured({ provider: 'local', endpointUrl: 'http://localhost:11434/v1/chat/completions', model: 'llama3', apiKey: '', consentGranted: true }),
    ).toBe(true);
  });
});
