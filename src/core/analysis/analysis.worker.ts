import type { AnalysisProgress, AnalysisResult, RepoSnapshot } from '../../types/atlas';
import { analyzeRepository } from './analyzer';

export type WorkerRequest = {
  id: string;
  snapshot: RepoSnapshot;
  includeTests: boolean;
};

export type WorkerResponse =
  | { id: string; type: 'progress'; progress: AnalysisProgress }
  | { id: string; type: 'result'; result: AnalysisResult }
  | { id: string; type: 'error'; error: string };

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { id, snapshot, includeTests } = event.data;
  try {
    const result = analyzeRepository(snapshot, {
      includeTests,
      onProgress: (progress) => {
        const msg: WorkerResponse = { id, type: 'progress', progress };
        self.postMessage(msg);
      },
    });
    const done: WorkerResponse = { id, type: 'result', result };
    self.postMessage(done);
  } catch (err) {
    const fail: WorkerResponse = {
      id,
      type: 'error',
      error: err instanceof Error ? err.message : 'Analysis failed inside worker.',
    };
    self.postMessage(fail);
  }
};
