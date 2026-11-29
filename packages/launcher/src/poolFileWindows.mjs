import { execFile } from 'node:child_process';
import { access, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const source = fileURLToPath(new URL('./poolFileWindows.cs', import.meta.url));

async function compilerPath() {
  const root = process.env.SystemRoot;
  if (!root || !isAbsolute(root)) throw new Error('configChanged');
  for (const framework of ['Framework64', 'Framework']) {
    const compiler = join(root, 'Microsoft.NET', framework, 'v4.0.30319', 'csc.exe');
    try {
      await access(compiler);
      return compiler;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  throw new Error('configChanged');
}

export async function createWindowsPoolStage(path, temporary) {
  const compiler = await compilerPath();
  const directory = await mkdtemp(join(tmpdir(), 'okw-pool-native-'));
  const options = { cwd: directory, windowsHide: true, timeout: 5_000, maxBuffer: 4096 };
  try {
    const exe = join(directory, 'pool-stage.exe');
    await run(compiler, ['/nologo', '/noconfig', '/target:exe', `/out:${exe}`, source], options);
    const { stdout } = await run(exe, [path, temporary], options);
    if (!/^\d+:\d+:\d+:\d+\s*$/.test(stdout)) throw new Error('configChanged');
    const [sourceDevice, sourceInode, stageDevice, stageInode] = stdout.trim().split(':').map(BigInt);
    return { sourceDevice, sourceInode, stageDevice, stageInode };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
