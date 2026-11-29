import { randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, open, rename, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseTOML } from 'toml-eslint-parser';
import { createWindowsPoolStage } from './poolFileWindows.mjs';

const configName = 'config.toml';
const statOptions = { bigint: true };
const readFlags = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0);
const snapshotFields = ['dev', 'ino', 'mode', 'uid', 'gid', 'size', 'mtimeNs', 'ctimeNs'];

const keyParts = (node) => node.key.keys.map((key) => key.name ?? key.value);
const stringValue = (node) => node?.value.kind === 'string' ? node.value.value : undefined;

function parseSource(bytes) {
  try {
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    const prefix = text.startsWith('\uFEFF') ? '\uFEFF' : '';
    const source = text.slice(prefix.length);
    const ast = parseTOML(source);
    return { source, prefix, nodes: ast.body[0].body };
  } catch {
    throw new Error('configLayout');
  }
}

function poolTables(nodes) {
  let section;
  let pool;
  for (const node of nodes) {
    const [first, second, ...tail] = keyParts(node);
    if (first === 'secondaryModel') throw new Error('configLayout');
    if (first !== 'secondary_model') continue;
    if (!['models', 'default_model', 'defaultModel', undefined].includes(second)) continue;
    if (node.type !== 'TOMLTable' || node.kind !== 'standard') throw new Error('configLayout');
    if (second === undefined) section = node;
    else if (second === 'models' && !tail.length) pool = node;
    else throw new Error('configLayout');
  }
  return { section, pool };
}

function defaultEntry(section) {
  let entry;
  for (const node of section.body) {
    const [first, ...tail] = keyParts(node);
    if (first === 'models' || first === 'defaultModel') throw new Error('configLayout');
    if (first !== 'default_model') continue;
    if (tail.length || stringValue(node) === undefined) throw new Error('configLayout');
    entry = node;
  }
  return entry;
}

function poolEntries(pool) {
  const entries = new Map();
  for (const node of pool.body) {
    const [name, ...tail] = keyParts(node);
    if (tail.length || stringValue(node) === undefined || entries.has(name)) throw new Error('configLayout');
    entries.set(name, node);
  }
  return entries;
}

function omitEntry(source, [start, end]) {
  const lineStart = source.lastIndexOf('\n', start) + 1;
  const newline = source.indexOf('\n', end);
  const lineEnd = newline === -1 ? source.length : newline + 1;
  if (/^[\t ]*$/.test(source.slice(lineStart, start)) && /^[\t ]*\r?\n?$/.test(source.slice(end, lineEnd))) {
    return source.slice(0, lineStart) + source.slice(lineEnd);
  }
  return source.slice(0, start) + source.slice(end);
}

function updatedSource(bytes, alias, expectedDescription, expectedDefault) {
  const { source, prefix, nodes } = parseSource(bytes);
  const { section, pool } = poolTables(nodes);
  const declaredDefault = section && defaultEntry(section);
  if (!pool) throw new Error('configChanged');
  if (!declaredDefault) throw new Error('configLayout');
  const entries = poolEntries(pool);
  const entry = entries.get(alias);
  if (stringValue(declaredDefault) !== expectedDefault || !entries.has(expectedDefault) ||
      stringValue(entry) !== expectedDescription) throw new Error('configChanged');
  return prefix + omitEntry(source, entry.range);
}

function assertSameFile(expected, current) {
  if (!current.isFile() || snapshotFields.some((field) => expected[field] !== current[field])) {
    throw new Error('configChanged');
  }
}

async function readSnapshot(path, invalidType) {
  const stat = await lstat(path, statOptions);
  if (!stat.isFile()) throw new Error(invalidType);
  const handle = await open(path, readFlags);
  let bytes;
  try {
    assertSameFile(stat, await handle.stat(statOptions));
    bytes = await handle.readFile();
    assertSameFile(stat, await handle.stat(statOptions));
  } finally {
    await handle.close();
  }
  assertSameFile(stat, await lstat(path, statOptions));
  return { stat, bytes };
}

async function stageConfig(handle, content, stat) {
  try {
    await handle.writeFile(content);
    const current = await handle.stat(statOptions);
    if (current.uid !== stat.uid || current.gid !== stat.gid) await handle.chown(Number(stat.uid), Number(stat.gid));
    await handle.chmod(Number(stat.mode & 0o7777n));
    await handle.sync();
    if (process.platform === 'win32') return await handle.stat(statOptions);
  } finally {
    await handle.close();
  }
}

async function openWindowsStage(path, temporary, previous) {
  const { sourceDevice, sourceInode, stageDevice, stageInode } = await createWindowsPoolStage(path, temporary);
  if (sourceDevice !== previous.stat.dev || sourceInode !== previous.stat.ino) throw new Error('configChanged');
  const stat = await lstat(temporary, statOptions);
  if (stat.dev !== stageDevice || stat.ino !== stageInode || stat.size !== 0n) throw new Error('configChanged');
  const handle = await open(temporary, constants.O_WRONLY);
  try {
    assertSameFile(stat, await handle.stat(statOptions));
    return handle;
  } catch (error) {
    await handle.close();
    throw error;
  }
}

async function replaceConfig(path, home, previous, content) {
  const temporary = join(home.path, `.okw-pool-${randomUUID()}.tmp`);
  const windows = process.platform === 'win32';
  const posixHandle = windows ? null : await open(temporary, 'wx', 0o600);
  try {
    const handle = posixHandle ?? await openWindowsStage(path, temporary, previous);
    const staged = await stageConfig(handle, content, previous.stat);
    const directory = await lstat(home.path, statOptions);
    if (!directory.isDirectory() || directory.dev !== home.dev || directory.ino !== home.ino) throw new Error('configChanged');
    const current = await readSnapshot(path, 'configChanged');
    assertSameFile(previous.stat, current.stat);
    if (!previous.bytes.equals(current.bytes)) throw new Error('configChanged');
    if (windows) assertSameFile(staged, await lstat(temporary, statOptions));
    await rename(temporary, path);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
}

export async function removePoolFileEntry(home, alias, expectedDescription, expectedDefault) {
  try {
    if (![home, alias, expectedDefault].every((value) => typeof value === 'string' && value.length) ||
        typeof expectedDescription !== 'string' || alias === expectedDefault) throw new Error('configChanged');
    const directory = resolve(home);
    const stat = await lstat(directory, statOptions);
    if (!stat.isDirectory()) throw new Error('configLayout');
    const path = join(directory, configName);
    const previous = await readSnapshot(path, 'configLayout');
    const content = updatedSource(previous.bytes, alias, expectedDescription, expectedDefault);
    await replaceConfig(path, { path: directory, dev: stat.dev, ino: stat.ino }, previous, content);
  } catch (error) {
    throw new Error(error.message === 'configLayout' ? 'configLayout' : 'configChanged');
  }
}
