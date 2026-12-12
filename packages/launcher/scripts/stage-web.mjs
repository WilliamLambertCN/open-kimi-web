import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { curlDownload, isBundleComplete, patchBundleDir } from '../src/officialBundle.mjs';
import { PACKAGED_WEB_VERSION } from '../src/packagedWebVersion.mjs';

const registry = 'https://registry.npmjs.org/@moonshot-ai/kimi-code';
const integrity = 'sha512-v+bUdMBkeXyeLoG+19OVmtT8d2RsfJq7FH+giPi/YbjV/YzAfwtME4LddtCpldOL9JC6BTlFdqIvboenNWmflw==';
const pkg = fileURLToPath(new URL('../', import.meta.url));
const root = join(pkg, 'official-web');

export async function stageWeb() {
  const scratch = await mkdtemp(join(pkg, '.official-stage-'));
  try {
    const tarball = join(scratch, 'bundle.tgz');
    await curlDownload(`${registry}/-/kimi-code-${PACKAGED_WEB_VERSION}.tgz`, tarball);
    const actual = `sha512-${createHash('sha512').update(await readFile(tarball)).digest('base64')}`;
    if (actual !== integrity) throw new Error('official Web archive does not match the pinned npm SHA-512');
    execFileSync('tar', ['-xzf', 'bundle.tgz', 'package/web-dist', 'package/LICENSE'], { cwd: scratch });
    const web = join(scratch, 'package', 'web-dist');
    await cp(join(scratch, 'package', 'LICENSE'), join(web, 'LICENSE'));
    if (!(await isBundleComplete(web))) throw new Error('official Web archive is incomplete');
    await patchBundleDir(web);
    await mkdir(root, { recursive: true });
    const dest = join(root, PACKAGED_WEB_VERSION);
    await rm(dest, { recursive: true, force: true });
    await rename(web, dest);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}
