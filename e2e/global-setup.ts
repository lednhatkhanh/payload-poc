import { type ChildProcess, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import {
  CMS_URL,
  DEMO_USER_PASSWORD,
  DRAFT_PREVIEW_SECRET,
  E2E_CMS_PORT,
  E2E_SERVER_MODE,
  E2E_WEB_PORT,
  PAYLOAD_SECRET,
  REVALIDATION_SECRET,
  USE_EXTERNAL_SERVERS,
  WEB_URL,
} from './env.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const LOG_BUFFER_LIMIT = 80;

type ManagedProcess = {
  child: ChildProcess;
  getLogs: () => string;
  name: string;
};

async function waitForUrl(
  url: string,
  options: {
    getLogs?: () => string;
    label: string;
    timeoutMs?: number;
  },
): Promise<void> {
  const timeoutMs = options.timeoutMs ?? 120_000;
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;

  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { cache: 'no-store' });
      if (response.ok) {
        return;
      }
      lastError = new Error(`HTTP ${response.status} from ${url}`);
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  const logs = options.getLogs?.() ?? '';
  const suffix = logs ? `\n--- ${options.label} logs ---\n${logs}` : '';
  throw new Error(
    `Timed out waiting for ${options.label} at ${url}: ${String(lastError)}${suffix}`,
  );
}

function runCommand(command: string, args: string[], env: NodeJS.ProcessEnv): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: REPO_ROOT,
      env,
      stdio: 'inherit',
    });
    child.on('error', reject);
    child.on('exit', (code, signal) => {
      if (code === 0) {
        resolve();
      } else {
        reject(
          new Error(
            `${command} ${args.join(' ')} exited with code=${String(code)} signal=${String(signal)}`,
          ),
        );
      }
    });
  });
}

function spawnManagedServer(name: string, args: string[], env: NodeJS.ProcessEnv): ManagedProcess {
  const buffer: string[] = [];
  const appendChunk = (chunk: Buffer): void => {
    const text = chunk.toString('utf8');
    for (const line of text.split(/\r?\n/)) {
      if (!line) {
        continue;
      }
      buffer.push(line);
      if (buffer.length > LOG_BUFFER_LIMIT) {
        buffer.shift();
      }
    }
  };

  const child = spawn('pnpm', args, {
    cwd: REPO_ROOT,
    detached: true,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  child.stdout?.on('data', appendChunk);
  child.stderr?.on('data', appendChunk);

  return {
    child,
    getLogs: () => buffer.join('\n'),
    name,
  };
}

async function stopProcessGroup(proc: ManagedProcess): Promise<void> {
  const pid = proc.child.pid;
  if (!pid || proc.child.exitCode !== null || proc.child.signalCode !== null) {
    return;
  }

  const exitPromise = new Promise<void>((resolve) => {
    proc.child.once('exit', () => resolve());
  });

  try {
    process.kill(-pid, 'SIGTERM');
  } catch {
    return;
  }

  const timedOut = await Promise.race([
    exitPromise.then(() => false),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(true), 5_000)),
  ]);

  if (timedOut) {
    try {
      process.kill(-pid, 'SIGKILL');
    } catch {
      // Process group already exited.
    }
    await Promise.race([exitPromise, new Promise((resolve) => setTimeout(resolve, 2_000))]);
  }
}

function buildSharedEnv(databaseUrl: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    CMS_URL,
    DATABASE_URL: databaseUrl,
    DEMO_USER_PASSWORD,
    DRAFT_PREVIEW_SECRET,
    NEXT_PUBLIC_CMS_URL: CMS_URL,
    NEXT_TELEMETRY_DISABLED: '1',
    PAYLOAD_SECRET,
    REVALIDATION_SECRET,
    WEB_URL,
  };

  // Force local disk media storage during E2E runs even if GCS env vars exist on the host shell.
  delete env.GCS_BUCKET;
  delete env.GCS_API_ENDPOINT;
  delete env.STORAGE_EMULATOR_HOST;
  delete env.GCS_PUBLIC_BASE_URL;

  return env;
}

export default async function globalSetup(): Promise<() => Promise<void>> {
  if (USE_EXTERNAL_SERVERS) {
    await waitForUrl(`${CMS_URL}/api/health`, { label: 'External CMS' });
    await waitForUrl(`${WEB_URL}/api/health`, { label: 'External Web' });
    return async () => {};
  }

  let container: StartedPostgreSqlContainer | null = null;
  const processes: ManagedProcess[] = [];
  const generatedAgentFiles = [
    path.resolve(REPO_ROOT, 'apps/cms/AGENTS.md'),
    path.resolve(REPO_ROOT, 'apps/web/AGENTS.md'),
  ].filter((filePath) => !fs.existsSync(filePath));
  let cleanedUp = false;

  const cleanup = async (): Promise<void> => {
    if (cleanedUp) {
      return;
    }
    cleanedUp = true;

    for (const proc of processes.toReversed()) {
      await stopProcessGroup(proc);
    }

    if (container) {
      await container.stop();
      container = null;
    }

    // Next.js 16 `next dev` writes AGENTS.md files automatically; remove them if this run created them.
    for (const filePath of generatedAgentFiles) {
      fs.rmSync(filePath, { force: true });
    }
  };

  const onSignal = (): void => {
    void cleanup().finally(() => {
      process.exit(1);
    });
  };

  process.once('SIGINT', onSignal);
  process.once('SIGTERM', onSignal);

  try {
    const externalDbUrl = process.env.E2E_DATABASE_URL ?? process.env.TEST_DATABASE_URL;
    let databaseUrl: string;

    if (externalDbUrl) {
      databaseUrl = externalDbUrl;
    } else {
      console.log('[e2e] Starting PostgreSQL 18 Testcontainer...');
      container = await new PostgreSqlContainer('postgres:18-alpine')
        .withDatabase('payload_e2e')
        .withUsername('postgres')
        .withPassword('postgres')
        .start();
      databaseUrl = container.getConnectionUri();
    }

    const sharedEnv = buildSharedEnv(databaseUrl);

    const payloadTypesPath = path.resolve(REPO_ROOT, 'packages/payload-types/src/payload-types.ts');
    if (!fs.existsSync(payloadTypesPath)) {
      console.log('[e2e] Generating Payload types...');
      await runCommand('pnpm', ['--filter', 'cms', 'generate:types'], sharedEnv);
    }

    console.log('[e2e] Seeding database idempotently...');
    await runCommand('pnpm', ['--filter', 'cms', 'seed'], sharedEnv);

    console.log(`[e2e] Starting CMS (${E2E_SERVER_MODE}) on ${CMS_URL}...`);
    const cmsProcess = spawnManagedServer(
      'CMS',
      ['--filter', 'cms', 'exec', 'next', E2E_SERVER_MODE, '--port', String(E2E_CMS_PORT)],
      sharedEnv,
    );
    processes.push(cmsProcess);

    await waitForUrl(`${CMS_URL}/api/health`, {
      getLogs: cmsProcess.getLogs,
      label: 'CMS health',
    });
    await waitForUrl(`${CMS_URL}/api/tenants?limit=1`, {
      getLogs: cmsProcess.getLogs,
      label: 'CMS API',
    });

    console.log(`[e2e] Starting Web (${E2E_SERVER_MODE}) on ${WEB_URL}...`);
    const webProcess = spawnManagedServer(
      'Web',
      ['--filter', 'web', 'exec', 'next', E2E_SERVER_MODE, '--port', String(E2E_WEB_PORT)],
      sharedEnv,
    );
    processes.push(webProcess);

    await waitForUrl(`${WEB_URL}/api/health`, {
      getLogs: webProcess.getLogs,
      label: 'Web health',
    });

    // Warm up key routes so dev compilation happens before test timeouts start.
    await waitForUrl(`${WEB_URL}/en`, {
      getLogs: webProcess.getLogs,
      label: 'Web storefront warmup',
      timeoutMs: 120_000,
    });
    await waitForUrl(`${CMS_URL}/admin/login`, {
      getLogs: cmsProcess.getLogs,
      label: 'CMS admin login warmup',
      timeoutMs: 120_000,
    });

    console.log('[e2e] Environment ready.');

    return async () => {
      process.off('SIGINT', onSignal);
      process.off('SIGTERM', onSignal);
      await cleanup();
    };
  } catch (error) {
    process.off('SIGINT', onSignal);
    process.off('SIGTERM', onSignal);
    await cleanup();
    throw error;
  }
}
