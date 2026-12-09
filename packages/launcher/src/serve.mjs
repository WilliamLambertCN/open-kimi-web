// Launcher assembly: one same-origin HTTP(S) server that serves the resolved
// official or custom web build and proxies /api to the target kimi server.
import { createServer as createHttpServer } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';

import { createAccessUrls } from './accessUrls.mjs';
import { isDebugApiPath, isRemoteControlApiPath } from './apiPathPolicy.mjs';
import { createCronRouteService, serveCron } from './cron/routes.mjs';
import { proxyRequest } from './httpProxy.mjs';
import { localCaRouteForTls } from './localCaRoute.mjs';
import { serveModelDiscovery } from './modelDiscovery.mjs';
import { createRequestMetricsService, serveRequestMetrics } from './metrics/routes.mjs';
import { addMobilePresentation, servePresentationAsset } from './officialPresentation.mjs';
import { metricsHtml, prepareMetricsAssets, serveMetricsAssets } from './metricsAssets.mjs';
import { poolFileCapability, servePoolRemoval } from './poolRemoval.mjs';
import { serveSessionSize } from './sessionSize.mjs';
import { createRestartController } from './restart/controller.mjs';
import { guardRestartWrites, serveRestart } from './restart/routes.mjs';
import { serveStatic } from './staticFiles.mjs';
import { supportsTranscriptPaging, transcriptProxyPath } from './transcriptPaging.mjs';
import { createTransportDiagnostics } from './transportDiagnostics.mjs';
import { createUsageService, serveUsage } from './usage/routes.mjs';
import { createWorkspaceVideo } from './workspaceVideo.mjs';
import { createWsProxy } from './wsProxy.mjs';

export const WS_PATH = '/api/v1/ws';
const DEFAULT_CLOSE_GRACE_MS = 1_000;

async function serveOfficialExtension(req, res, context) {
  if (!context.officialPresentation) return false;
  if (await servePoolRemoval(req, res, context)) return true;
  if (await context.workspaceVideo.serve(req, res)) return true;
  if (await serveCron(req, res, context.cronService)) return true;
  if (await serveSessionSize(req, res, context)) return true;
  if (await serveRequestMetrics(req, res, context)) return true;
  if (await serveUsage(req, res, context.target, context.usageService, context.fetchImpl)) return true;
  return serveModelDiscovery(req, res, context.target);
}

function isForbiddenPath(url, scheduledTasks) {
  return isDebugApiPath(url) || (scheduledTasks && isRemoteControlApiPath(url));
}

function assertCronPresentation(scheduledTasks, officialPresentation) {
  if (scheduledTasks && !officialPresentation) throw new Error('--scheduled-tasks requires the enhanced official web UI');
}

async function serveLocalControl(req, res, context) {
  if (context.officialPresentation && await serveRestart(req, res, context.restart)) return true;
  if (guardRestartWrites(req, res, context.restart)) return true;
  return context.localCaRoute(req, res);
}

function wsProxy(diagnostics, restart) {
  const proxy = createWsProxy(diagnostics, restart?.blocked);
  restart?.transport({ quiesce: proxy.quiesce });
  return proxy;
}

function restartService(officialPresentation, restartControl, target) {
  if (!officialPresentation) return null;
  const service = restartControl ?? createRestartController();
  service.configure(target);
  return service;
}

async function closeCronService(service) {
  await service?.close?.();
}

async function route(req, res, context) {
  const url = req.url ?? '/';
  if (isForbiddenPath(url, context.scheduledTasks)) {
    res.writeHead(404).end('Not Found');
    return;
  }
  if (await serveLocalControl(req, res, context)) return;
  if (await serveOfficialExtension(req, res, context)) return;
  const pathname = url.split('?')[0];
  if (pathname === '/api' || pathname.startsWith('/api/')) {
    proxyRequest(req, res, context.target, undefined, transcriptProxyPath(req, context));
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { allow: 'GET, HEAD', 'content-type': 'text/plain; charset=utf-8' })
      .end('Method Not Allowed');
    return;
  }
  const served = await serveFrontendFiles(req, res, context);
  if (!served) res.writeHead(404).end('Not Found');
}

async function serveFrontendFiles(req, res, context) {
  const { publicDir, officialPresentation, officialWebVersion, metrics } = context;
  if (officialPresentation && await servePresentationAsset(req, res)) return true;
  if (await serveMetricsAssets(req, res, context)) return true;
  const transformHtml = officialPresentation ? (html) => addMobilePresentation(metricsHtml(html, metrics), {
    officialWebVersion, requestMetricsState: metrics.state, poolFileEdit: poolFileCapability(context),
    hasSubagentDefault: metrics.hasSubagentDefault,
  }) : undefined;
  return serveStatic(publicDir, req, res, transformHtml);
}

function closeServer(server, graceMs) {
  return new Promise((resolveClose) => {
    const timer = setTimeout(() => server.closeAllConnections(), graceMs);
    timer.unref();
    server.close(() => {
      clearTimeout(timer);
      resolveClose();
    });
  });
}

function tlsSummary(tls) {
  if (!tls) return null;
  const { fingerprint, expiresAt, source, created, rotated, reason } = tls;
  return { fingerprint, expiresAt, source, created, rotated, reason };
}

function cronBackendOptions(enabled, home, onUnsafeBackend) {
  return { home: enabled ? home : null, onUnsafeBackend: enabled ? onUnsafeBackend : undefined };
}

function requestListener(context, diagnostics) {
  return (req, res) => {
    const trace = diagnostics?.http(req, res, transcriptProxyPath(req, context));
    route(req, res, context).catch((error) => {
      trace?.error(error);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
  };
}

function closeLauncher({ server, wss, closeConnections, cronService, diagnostics, debugLog, closeGraceMs,
  restart, workspaceVideo }) {
  let closing;
  async function close() {
    try {
      workspaceVideo.close();
      await restart?.close();
      closeConnections();
      for (const client of wss.clients) client.terminate();
      await closeServer(server, closeGraceMs);
      await closeCronService(cronService);
    } finally {
      diagnostics?.stop();
      debugLog?.emit('launcher_stop');
      await debugLog?.close();
    }
  }
  return () => { closing ??= close(); return closing; };
}

function createServer(tls, listener, diagnostics) {
  const server = tls
    ? createHttpsServer({ key: tls.key, cert: tls.cert, minVersion: 'TLSv1.2' }, listener)
    : createHttpServer(listener);
  diagnostics?.attach(server);
  return server;
}

async function listen(server, port, host, wss, cronService) {
  try {
    await new Promise((resolveListen, reject) => {
      server.once('error', reject);
      server.listen(port, host, resolveListen);
    });
  } catch (error) {
    wss.close();
    await closeCronService(cronService);
    throw error;
  }
}

export async function createLauncher({
  target,
  publicDir,
  host,
  port,
  interfaces,
  tls = null,
  closeGraceMs = DEFAULT_CLOSE_GRACE_MS,
  officialPresentation = false,
  officialWebVersion,
  scheduledTasks = false,
  onUnsafeBackend,
  usageHome = null,
  usageStorageDir = null,
  usageFetch = fetch,
  debugLog,
  restartControl,
}) {
  assertCronPresentation(scheduledTasks, officialPresentation);
  const metrics = await prepareMetricsAssets(publicDir, officialPresentation, officialWebVersion);
  const restart = restartService(officialPresentation, restartControl, target);
  const localCaRoute = localCaRouteForTls(tls);
  const cronService = createCronRouteService({
    target, enabled: scheduledTasks, fetchImpl: usageFetch,
    ...cronBackendOptions(scheduledTasks, usageHome, onUnsafeBackend),
  });
  const diagnostics = createTransportDiagnostics(debugLog);
  const { wss, handleUpgrade, closeConnections } = wsProxy(diagnostics, restart);
  const usageService = createUsageService({ usageHome, usageStorageDir, fetchImpl: usageFetch });
  const requestMetricsService = createRequestMetricsService(usageHome);
  const workspaceVideo = createWorkspaceVideo(target);
  const context = { target, publicDir, officialPresentation, officialWebVersion, scheduledTasks, usageHome, workspaceVideo,
    usageService, requestMetricsService, cronService, restart, localCaRoute, metrics, fetchImpl: usageFetch };
  const server = createServer(tls, requestListener(context, diagnostics), diagnostics);
  server.on('upgrade', (req, socket, head) => {
    // req.url carries the query string (the official web appends
    // `?client_id=...`); match on the pathname only.
    if ((req.url ?? '').split('?')[0] === WS_PATH) {
      handleUpgrade(req, socket, head, target);
    } else {
      socket.destroy();
    }
  });
  await listen(server, port, host, wss, cronService);
  const boundPort = server.address().port;
  const protocol = tls ? 'https' : 'http';
  const accessUrls = createAccessUrls(host, boundPort, interfaces, protocol);
  debugLog?.emit('launcher_start', {
    enhanced: officialPresentation, webVersion: officialWebVersion, pagingSupported: supportsTranscriptPaging(context),
  });
  return {
    server,
    wss,
    url: accessUrls[0].url,
    accessUrls,
    tls: tlsSummary(tls),
    requestMetricsState: metrics.state,
    streamingState: metrics.streamingState,
    modelThinkingState: metrics.modelThinkingState,
    imagePreviewState: metrics.imagePreviewState,
    sessionMediaState: metrics.sessionMediaState,
    close: closeLauncher({ server, wss, closeConnections, cronService, diagnostics, debugLog, closeGraceMs,
      restart, workspaceVideo }),
  };
}
