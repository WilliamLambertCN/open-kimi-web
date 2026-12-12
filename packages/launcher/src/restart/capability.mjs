import { requestJsonDocument } from '../cron/transport.mjs';

function declaresIdleShutdown(document) {
  const operation = document?.paths?.['/api/v1/shutdown']?.post;
  if (!Array.isArray(operation?.parameters)) return false;
  return operation.parameters.some((parameter) => parameter?.in === 'query' && parameter.name === 'if_idle' &&
    Array.isArray(parameter.schema?.enum) && parameter.schema.enum.includes('true'));
}

export async function restartUnavailable(state, authorization) {
  if (state.closed || typeof state.prepare !== 'function' || typeof state.stop !== 'function') {
    return 'unmanaged-or-unsupported';
  }
  if (!state.backend || !state.quiesce) return 'atomic-restart-unavailable';
  try {
    const document = await requestJsonDocument(state.fetchImpl, new URL('/openapi.json', state.target), authorization);
    if (!declaresIdleShutdown(document)) return 'unmanaged-or-unsupported';
  } catch { return 'unmanaged-or-unsupported'; }
  if (state.closed) return 'unmanaged-or-unsupported';
}
