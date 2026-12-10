import { copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { stageWeb } from './stage-web.mjs';

await stageWeb();

const pkg = fileURLToPath(new URL('..', import.meta.url));
for (const f of ['LICENSE', 'THIRD_PARTY_NOTICES.md']) {
  copyFileSync(fileURLToPath(new URL(`../../../${f}`, import.meta.url)), `${pkg}/${f}`);
}
console.log('staged LICENSE, THIRD_PARTY_NOTICES.md');
