import { readFileSync } from 'node:fs';
import { lstat, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import {
  PricingError,
  RATE_FIELDS,
  fetchPublicCatalog,
  numberOrNull,
} from './pricingCatalog.mjs';
import { nextContinuity, sanitizedContinuity, selectedRetained, uniqueDefaults } from './pricingContinuity.mjs';
import { createCatalogMatcher } from './pricingMatch.mjs';

export { PricingError } from './pricingCatalog.mjs';

const OPENROUTER_SNAPSHOT = JSON.parse(readFileSync(
  new URL('./openrouter-pricing-snapshot.json', import.meta.url),
  'utf8',
));

const CATALOG_TTL_MS = 24 * 60 * 60 * 1000;
const FAILED_REFRESH_RETRY_MS = 30 * 60 * 1000;
const MAX_CATALOG_BYTES = 12 * 1024 * 1024;
const EMPTY_RATES = { input: null, cacheRead: null, cacheWrite: null, output: null };
const SNAPSHOT_AT = OPENROUTER_SNAPSHOT.fetchedAt;
const IDENTITY_VERSION = 1;
const MAX_BATCH_MAPPINGS = 1_000;
const CURATED_SNAPSHOT = [
  ['openai', 'OpenAI', 'gpt-6-astra', 10, 1, 12.5, 50],
  ['openai', 'OpenAI', 'gpt-6-sol', 2, 0.2, 2.5, 10],
  ['openai', 'OpenAI', 'gpt-6-luna', 0.1, 0.01, 0.125, 0.5],
  ['anthropic', 'Anthropic', 'claude-sonnet-4-6', 3, 0.3, 3.75, 15],
  ['deepseek', 'DeepSeek', 'deepseek-v4-pro', 0.435, 0.003625, null, 0.87],
  ['deepseek', 'DeepSeek', 'deepseek-v4-flash', 0.15, 0.003, null, 0.6],
  ['moonshotai', 'Moonshot AI', 'kimi-k2.7-code', 0.95, 0.19, null, 4],
  ['moonshotai', 'Moonshot AI', 'kimi-k2.6', 0.95, 0.16, null, 4],
  ['openai', 'OpenAI', 'gpt-5.4', 2.5, 0.25, null, 15],
  ['openai', 'OpenAI', 'gpt-5.1', 1.25, 0.125, null, 10],
  ['anthropic', 'Anthropic', 'claude-sonnet-4-5', 3, 0.3, 3.75, 15],
  ['anthropic', 'Anthropic', 'claude-opus-4-5', 5, 0.5, 6.25, 25],
  ['google', 'Google', 'gemini-3.1-pro-preview', 2, 0.2, null, 12],
];
const SNAPSHOT_TIERS = {
  'openai/gpt-6-astra': { threshold: 272_000, rates: { input: 20, cacheRead: 2, cacheWrite: 25, output: 75 } },
  'openai/gpt-6-sol': { threshold: 272_000, rates: { input: 4, cacheRead: 0.4, cacheWrite: 5, output: 15 } },
  'openai/gpt-6-luna': { threshold: 272_000, rates: { input: 0.2, cacheRead: 0.02, cacheWrite: 0.25, output: 0.75 } },
  'openai/gpt-5.4': { threshold: 272_000, rates: { input: 5, cacheRead: 0.5, cacheWrite: null, output: 22.5 } },
  'google/gemini-3.1-pro-preview': {
    threshold: 200_000, rates: { input: 4, cacheRead: 0.4, cacheWrite: null, output: 18 },
  },
};

function snapshotCatalog() {
  const curated = CURATED_SNAPSHOT.map(([
    providerId, providerName, modelId, input, cacheRead, cacheWrite, output,
  ]) => {
    const key = `${providerId}/${modelId}`;
    return {
      key, providerId, providerName, modelId, name: modelId,
      rates: { input, cacheRead, cacheWrite, output },
      tiers: SNAPSHOT_TIERS[key] ? [SNAPSHOT_TIERS[key]] : undefined,
    };
  });
  const openRouter = Array.isArray(OPENROUTER_SNAPSHOT.catalog)
    ? OPENROUTER_SNAPSHOT.catalog.filter(validCatalogEntry).map(projectCatalogEntry) : [];
  return [...curated, ...openRouter];
}

function validModel(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 256 && !/[\0\r\n]/.test(value);
}

function validateRates(value) {
  if (value === undefined) return undefined;
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new PricingError(400, '单价格式无效');
  }
  const rates = {};
  for (const key of Object.keys(value)) {
    if (!RATE_FIELDS.includes(key) || numberOrNull(value[key]) === null) {
      throw new PricingError(400, '单价格式无效');
    }
    rates[key] = value[key];
  }
  return rates;
}

function validateCatalogKey(key, catalog, retained) {
  if (key !== null && key !== undefined && typeof key !== 'string') {
    throw new PricingError(400, '目录模型无效');
  }
  if (key && !catalog.some((entry) => entry.key === key) && !Object.hasOwn(retained, key)) {
    throw new PricingError(400, '目录模型不存在');
  }
  return key ?? null;
}

function validateMapping(input, catalog, retained) {
  if (input === null || typeof input !== 'object' || !validModel(input.model)) {
    throw new PricingError(400, '模型 ID 无效');
  }
  if (input.remove === true) return { model: input.model, remove: true };
  const catalogKey = validateCatalogKey(input.catalogKey, catalog, retained);
  const rates = validateRates(input.rates);
  if (!catalogKey && !hasRates(rates)) {
    throw new PricingError(400, '请选择目录模型或填写单价');
  }
  return { model: input.model, catalogKey, rates: hasRates(rates) ? rates : undefined };
}

function validatePut(input, catalog, retained) {
  if (input !== null && typeof input === 'object' && Array.isArray(input.mappings)) {
    if (input.mappings.length === 0 || input.mappings.length > MAX_BATCH_MAPPINGS) {
      throw new PricingError(400, '批量映射数量无效');
    }
    const mappings = input.mappings.map((mapping) => validateMapping(mapping, catalog, retained));
    const models = new Set();
    for (const mapping of mappings) {
      if (models.has(mapping.model)) throw new PricingError(400, '批量映射包含重复模型 ID');
      models.add(mapping.model);
    }
    return mappings;
  }
  return [validateMapping(input, catalog, retained)];
}

function hasRates(rates) {
  return rates !== undefined && Object.keys(rates).length > 0;
}

async function saveState(path, serialized) {
  const dir = dirname(path);
  await mkdir(dir, { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  await writeFile(temporary, serialized, { mode: 0o600 });
  await rename(temporary, path);
}

function validRates(value) {
  return value !== null && typeof value === 'object' && RATE_FIELDS.every((key) =>
    value[key] === null || numberOrNull(value[key]) !== null);
}

function validTier(tier) {
  return Number.isSafeInteger(tier?.threshold) && tier.threshold > 0 && validRates(tier.rates);
}

function validTiers(tiers) {
  return tiers === undefined || Array.isArray(tiers) && tiers.length <= 20 && tiers.every(validTier);
}

function validCatalogEntry(entry) {
  if (entry === null || typeof entry !== 'object') return false;
  return ['key', 'providerId', 'modelId', 'name', 'providerName'].every((key) =>
    validModel(entry[key])) && validRates(entry.rates) && validTiers(entry.tiers);
}

function projectRates(rates) {
  return Object.fromEntries(RATE_FIELDS.map((key) => [key, rates[key]]));
}

function projectCatalogEntry(entry) {
  return {
    key: entry.key, providerId: entry.providerId,
    providerName: entry.providerName, modelId: entry.modelId, name: entry.name,
    rates: projectRates(entry.rates),
    tiers: entry.tiers?.map((tier) => ({ threshold: tier.threshold, rates: projectRates(tier.rates) })),
  };
}

function sanitizedMapping(alias, mapping) {
  if (!validModel(alias) || mapping === null || typeof mapping !== 'object') return null;
  if (mapping.catalogKey !== null && !validModel(mapping.catalogKey)) return null;
  try {
    return { catalogKey: mapping.catalogKey, rates: validateRates(mapping.rates) };
  } catch {
    return null;
  }
}

function sanitizedMappings(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null;
  const mappings = Object.create(null);
  for (const [alias, mapping] of Object.entries(value)) {
    const cleaned = sanitizedMapping(alias, mapping);
    if (cleaned === null) return null;
    mappings[alias] = cleaned;
  }
  return mappings;
}

function validStoredCatalog(parsed) {
  if (!Array.isArray(parsed?.catalog) || parsed.catalog.length === 0 || parsed.catalog.length > 11_000 ||
      !parsed.catalog.every(validCatalogEntry)) return false;
  return true;
}

function sanitizedLegacyMappings(value) {
  const mappings = Object.create(null);
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return mappings;
  for (const [alias, mapping] of Object.entries(value)) {
    const cleaned = sanitizedMapping(alias, mapping);
    if (cleaned !== null) mappings[alias] = cleaned;
  }
  return mappings;
}

function sanitizedState(parsed) {
  if (!validStoredCatalog(parsed)) return null;
  const currentIdentity = parsed.identityVersion === IDENTITY_VERSION;
  const mappings = currentIdentity ? sanitizedMappings(parsed.mappings) : Object.create(null);
  const legacyAliasMappings = sanitizedLegacyMappings(
    currentIdentity ? parsed.legacyAliasMappings : parsed.mappings,
  );
  if (mappings === null || !Number.isFinite(Date.parse(parsed.updatedAt)) ||
      typeof parsed.source !== 'string' || parsed.source.length > 120) return null;
  const continuity = sanitizedContinuity(parsed, {
    builtIn: snapshotCatalog(), curated: CURATED_SNAPSHOT,
    validModel, validEntry: validCatalogEntry, projectEntry: projectCatalogEntry,
  });
  if (continuity === null) return null;
  const lastRefreshError = typeof parsed.lastRefreshError === 'string'
    ? parsed.lastRefreshError.slice(0, 200) : null;
  return {
    catalog: parsed.catalog.map(projectCatalogEntry), mappings, legacyAliasMappings,
    ...continuity, identityVersion: IDENTITY_VERSION,
    legacyMappingsIgnored: Object.keys(legacyAliasMappings).length,
    updatedAt: parsed.updatedAt, source: parsed.source, lastRefreshError,
  };
}

function refreshedState(state, catalog, builtIn, timestamp) {
  if (!validStoredCatalog({ catalog })) throw new PricingError(502, '公开价格目录格式无效');
  const next = {
    ...state, ...nextContinuity(state, catalog, builtIn, projectCatalogEntry), catalog,
    updatedAt: new Date(timestamp).toISOString(), source: 'models.dev + OpenRouter', lastRefreshError: null,
  };
  if (Buffer.byteLength(JSON.stringify(next)) > MAX_CATALOG_BYTES) {
    throw new PricingError(502, '公开价格目录响应过大');
  }
  return next;
}

export function createPricingStore(storageDir, fetchImpl = fetch, now = Date.now) {
  const path = join(storageDir, 'usage-pricing.json');
  const initialCatalog = snapshotCatalog();
  let state = {
    catalog: initialCatalog, mappings: {}, legacyAliasMappings: {}, updatedAt: SNAPSHOT_AT,
    automaticDefaults: uniqueDefaults(initialCatalog), retainedEntries: {},
    identityVersion: IDENTITY_VERSION, legacyMappingsIgnored: 0,
    source: 'OpenRouter built-in snapshot + models.dev curated snapshot', lastRefreshError: null,
  };
  let loadPromise, refreshing;
  let writeQueue = Promise.resolve();
  let lastAttempt = 0;
  function load() {
    loadPromise ??= (async () => {
      try {
        const stat = await lstat(path);
        if (!stat.isFile() || stat.isSymbolicLink() || stat.size > MAX_CATALOG_BYTES) return;
        const parsed = sanitizedState(JSON.parse(await readFile(path, 'utf8')));
        if (parsed !== null) state = parsed;
      } catch {
        // The public built-in snapshot remains available on a fresh or invalid cache.
      }
    })();
    return loadPromise;
  }
  function persist() {
    const serialized = JSON.stringify(state);
    writeQueue = writeQueue.catch(() => undefined).then(() => saveState(path, serialized));
    return writeQueue;
  }
  async function refresh() {
    await load();
    if (refreshing !== undefined) return refreshing;
    lastAttempt = now();
    refreshing = (async () => {
      try {
        const catalog = await fetchPublicCatalog(fetchImpl);
        state = refreshedState(state, catalog, initialCatalog, now());
        await persist();
      } catch (error) {
        state = {
          ...state,
          lastRefreshError: error instanceof PricingError ? error.message : '公开价格目录刷新失败',
        };
        await persist().catch(() => undefined);
      }
      return publicState();
    })().finally(() => { refreshing = undefined; });
    return refreshing;
  }
  function publicState() {
    return {
      catalog: state.catalog, mappings: state.mappings,
      automaticDefaults: state.automaticDefaults, retainedEntries: state.retainedEntries,
      identityVersion: state.identityVersion, legacyMappingsIgnored: state.legacyMappingsIgnored,
      updatedAt: state.updatedAt, source: state.source, lastRefreshError: state.lastRefreshError,
    };
  }
  async function get() {
    await load();
    const updated = Date.parse(state.updatedAt);
    const stale = !Number.isFinite(updated) || now() - updated > CATALOG_TTL_MS;
    if (stale && now() - lastAttempt > FAILED_REFRESH_RETRY_MS) void refresh();
    return publicState();
  }
  async function put(input) {
    await load();
    const values = validatePut(input, state.catalog, state.retainedEntries);
    const mappings = Object.assign(Object.create(null), state.mappings);
    for (const value of values) {
      if (value.remove) delete mappings[value.model];
      else mappings[value.model] = { catalogKey: value.catalogKey, rates: value.rates };
    }
    state = { ...state, mappings,
      retainedEntries: selectedRetained(state.automaticDefaults, mappings, state.retainedEntries) };
    await persist();
    return publicState();
  }
  return { get, put, refresh };
}

const MATCHERS = new WeakMap();
const CATALOG_INDEXES = new WeakMap();

function matcherFor(pricing) {
  let matcher = MATCHERS.get(pricing.catalog);
  if (matcher === undefined) {
    matcher = createCatalogMatcher(pricing.catalog);
    MATCHERS.set(pricing.catalog, matcher);
  }
  return matcher;
}

function indexesFor(catalog) {
  let indexes = CATALOG_INDEXES.get(catalog);
  if (indexes !== undefined) return indexes;
  const byKey = new Map();
  const byModel = new Map();
  for (const entry of catalog) {
    byKey.set(entry.key, entry);
    if (byModel.has(entry.modelId)) byModel.set(entry.modelId, null);
    else byModel.set(entry.modelId, entry);
  }
  indexes = { byKey, byModel };
  CATALOG_INDEXES.set(catalog, indexes);
  return indexes;
}

function mappedEntry(modelId, pricing, mapping) {
  const indexes = indexesFor(pricing.catalog);
  const key = mapping === undefined ? pricing.automaticDefaults?.[modelId] : mapping.catalogKey;
  if (key === null) return { entry: undefined, retained: null };
  if (key === undefined) return { entry: indexes.byModel.get(modelId) ?? undefined, retained: null };
  const entry = indexes.byKey.get(key);
  const retained = entry === undefined ? pricing.retainedEntries?.[key] : null;
  return { entry: entry ?? retained?.entry, retained };
}

function sourceForPrice(pricing, entry, mapping, retained) {
  const manual = mapping?.rates;
  if (manual && RATE_FIELDS.every((key) => Object.hasOwn(manual, key))) return 'manual';
  if (retained) {
    const source = `${retained.source}（旧目录价格，目录项已消失）`;
    return manual ? `手动单价 + ${source}` : source;
  }
  if (manual) return 'manual';
  if (entry?.providerId === 'openrouter') return 'OpenRouter';
  return pricing.source;
}

function priceDescriptor(alias, pricing, entry, mapping, retained = null) {
  const base = entry ?? {};
  const override = mapping ?? {};
  return {
    catalogKey: base.key ?? null,
    provider: base.providerName ?? null,
    modelId: base.modelId ?? alias,
    source: sourceForPrice(pricing, entry, mapping, retained),
    providerId: base.providerId,
    rates: { ...EMPTY_RATES, ...base.rates, ...override.rates },
    tiers: base.tiers,
    manualRates: override.rates,
    custom: override.rates !== undefined,
  };
}

function scaledRates(rates, factor) {
  if (!rates) return rates;
  return Object.fromEntries(Object.entries(rates).map(([key, value]) => [key, value === null ? null : value * factor]));
}

function variantPrice(modelId, mapping, resolveBase) {
  const variant = /-(fast|healthcare)$/.exec(modelId);
  if (!variant || variant.index === 0) return null;
  const baseId = modelId.slice(0, variant.index);
  const base = resolveBase(baseId);
  if (!base) return null;
  const factor = variant[1] === 'fast' ? 2.5 : 1;
  const manualRates = { ...scaledRates(base.manualRates, factor), ...mapping?.rates };
  return { ...base, modelId, source: mapping?.rates ? 'manual' : 'variant-default',
    baseModelId: baseId, multiplier: factor, rates: { ...scaledRates(base.rates, factor), ...manualRates },
    tiers: base.tiers?.map((tier) => ({ ...tier, rates: scaledRates(tier.rates, factor) })),
    manualRates, custom: mapping?.rates !== undefined };
}

function defaultVariantPrice(modelId, pricing, mapping, alias) {
  if (mapping?.catalogKey || RATE_FIELDS.every((field) => Object.hasOwn(mapping?.rates ?? {}, field))) return null;
  return variantPrice(modelId, mapping, (base) => resolvedPrice(base, pricing, alias));
}

export function resolvedPrice(modelId, pricing, alias = false) {
  if (modelId === null) return null;
  const key = alias ? `alias:${modelId}` : modelId;
  const mapping = Object.hasOwn(pricing.mappings, key) ? pricing.mappings[key] : undefined;
  const variant = defaultVariantPrice(modelId, pricing, mapping, alias);
  if (variant) return variant;
  const { entry, retained } = mappedEntry(modelId, pricing, mapping);
  if (entry === undefined && mapping?.rates === undefined) return null;
  return priceDescriptor(modelId, pricing, entry, mapping, retained);
}

export function suggestedPrice(modelId, pricing) {
  if (modelId === null || Object.hasOwn(pricing.mappings, modelId)) return null;
  const match = matcherFor(pricing)(modelId);
  if (match === null) return null;
  const price = priceDescriptor(modelId, pricing, match.entry, undefined);
  return {
    ...price,
    name: match.entry.name,
    matchKind: match.matchKind,
    confidence: match.confidence,
  };
}

function requestRates(record, price) {
  let rates = price?.rates ?? EMPTY_RATES;
  const totalInput = record.inputOther + record.inputCacheRead + record.inputCacheCreation;
  for (const tier of price?.tiers ?? []) {
    if (totalInput > tier.threshold) {
      rates = price?.providerId === 'openrouter'
        ? Object.fromEntries(RATE_FIELDS.map((key) => [key, tier.rates[key] ?? rates[key]]))
        : tier.rates;
    }
  }
  return { ...rates, ...price?.manualRates };
}

export function costForRecord(record, price) {
  const tokenCounts = {
    input: record.inputOther, cacheRead: record.inputCacheRead,
    cacheWrite: record.inputCacheCreation, output: record.output,
  };
  const rates = requestRates(record, price);
  let cost = 0;
  let priced = false;
  let unpricedTokens = 0;
  for (const key of RATE_FIELDS) {
    const count = tokenCounts[key];
    if (count === 0) continue;
    if (rates[key] === null || rates[key] === undefined) unpricedTokens += count;
    else {
      cost += count * rates[key] / 1_000_000;
      priced = true;
    }
  }
  return { costUsd: priced ? cost : null, unpricedTokens };
}
