import { setTimeout as delay } from 'node:timers/promises';
import { isDeepStrictEqual } from 'node:util';
import { loopbackOrigin, requestJson } from './cron/transport.mjs';
import { checkRestartOrigin, readRestartBody, RestartError } from './restart/http.mjs';

const PATH = '/api/v1/okw/subagent-pool/remove';
const versions = new Set(['2.8.0', '2.8.1', '2.9.1']);
const writing = new WeakSet();

export function poolFileCapability({ usageHome, officialWebVersion }) {
  return Boolean(usageHome) && versions.has(officialWebVersion);
}

function validateBody(body) {
  const keys = ['alias', 'expectedDescription', 'expectedDefault'];
  if (!body || Object.keys(body).length !== keys.length || !keys.every((key) => typeof body[key] === 'string')) {
    throw new RestartError('invalid-body', 400);
  }
  if (!body.alias || !body.expectedDefault || body.alias === body.expectedDefault) throw new Error('configChanged');
  return body;
}

function expectedSection(section, { alias, expectedDescription, expectedDefault }) {
  const entries = section?.models;
  if (!entries || !Object.hasOwn(entries, alias) || entries[alias] !== expectedDescription) throw new Error('configChanged');
  if ((section.defaultModel ?? section.model) !== expectedDefault || !Object.hasOwn(entries, expectedDefault)) {
    throw new Error('configChanged');
  }
  const models = { ...entries };
  delete models[alias];
  return { ...section, models };
}

async function authorize(req, context) {
  if (!poolFileCapability(context)) throw new RestartError('unavailable', 404);
  if (!/^Bearer \S+$/i.test(req.headers.authorization ?? '')) throw new RestartError('unauthorized', 401);
  const origin = loopbackOrigin(context.target);
  const get = (path) => requestJson(context.fetchImpl, origin + '/api/v1/' + path, req.headers.authorization);
  const meta = await get('meta');
  if (!versions.has(meta?.server_version) || meta.dangerous_bypass_auth !== false) throw new RestartError('unavailable', 403);
  return get;
}

async function remove(context, get, input) {
  if (writing.has(context)) throw new Error('configChanged');
  writing.add(context);
  try {
    const before = await get('config');
    const expected = expectedSection(before.secondary_model, input);
    const { removePoolFileEntry } = await import('./poolFile.mjs');
    await removePoolFileEntry(context.usageHome, input.alias, input.expectedDescription, input.expectedDefault);
    for (let attempt = 0; attempt < 20; attempt++) {
      await delay(125);
      const after = await get('config');
      if (after.default_model === before.default_model && isDeepStrictEqual(after.secondary_model, expected)) return;
    }
    throw new Error('saveMismatch');
  } finally { writing.delete(context); }
}

function statusFor(error) {
  if (error instanceof RestartError) return [error.status, error.code];
  if (error.code === 'unauthorized') return [401, 'unauthorized'];
  if (['configChanged', 'configLayout', 'saveMismatch'].includes(error.message)) return [409, error.message];
  return [503, 'requestFailed'];
}

export async function servePoolRemoval(req, res, context) {
  if (req.url !== PATH) return false;
  let status = 200;
  let msg = '';
  try {
    if (req.method !== 'POST') throw new RestartError('method-not-allowed', 405);
    checkRestartOrigin(req);
    const get = await authorize(req, context);
    const input = validateBody(await readRestartBody(req, 64 * 1024));
    await remove(context, get, input);
  } catch (error) { [status, msg] = statusFor(error); }
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
    ...(status === 405 ? { allow: 'POST' } : {}) });
  res.end(JSON.stringify({ code: status === 200 ? 0 : status, msg, data: status === 200 ? { removed: true } : {} }));
  return true;
}
