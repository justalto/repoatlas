import type { AnalysisProgress, AnalysisResult, RepoSnapshot } from '../../types/atlas';
import { analyzeRepository } from './analyzer';
import type { WorkerRequest, WorkerResponse } from './analysis.worker';
import { createId } from '../../lib/utils';

export function runAnalysisInWorker(
  snapshot: RepoSnapshot,
  options: {
    includeTests?: boolean;
    onProgress?: (progress: AnalysisProgress) => void;
  } = {},
): Promise<AnalysisResult> {
  if (typeof Worker === 'undefined') {
    return Promise.resolve(analyzeRepository(snapshot, options));
  }

  return new Promise((resolve, reject) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('./analysis.worker.ts', import.meta.url), {
        type: 'module',
      });
    } catch {
      resolve(analyzeRepository(snapshot, options));
      return;
    }

    const id = createId('job');
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const data = event.data;
      if (data.id !== id) return;
      if (data.type === 'progress') {
        options.onProgress?.(data.progress);
      } else if (data.type === 'result') {
        worker.terminate();
        resolve(data.result);
      } else if (data.type === 'error') {
        worker.terminate();
        reject(new Error(data.error));
      }
    };

    worker.onerror = () => {
      worker.terminate();
      // Graceful fallback to main thread if worker fails to load
      try {
        resolve(analyzeRepository(snapshot, options));
      } catch (err) {
        reject(err);
      }
    };

    const req: WorkerRequest = {
      id,
      snapshot,
      includeTests: options.includeTests ?? true,
    };
    worker.postMessage(req);
  });
}
