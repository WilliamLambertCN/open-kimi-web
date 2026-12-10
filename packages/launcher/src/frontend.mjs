// Shared frontend assembly used by both `serve` (cli.mjs) and the
// integration supervisor: TLS resolution, token link resolution, launcher
// creation and the Local/Network link output.
import { networkInterfaces } from 'node:os';
import { createServer as createTcpServer } from 'node:net';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDebugLog, debugLogEnabled } from './debugLog.mjs';
import { launchLinkLines, launchLinkWarnings } from './launchLinks.mjs';
import { resolveLaunchToken } from './launchToken.mjs';
import { metricsStartupMessage } from './metricsAssets.mjs';
import { ensureOfficialBundle, isBundleComplete, officialCacheDir, resolveOfficialVersion } from './officialBundle.mjs';
import { PACKAGED_WEB_VERSION } from './packagedWebVersion.mjs';
import { createLauncher } from './serve.mjs';
import { tlsStatusLines } from './tlsMessages.mjs';
import { defaultHome, ensureManagedTls, loadCustomTls } from './tlsStore.mjs';
import { ensureLocalCaTls } from './tls/localCaStore.mjs';

const TARGET_PROBE_TIMEOUT_MS = 3_000;

async function assertTargetReachable(target, fetchImpl = fetch) {
  const healthUrl = new URL('/api/v1/healthz', target);
  try {
    const response = await fetchImpl(healthUrl, {
      redirect: 'manual',
      signal: AbortSignal.timeout(TARGET_PROBE_TIMEOUT_MS),
    });
    void response.body?.cancel().catch(() => undefined);
  } catch (err) {
    throw new Error(
      `Kimi backend is unreachable at ${target}: ${err.message}. ` +
      'Start the official backend on the configured target (use the real Kimi binary if ' +
      '`kimi` is wrapped), or run `kimi web --host` with integration instead of `pnpm dev`.',
      { cause: err },
    );
  }
}

async function resolveTls(opts, interfaces) {
  if (!opts.https) return null;
  if (opts.certFile) return loadCustomTls(opts);
  const options = { home: opts.home ?? defaultHome(opts.env ?? process.env), host: opts.host, interfaces };
  return await ensureLocalCaTls(options) ?? ensureManagedTls(options);
}

const packagedWebDir = fileURLToPath(new URL(`../official-web/${PACKAGED_WEB_VERSION}/`, import.meta.url));

async function resolveOfficialPublicDir(opts, token) {
  const log = opts.log ?? console.log;
  const warn = opts.warn ?? console.error;
  const version = opts.webVersion ?? (await resolveOfficialVersion(opts.target, token));
  try {
    if (version === PACKAGED_WEB_VERSION && await isBundleComplete(packagedWebDir)) {
      log(`web UI: official ${version} (packaged)`);
      return { publicDir: packagedWebDir, officialWebVersion: version };
    }
    const { dir, cached } = await ensureOfficialBundle({
      version,
      cacheDir: officialCacheDir(version, opts.officialCacheRoot),
      downloadImpl: opts.officialDownload,
      fetchImpl: opts.officialMetadataFetch,
      log,
      warn,
    });
    log(`web UI: official ${version} (${cached ? 'cached' : 'downloaded'})`);
    return { publicDir: dir, officialWebVersion: version };
  } catch (err) {
    throw new Error(
      `official web UI ${version} is unavailable: ${err.message}\n` +
      'Install or enable curl and tar, restore npm network access, then retry.',
      { cause: err },
    );
  }
}

async function resolvePublicDir(opts, token) {
  const log = opts.log ?? console.log;
  if (opts.publicDir) {
    log('web UI: custom directory');
    return { publicDir: opts.publicDir };
  }
  if (opts.webDir) {
    log('web UI: custom directory');
    return { publicDir: opts.webDir };
  }
  return resolveOfficialPublicDir(opts, token);
}

// On Windows the default port can fall inside a Hyper-V/WSL excluded port
// range, making listen() fail with EACCES even though the port is free. When
// the user did not pin --port, walk up one port at a time, then fall back to
// an OS-assigned ephemeral port before giving up.
export const PORT_RETRY_ATTEMPTS = 10;

function usageOptions(opts) {
  return {
    usageHome: opts.usageHome ?? null,
    usageStorageDir: opts.usageStorageDir ?? null,
    usageFetch: opts.usageFetch ?? fetch,
  };
}

const RETRYABLE_LISTEN_CODES = new Set(['EACCES', 'EADDRINUSE']);

function wildcardLoopback(host) {
  if (host === '0.0.0.0') return '127.0.0.1';
  if (host === '::' || host === '[::]') return '::1';
  return null;
}

async function assertLocalAccessPortAvailable(opts) {
  const host = wildcardLoopback(opts.host);
  if (host === null || opts.port === 0) return;
  const probe = createTcpServer();
  await new Promise((resolve, reject) => {
    probe.once('error', reject);
    probe.listen({ host, port: opts.port, exclusive: true }, () => {
      probe.close((err) => (err ? reject(err) : resolve()));
    });
  });
}

const triedRange = (opts) =>
  `could not bind ${opts.host} on ports ${opts.port}-${Math.min(opts.port + PORT_RETRY_ATTEMPTS - 1, 65535)}`;

function rangeExhaustedError(opts, err) {
  // Only Windows reserves whole port ranges (Hyper-V/WSL exclusions); on
  // other platforms the ports are simply taken or restricted.
  const hint = process.platform === 'win32'
    ? 'On Windows the range may be reserved by Hyper-V/WSL; check with ' +
      '"netsh interface ipv4 show excludedportrange protocol=tcp" '
    : 'The port range is occupied or restricted by the system. ';
  return new Error(
    `${triedRange(opts)} and no ephemeral port was available ` +
    `(last error: ${err?.code}: ${err?.message}). ` +
    `${hint}Pick a free port with --port.`,
  );
}

async function createOnEphemeralPort(opts, create, lastError) {
  try {
    const launcher = await create({ ...opts, port: 0 });
    const reason = lastError ? ` (last error: ${lastError.code}: ${lastError.message})` : '';
    (opts.warn ?? console.error)(
      `${triedRange(opts)}${reason}; listening on ephemeral port ${launcher.server.address().port} instead`,
    );
    return launcher;
  } catch (err) {
    throw rangeExhaustedError(opts, err);
  }
}

export async function createLauncherWithRetry(
  opts,
  create = createLauncher,
  assertLocalPort = assertLocalAccessPortAvailable,
) {
  if (opts.portExplicit) {
    await assertLocalPort(opts);
    return create(opts);
  }
  let lastError;
  for (let attempt = 0; attempt < PORT_RETRY_ATTEMPTS; attempt += 1) {
    const port = opts.port + attempt;
    if (port > 65535) break;
    try {
      const candidate = { ...opts, port };
      await assertLocalPort(candidate);
      return await create(candidate);
    } catch (err) {
      if (!RETRYABLE_LISTEN_CODES.has(err?.code)) throw err;
      lastError = err;
    }
  }
  return createOnEphemeralPort(opts, create, lastError);
}

function officialPresentation(opts) {
  return !opts.publicDir && !opts.webDir;
}

function assertScheduledPresentation(enabled, opts) {
  if (enabled && !officialPresentation(opts)) throw new Error('--scheduled-tasks requires the enhanced official web UI');
}

async function createFrontendLauncher(opts, debugLog) {
  try {
    return await createLauncherWithRetry({ ...opts, debugLog });
  } catch (error) {
    await debugLog?.close().catch(() => undefined);
    throw error;
  }
}

function printMetricsStatus(launcher, log, warn) {
  const message = metricsStartupMessage({ state: launcher.requestMetricsState });
  if (message) (launcher.requestMetricsState === 'active' ? log : warn)(message);
}

function printStreamingStatus(launcher, log, warn) {
  if (launcher.streamingState === 'active') log('streaming display: active (official 2.6.3 structure verified)');
  else if (launcher.streamingState && launcher.streamingState !== 'disabled') {
    warn('streaming display: unavailable; original rendering retained');
  }
}

function printModelThinkingStatus(launcher, log, warn) {
  if (launcher.modelThinkingState === 'active') log('model switching: preserves supported session thinking effort');
  else if (launcher.modelThinkingState && launcher.modelThinkingState !== 'disabled') {
    warn('model switching: structure not verified; original thinking behavior retained');
  }
}

function printImagePreviewStatus(launcher, log, warn) {
  if (launcher.imagePreviewState === 'active') log('image preview: uses the displayed image dimensions');
  else if (launcher.imagePreviewState && launcher.imagePreviewState !== 'disabled') {
    warn('image preview: structure not verified; original behavior retained');
  }
}

function printSessionMediaStatus(launcher, log, warn) {
  if (launcher.sessionMediaState === 'active') log('session media: synchronous URL routing enabled');
  else if (launcher.sessionMediaState && launcher.sessionMediaState !== 'disabled') {
    warn('session media: structure not verified; original behavior retained');
  }
}

function printFrontendStatus(opts, launcher, tokenResult, tls, debugLog) {
  const log = opts.log ?? console.log;
  const warn = opts.warn ?? console.error;
  if (debugLog?.file) log(`debug log enabled: OKW home/logs/${basename(debugLog.file)}`);
  printMetricsStatus(launcher, log, warn);
  printStreamingStatus(launcher, log, warn);
  printModelThinkingStatus(launcher, log, warn);
  printImagePreviewStatus(launcher, log, warn);
  printSessionMediaStatus(launcher, log, warn);
  log(`open-kimi-web ready (target: ${opts.target})`);
  for (const line of launchLinkLines(launcher.accessUrls, tokenResult.token)) log(line);
  for (const warning of launchLinkWarnings(tokenResult, Boolean(opts.insecureHttp))) warn(warning);
  for (const line of tls ? tlsStatusLines(tls) : []) log(line);
}

/**
 * Start the OpenWeb listener and print its access links.
 * opts mirrors the serve CLI options; log/warn are injectable for tests.
 * Returns { launcher, tls, tokenResult, publicDir }.
 */
export async function startFrontend({ scheduledTasks = false, ...opts }) {
  assertScheduledPresentation(scheduledTasks, opts);
  await assertTargetReachable(opts.target, opts.targetFetch);
  const interfaces = opts.interfaces ?? networkInterfaces();
  const [tls, tokenResult] = await Promise.all([
    resolveTls(opts, interfaces),
    resolveLaunchToken(opts),
  ]);
  const { publicDir, officialWebVersion } = await resolvePublicDir(opts, tokenResult.token);
  const env = opts.env ?? process.env;
  const debugLog = await createDebugLog({
    enabled: debugLogEnabled(opts.debugLog, env), home: opts.home, env, warn: opts.warn ?? console.error,
  });
  const launcher = await createFrontendLauncher({
    target: opts.target,
    publicDir,
    officialWebVersion,
    officialPresentation: officialPresentation(opts),
    scheduledTasks,
    onUnsafeBackend: scheduledTasks ? opts.onUnsafeBackend : undefined,
    restartControl: opts.restartControl,
    ...usageOptions(opts),
    host: opts.host,
    port: opts.port,
    portExplicit: opts.portExplicit,
    warn: opts.warn,
    tls,
    interfaces,
  }, debugLog);
  printFrontendStatus(opts, launcher, tokenResult, tls, debugLog);
  return { launcher, tls, tokenResult, publicDir };
}
