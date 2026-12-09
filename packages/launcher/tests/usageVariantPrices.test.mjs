import { describe, expect, it } from 'vitest';
import { aggregateUsage } from '../src/usage/aggregate.mjs';
import { costForRecord, resolvedPrice } from '../src/usage/pricing.mjs';

const rates = { input: 2, cacheRead: 1, cacheWrite: null, output: 4 };
const catalog = [{ key: 'demo/model', modelId: 'model', providerId: 'demo', rates,
  tiers: [{ threshold: 100, rates: { ...rates, input: 6 } }] }];
const usage = { inputOther: 120, inputCacheRead: 20, inputCacheCreation: 3, output: 5 };

describe('variant pricing defaults', () => {
  it('scales fast prices including long-context tiers and preserves missing cache prices', () => {
    const pricing = { catalog, mappings: {} };
    const fast = resolvedPrice('model-fast', pricing);
    expect(fast).toMatchObject({ baseModelId: 'model', multiplier: 2.5,
      rates: { input: 5, cacheRead: 2.5, cacheWrite: null, output: 10 } });
    expect(costForRecord(usage, fast).costUsd).toBeCloseTo(1900 / 1e6);
    expect(costForRecord(usage, fast).unpricedTokens).toBe(3);
    expect(resolvedPrice('model-healthcare', pricing)).toMatchObject({ multiplier: 1, rates });
    expect(resolvedPrice('model-highspeed', pricing)).toBeNull();
  });

  it('uses separate alias overrides without changing confirmed costs', () => {
    const pricing = { catalog, mappings: { 'alias:model': { rates: { output: 8 } },
      'alias:model-fast': { rates: { input: 0 } } } };
    const facts = [null, 'model-fast'].map((modelId) => ({ ...usage, time: 15, alias: 'demo/model-fast', modelId }));
    const result = aggregateUsage({ facts }, pricing, { from: 0, to: 30, bucket: 'hour', model: null, workspace: null });
    expect(result.models.find((row) => row.id === 'alias:model-fast').price).toMatchObject({
      estimatedFromAlias: true, custom: true, rates: { input: 0, output: 20 },
    });
    expect(result.models.find((row) => row.id === 'model:model-fast').price.rates.output).toBe(10);
  });
});
