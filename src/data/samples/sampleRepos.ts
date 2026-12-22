import type { RepoSnapshot } from '../../types/atlas';

export interface SampleRepoDefinition {
  id: string;
  title: string;
  subtitle: string;
  stack: string[];
  snapshot: () => RepoSnapshot;
}

const PULSEFLOW_FILES = [
  {
    path: 'package.json',
    content: JSON.stringify(
      {
        name: 'pulseflow-platform',
        version: '2.4.0',
        private: true,
        main: 'src/server/server.ts',
        scripts: {
          dev: 'vite',
          api: 'tsx src/server/server.ts',
          worker: 'python worker/processor.py',
        },
        dependencies: {
          react: '^19.0.0',
          'react-dom': '^19.0.0',
          express: '^4.21.0',
          zod: '^3.23.0',
          '@tanstack/react-query': '^5.59.0',
        },
        devDependencies: {
          typescript: '^5.8.0',
          vitest: '^2.1.0',
        },
      },
      null,
      2,
    ),
  },
  {
    path: 'tsconfig.json',
    content: JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2022',
          module: 'ESNext',
          paths: {
            '@/*': ['./src/*'],
          },
        },
      },
      null,
      2,
    ),
  },
  {
    path: 'index.html',
    content: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>PulseFlow — Workflow Orchestrator</title>
    <link rel="stylesheet" href="./src/styles/theme.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="./src/main.tsx"></script>
  </body>
</html>`,
  },
  {
    path: 'src/styles/theme.css',
    content: `:root {
  --pf-bg: #080b14;
  --pf-surface: #111625;
  --pf-accent: #8b5cf6;
  --pf-cyan: #38bdf8;
}

.pf-shell {
  background: var(--pf-bg);
  color: #f1f5f9;
}`,
  },
  {
    path: 'src/main.tsx',
    content: `import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { AuthProvider } from './state/authContext';
import './styles/theme.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <AuthProvider>
    <App />
  </AuthProvider>,
);`,
  },
  {
    path: 'src/App.tsx',
    content: `import React from 'react';
import { WorkflowBoard } from './components/WorkflowBoard';
import { MetricsHeader } from './components/MetricsHeader';
import { useWorkflows } from './hooks/useWorkflows';

export function App() {
  const { workflows, triggerRun } = useWorkflows();
  return (
    <main className="pf-shell">
      <MetricsHeader count={workflows.length} />
      <WorkflowBoard items={workflows} onTrigger={triggerRun} />
    </main>
  );
}`,
  },
  {
    path: 'src/components/MetricsHeader.tsx',
    content: `import React from 'react';
import { formatDuration } from '../utils/formatters';

export function MetricsHeader({ count }: { count: number }) {
  return (
    <header>
      <h1>PulseFlow ({count} pipelines)</h1>
      <span>Avg latency: {formatDuration(142)}</span>
    </header>
  );
}`,
  },
  {
    path: 'src/components/WorkflowBoard.tsx',
    content: `import React from 'react';
import type { Workflow } from '../models/workflow';
import { useAuth } from '../state/authContext';

export function WorkflowBoard({
  items,
  onTrigger,
}: {
  items: Workflow[];
  onTrigger: (id: string) => void;
}) {
  const { user } = useAuth();
  return (
    <section>
      <p>Workspace: {user?.email ?? 'anonymous'}</p>
      <ul>
        {items.map((wf) => (
          <li key={wf.id}>
            <span>{wf.name}</span>
            <button onClick={() => onTrigger(wf.id)}>Run</button>
          </li>
        ))}
      </ul>
    </section>
  );
}`,
  },
  {
    path: 'src/hooks/useWorkflows.ts',
    content: `import { useState, useEffect } from 'react';
import type { Workflow } from '../models/workflow';
import { apiClient } from '../services/apiClient';

export function useWorkflows() {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);

  useEffect(() => {
    apiClient.listWorkflows().then(setWorkflows);
  }, []);

  const triggerRun = async (id: string) => {
    return apiClient.triggerWorkflow(id);
  };

  return { workflows, triggerRun };
}`,
  },
  {
    path: 'src/state/authContext.tsx',
    content: `import React, { createContext, useContext, useState } from 'react';

interface User {
  id: string;
  email: string;
}

const AuthContext = createContext<{ user: User | null }>({ user: null });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user] = useState<User | null>({ id: 'u_1', email: 'dev@pulseflow.io' });
  return <AuthContext.Provider value={{ user }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}`,
  },
  {
    path: 'src/services/apiClient.ts',
    content: `import type { Workflow } from '../models/workflow';

export const apiClient = {
  async listWorkflows(): Promise<Workflow[]> {
    const res = await fetch('/api/v1/workflows');
    return res.json();
  },
  async triggerWorkflow(id: string) {
    const res = await fetch(\`/api/v1/workflows/\${id}/runs\`, { method: 'POST' });
    return res.json();
  },
};`,
  },
  {
    path: 'src/models/workflow.ts',
    content: `export type RunStatus = 'queued' | 'running' | 'succeeded' | 'failed';

export interface Workflow {
  id: string;
  name: string;
  schedule: string;
  lastStatus: RunStatus;
}

export interface WorkflowRun {
  id: string;
  workflowId: string;
  status: RunStatus;
  startedAt: string;
}`,
  },
  {
    path: 'src/server/server.ts',
    content: `import express from 'express';
import { workflowRouter } from './routes/workflows';
import { healthRouter } from './routes/health';
import { requestLogger } from './middleware/auth';

const app = express();
app.use(express.json());
app.use(requestLogger);

app.use('/api/v1/workflows', workflowRouter);
app.use('/health', healthRouter);

app.listen(4000, () => {
  console.log('PulseFlow API listening on :4000');
});

export { app };`,
  },
  {
    path: 'src/server/middleware/auth.ts',
    content: `import type { Request, Response, NextFunction } from 'express';

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.headers.authorization) {
    return res.status(401).json({ error: 'Missing token' });
  }
  return next();
}

export function requestLogger(req: Request, _res: Response, next: NextFunction) {
  console.log(req.method, req.url);
  next();
}`,
  },
  {
    path: 'src/server/routes/workflows.ts',
    content: `import express from 'express';
import { requireAuth } from '../middleware/auth';
import { workflowController } from '../controllers/workflowController';

export const workflowRouter = express.Router();

workflowRouter.get('/api/v1/workflows', requireAuth, workflowController.list);
workflowRouter.get('/api/v1/workflows/:id', requireAuth, workflowController.getById);
workflowRouter.post('/api/v1/workflows', requireAuth, workflowController.create);
workflowRouter.post('/api/v1/workflows/:id/runs', requireAuth, workflowController.triggerRun);
workflowRouter.delete('/api/v1/workflows/:id', requireAuth, workflowController.remove);`,
  },
  {
    path: 'src/server/routes/health.ts',
    content: `import express from 'express';
export const healthRouter = express.Router();

healthRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'pulseflow-api' });
});`,
  },
  {
    path: 'src/server/controllers/workflowController.ts',
    content: `import { workflowService } from '../services/workflowService';
import { schedulerService } from '../services/schedulerService';

export const workflowController = {
  list: () => workflowService.findAll(),
  getById: (id: string) => workflowService.findById(id),
  create: (payload: { name: string }) => schedulerService.register(payload.name),
  triggerRun: (id: string) => workflowService.enqueueRun(id),
  remove: (id: string) => workflowService.delete(id),
};`,
  },
  {
    path: 'src/server/services/workflowService.ts',
    content: `import { workflowRepo } from '../data/workflowRepository';
import { schedulerService } from './schedulerService';

export const workflowService = {
  findAll() {
    return workflowRepo.list();
  },
  findById(id: string) {
    return workflowRepo.get(id);
  },
  enqueueRun(id: string) {
    return schedulerService.dispatch(id);
  },
  delete(id: string) {
    return workflowRepo.remove(id);
  },
};`,
  },
  {
    path: 'src/server/services/schedulerService.ts',
    content: `import { workflowService } from './workflowService';
import { formatDuration } from '../../utils/formatters';

export const schedulerService = {
  register(name: string) {
    return { id: 'wf_new', name, createdIn: formatDuration(12) };
  },
  dispatch(workflowId: string) {
    const existing = workflowService.findById(workflowId);
    return { dispatched: Boolean(existing), workflowId };
  },
};`,
  },
  {
    path: 'src/server/data/workflowRepository.ts',
    content: `import type { Workflow } from '../../models/workflow';

const seed: Workflow[] = [
  { id: 'wf_1', name: 'Nightly ETL', schedule: '0 2 * * *', lastStatus: 'succeeded' },
  { id: 'wf_2', name: 'Invoice Sync', schedule: '*/15 * * * *', lastStatus: 'running' },
];

export const workflowRepo = {
  list: () => seed,
  get: (id: string) => seed.find((w) => w.id === id) ?? null,
  remove: (id: string) => seed.filter((w) => w.id !== id),
};`,
  },
  {
    path: 'src/utils/formatters.ts',
    content: `export function formatDuration(ms: number): string {
  if (ms < 1000) return \`\${ms}ms\`;
  return \`\${(ms / 1000).toFixed(2)}s\`;
}`,
  },
  {
    path: 'src/utils/legacyChecksum.ts',
    content: `/** Standalone helper kept for migration checks (intentionally unreferenced). */
export function legacyChecksum(input: string): number {
  let acc = 0;
  for (let i = 0; i < input.length; i++) {
    acc = (acc * 31 + input.charCodeAt(i)) | 0;
  }
  return acc;
}`,
  },
  {
    path: 'worker/processor.py',
    content: `"""Async job processor service built with FastAPI."""
from fastapi import FastAPI
from .pipeline import execute_pipeline
from .telemetry import record_metric

app = FastAPI(title="PulseFlow Worker")


class JobPayload:
    def __init__(self, job_id: str, workflow_id: str):
        self.job_id = job_id
        self.workflow_id = workflow_id


@app.get("/worker/status")
async def get_status():
    return {"status": "ready"}


@app.post("/worker/jobs")
async def submit_job(payload: dict):
    result = execute_pipeline(payload)
    record_metric("job_completed", 1)
    return {"accepted": True, "result": result}
`,
  },
  {
    path: 'worker/pipeline.py',
    content: `from .telemetry import record_metric


def execute_pipeline(payload: dict) -> dict:
    """Runs workflow steps sequentially."""
    record_metric("pipeline_start", 1)
    return {"steps": len(payload.get("steps", [])), "ok": True}
`,
  },
  {
    path: 'worker/telemetry.py',
    content: `import json


def record_metric(name: str, value: float) -> str:
    return json.dumps({"metric": name, "value": value})
`,
  },
];

const LEDGER_FILES = [
  {
    path: 'package.json',
    content: JSON.stringify(
      {
        name: 'ledger-core',
        version: '1.8.2',
        main: 'src/index.ts',
        dependencies: { fastify: '^5.0.0', stripe: '^17.0.0', zod: '^3.23.0', pino: '^9.0.0' },
      },
      null,
      2,
    ),
  },
  {
    path: 'src/index.ts',
    content: `import Fastify from 'fastify';
import { registerBillingRoutes } from './routes/billing';
import { registerWebhookRoutes } from './routes/webhooks';

export function buildServer() {
  const fastify = Fastify({ logger: true });
  registerBillingRoutes(fastify);
  registerWebhookRoutes(fastify);
  return fastify;
}`,
  },
  {
    path: 'src/routes/billing.ts',
    content: `import { invoiceService } from '../services/invoiceService';
import { verifyApiKey } from '../middleware/apiKey';

export function registerBillingRoutes(fastify: any) {
  fastify.get('/v1/invoices', verifyApiKey, invoiceService.list);
  fastify.post('/v1/invoices', verifyApiKey, invoiceService.create);
  fastify.get('/v1/invoices/:id', verifyApiKey, invoiceService.get);
}`,
  },
  {
    path: 'src/routes/webhooks.ts',
    content: `import { webhookService } from '../services/webhookService';

export function registerWebhookRoutes(fastify: any) {
  fastify.post('/v1/webhooks/stripe', webhookService.handleStripe);
}`,
  },
  {
    path: 'src/middleware/apiKey.ts',
    content: `import { logEvent } from '../utils/logger';

export function verifyApiKey(req: any, reply: any, done: () => void) {
  if (!req.headers['x-api-key']) {
    logEvent('auth_missing');
    return reply.code(401).send({ error: 'Unauthorized' });
  }
  done();
}`,
  },
  {
    path: 'src/services/invoiceService.ts',
    content: `import { ledgerRepo } from '../data/ledgerRepo';
import { formatMoney } from '../utils/money';

export const invoiceService = {
  list: () => ledgerRepo.findInvoices(),
  get: (id: string) => ledgerRepo.findById(id),
  create: (amountCents: number) => ({
    id: 'inv_101',
    display: formatMoney(amountCents),
  }),
};`,
  },
  {
    path: 'src/services/webhookService.ts',
    content: `import { invoiceService } from './invoiceService';
import { logEvent } from '../utils/logger';

export const webhookService = {
  handleStripe(event: { type: string; amount: number }) {
    logEvent(\`stripe:\${event.type}\`);
    return invoiceService.create(event.amount);
  },
};`,
  },
  {
    path: 'src/data/ledgerRepo.ts',
    content: `export interface Invoice {
  id: string;
  amountCents: number;
  status: 'paid' | 'open';
}

export const ledgerRepo = {
  findInvoices: (): Invoice[] => [],
  findById: (id: string): Invoice | null => (id ? { id, amountCents: 4900, status: 'paid' } : null),
};`,
  },
  {
    path: 'src/utils/money.ts',
    content: `export function formatMoney(cents: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100);
}`,
  },
  {
    path: 'src/utils/logger.ts',
    content: `export function logEvent(event: string): void {
  console.info('[ledger]', event);
}`,
  },
];

export const SAMPLE_REPOS: SampleRepoDefinition[] = [
  {
    id: 'sample-pulseflow',
    title: 'pulseflow-platform',
    subtitle: 'Full-stack React + Express + Python FastAPI workflow engine (includes a cycle candidate & orphan helper)',
    stack: ['TypeScript', 'TSX', 'Python', 'CSS', 'HTML'],
    snapshot: () => ({
      id: 'sample-pulseflow',
      name: 'pulseflow-platform',
      source: 'sample',
      description: 'Interactive sample full-stack repository combining a React dashboard, Express API routes, shared models, and a FastAPI Python worker.',
      files: PULSEFLOW_FILES.map((f) => ({
        path: f.path,
        content: f.content,
        size: new TextEncoder().encode(f.content).byteLength,
      })),
      ignoredCount: 0,
      truncatedCount: 0,
      importedAt: Date.now(),
    }),
  },
  {
    id: 'sample-ledger',
    title: 'ledger-core',
    subtitle: 'Clean modular Fastify billing & Stripe webhook microservice in TypeScript',
    stack: ['TypeScript', 'JSON'],
    snapshot: () => ({
      id: 'sample-ledger',
      name: 'ledger-core',
      source: 'sample',
      description: 'Compact modular billing engine demonstrating route, middleware, service, repository, and utility layers.',
      files: LEDGER_FILES.map((f) => ({
        path: f.path,
        content: f.content,
        size: new TextEncoder().encode(f.content).byteLength,
      })),
      ignoredCount: 0,
      truncatedCount: 0,
      importedAt: Date.now(),
    }),
  },
];
