import { execFile } from 'node:child_process';
import { constants } from 'node:fs';
import { chmod, lstat, mkdir, mkdtemp, open, readFile, readdir, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { afterEach, expect, it, vi } from 'vitest';
import { removePoolFileEntry } from '../src/poolFile.mjs';

vi.mock('node:fs/promises', { spy: true });

const homes = [];
const section = '[secondary_model]\ndefault_model = "fixture/fast"\ndefault_effort = "high"\n';
const table = '[secondary_model.models]\n"fixture/fast" = ""\n';
const target = '"fixture/model.v2" = "first line\\nsecond line with \\"quotes\\""\n';
const description = 'first line\nsecond line with "quotes"';
const headers = section + '\n' + table;

async function fixture(content) {
  const home = await mkdtemp(join(tmpdir(), 'okw-pool-file-'));
  homes.push(home);
  const path = join(home, 'config.toml');
  if (content !== undefined) await writeFile(path, content, { mode: 0o600 });
  return { home, path };
}

const remove = (home, alias = 'fixture/model.v2', note = description, defaultModel = 'fixture/fast') =>
  removePoolFileEntry(home, alias, note, defaultModel);

async function rejectsUnchanged(content, error, alias, note, defaultModel) {
  const { home, path } = await fixture(content);
  await expect(remove(home, alias, note, defaultModel)).rejects.toStrictEqual(new Error(error));
  expect(await readFile(path)).toEqual(Buffer.from(content));
  expect(await readdir(home)).toEqual(['config.toml']);
}

const { lstat: originalLstat, open: originalOpen } = await vi.importActual('node:fs/promises');

function onTemporaryOpen(action) {
  vi.mocked(open).mockImplementation(async (...args) => {
    const handle = await originalOpen(...args);
    if (['wx', constants.O_WRONLY].includes(args[1])) await action(handle, args[0]);
    return handle;
  });
}

afterEach(async () => {
  vi.mocked(lstat).mockReset();
  vi.mocked(open).mockReset();
  vi.mocked(rename).mockReset();
  await Promise.all(homes.splice(0).map((home) => rm(home, { recursive: true, force: true })));
});

it('removes only the official serializer assignment and preserves file permissions', async () => {
  const before = 'default_model = "fixture/main"\n\n' + headers;
  const after = '\n[models."fixture/model.v2"]\nprovider = "fixture"\n\n' +
    '[providers.fixture]\napi_key = "fixture-only"\n';
  const { home, path } = await fixture(before + target + after);
  await chmod(path, 0o640);
  const original = await lstat(path);

  await expect(remove(home)).resolves.toBeUndefined();

  const current = await lstat(path);
  expect(await readFile(path)).toEqual(Buffer.from(before + after));
  expect(current.mode).toBe(original.mode);
  expect(current.uid).toBe(original.uid);
  expect(current.gid).toBe(original.gid);
  expect(await readdir(home)).toEqual(['config.toml']);
});

it('preserves BOM, CRLF, neighboring comments, indentation and the target trailing comment', async () => {
  const before = '\uFEFF# fixture é\r\n["secondary_model"]\r\n\'default_model\' = \'fixture/fast\'\r\n\r\n' +
    '[ "secondary_model" . \'models\' ] # pool header\r\n"fixture/fast" = ""\r\n# keep this above\r\n\t';
  const row = '"fixture/👟.v2\\\"q"\t = """\r\n# literal inside value\r\n[not.a.table]\r\nlast"""';
  const after = '  # keep this too\r\n\'fixture/👟.v2\' = \'lookalike\'\r\n\r\n[extras]\r\nflag=true';
  const { home, path } = await fixture(before + row + after);

  await remove(home, 'fixture/👟.v2"q', '# literal inside value\n[not.a.table]\nlast');

  expect(await readFile(path)).toEqual(Buffer.from(before + after));
});

it('removes a final bare alias with an empty description and no ending newline', async () => {
  const { home, path } = await fixture(headers + '  extra\t=  \'\'   ');
  await remove(home, 'extra', '');
  expect(await readFile(path, 'utf8')).toBe(headers);
});

it('matches literal quoted keys and multiline literal values without splitting on dots', async () => {
  const row = '\'some/"alias".v2\' = \'\'\'literal #\nline\\next\'\'\'\n';
  const { home, path } = await fixture(headers + row);
  await remove(home, 'some/"alias".v2', 'literal #\nline\\next');
  expect(await readFile(path, 'utf8')).toBe(headers);
});

it('matches the assignment in a pool table declared before its parent, not a similar root key', async () => {
  const before = '["secondary_model.models"]\n' + target + '\n' + table;
  const { home, path } = await fixture(before + target + '\n' + section);
  await remove(home);
  expect(await readFile(path, 'utf8')).toBe(before + '\n' + section);
});

it.each([
  ['default candidate', headers + target, 'fixture/fast', ''],
  ['different description', headers + target, undefined, 'stale'],
  ['different default', headers + target, undefined, undefined, 'fixture/old'],
  ['missing target', headers, undefined, undefined],
  ['missing pool', section, undefined, undefined],
  ['missing default entry', section + '\n[secondary_model.models]\n' + target, undefined, undefined],
  ['invalid description argument', headers + target, undefined, true],
])('rejects changed config: %s', async (_label, content, alias, note, expected) => {
  await rejectsUnchanged(content, 'configChanged', alias, note, expected);
});

it.each([
  ['malformed TOML', headers + 'private = "not closed'],
  ['duplicate key', headers + target + target],
  ['inline section', 'secondary_model = { default_model = "fixture/fast", models = { extra = "" } }\n'],
  ['inline models', section + 'models = { "fixture/fast" = "", extra = "" }\n'],
  ['root dotted models', 'secondary_model.default_model = "fixture/fast"\nsecondary_model.models.extra = ""\n'],
  ['section dotted models', section + 'models.extra = ""\n'],
  ['pool dotted alias', headers + 'extra.part = ""\n' + target],
  ['pool nested table', headers + target + '\n[secondary_model.models.extra]\nvalue = ""\n'],
  ['pool array of tables', section + '\n[[secondary_model.models]]\nextra = ""\n'],
  ['secondary-model array of tables', '[[secondary_model]]\n' + section.split('\n').slice(1).join('\n') + '\n' + table],
  ['non-string candidate', headers + 'extra = { note = "" }\n' + target],
  ['legacy default only', '[secondary_model]\nmodel = "fixture/fast"\n\n' + table + target],
  ['non-string default', '[secondary_model]\ndefault_model = true\n\n' + table + target],
  ['camel-case default collision', section + 'defaultModel = "fixture/model.v2"\n\n' + table + target],
  ['camel-case section collision', headers + target + '\n[secondaryModel]\ndefaultModel = "fixture/model.v2"\n'],
  ['invalid UTF-8', Buffer.concat([Buffer.from(headers + target + '# '), Buffer.from([0xff])])],
])('rejects unsupported or ambiguous layout: %s', async (_label, content) => {
  await rejectsUnchanged(content, 'configLayout');
});

it('rejects a missing config without creating one or exposing paths', async () => {
  const { home } = await fixture();
  await expect(remove(home)).rejects.toStrictEqual(new Error('configChanged'));
  expect(await readdir(home)).toEqual([]);
});

it('rejects a directory or junction at the fixed config path', async () => {
  const { home, path } = await fixture();
  await mkdir(path);
  await expect(remove(home)).rejects.toStrictEqual(new Error('configLayout'));
  await rm(path, { recursive: true });
  const outside = join(home, 'outside');
  await mkdir(outside);
  await symlink(outside, path, 'junction');
  await expect(remove(home)).rejects.toStrictEqual(new Error('configLayout'));
  expect((await lstat(path)).isSymbolicLink()).toBe(true);
});

it('does not follow a symbolic link to a regular configuration file', async ({ skip }) => {
  const { home, path } = await fixture();
  const outside = join(home, 'outside.toml');
  await writeFile(outside, headers + target);
  try {
    await symlink(outside, path, 'file');
  } catch (error) {
    if (error.code === 'EPERM') skip();
    throw error;
  }
  await expect(remove(home)).rejects.toStrictEqual(new Error('configLayout'));
  expect(await readFile(outside, 'utf8')).toBe(headers + target);
});

it('rejects a symlinked home directory', async () => {
  const { home, path } = await fixture(headers + target);
  const linkedHome = join(home, 'linked');
  await symlink(home, linkedHome, 'junction');
  await expect(remove(linkedHome)).rejects.toStrictEqual(new Error('configLayout'));
  expect(await readFile(path, 'utf8')).toBe(headers + target);
});

it('uses a private same-directory temp and aborts when another writer changes the original', async () => {
  const { home, path } = await fixture(headers + target);
  const otherContent = headers + target + '# externally updated\n';
  onTemporaryOpen(async (handle, temporary) => {
    expect(temporary).toBe(join(home, (await readdir(home)).find((name) => name.endsWith('.tmp'))));
    if (process.platform !== 'win32') expect((await handle.stat()).mode & 0o777).toBe(0o600);
    await writeFile(path, otherContent);
  });

  await expect(remove(home)).rejects.toStrictEqual(new Error('configChanged'));
  expect(await readFile(path, 'utf8')).toBe(otherContent);
  expect(await readdir(home)).toEqual(['config.toml']);
});

it('does not replace a config path substituted after staging', async () => {
  const { home, path } = await fixture(headers + target);
  const other = join(home, 'outside');
  await mkdir(other);
  await writeFile(join(other, 'config.toml'), headers + target);
  onTemporaryOpen(async () => {
    await rm(path);
    await symlink(other, path, 'junction');
  });

  await expect(remove(home)).rejects.toStrictEqual(new Error('configChanged'));
  expect((await lstat(path)).isSymbolicLink()).toBe(true);
  expect(await readdir(home)).toEqual(['config.toml', 'outside']);
});

it('does not overwrite a replacement inode even when its bytes match the original', async () => {
  const { home, path } = await fixture(headers + target);
  const replacement = join(home, 'replacement.toml');
  await writeFile(replacement, headers + target);
  onTemporaryOpen(async () => rename(replacement, path));

  await expect(remove(home)).rejects.toStrictEqual(new Error('configChanged'));
  expect(await readFile(path, 'utf8')).toBe(headers + target);
  expect(await readdir(home)).toEqual(['config.toml']);
});

it('cleans up the temp file and redacts filesystem errors when the atomic replacement fails', async () => {
  const { home, path } = await fixture(headers + target);
  vi.mocked(rename).mockRejectedValueOnce(new Error('fixture private Windows path'));

  await expect(remove(home)).rejects.toStrictEqual(new Error('configChanged'));
  expect(await readFile(path, 'utf8')).toBe(headers + target);
  expect(await readdir(home)).toEqual(['config.toml']);
});

const run = promisify(execFile);
const runSystem = (tool, args, cwd) => run(join(process.env.SystemRoot, 'System32', `${tool}.exe`), args,
  { cwd, windowsHide: true });
const icacls = (path, ...args) => runSystem('icacls', [basename(path), ...args], dirname(path));

async function readDacl(path) {
  const name = 'fixture-acl.txt';
  const saved = join(dirname(path), name);
  await icacls(path, '/save', name);
  try {
    const [, dacl] = (await readFile(saved, 'utf16le')).split(/\r?\n/);
    return dacl.replace(/^D:([^()]*)/, (_prefix, flags) => `D:${flags.replace('AI', '')}`);
  } finally {
    await rm(saved);
  }
}

async function currentSid(home) {
  const { stdout } = await runSystem('whoami', ['/user', '/fo', 'csv', '/nh'], home);
  return `*${stdout.match(/"(S-1-[\d-]+)"/)[1]}`;
}

it.skipIf(process.platform !== 'win32').each(['protected', 'mixed'])(
  'copies the real Windows %s DACL before any config bytes are written', async (layout) => {
    const { home, path } = await fixture(headers + target);
    const sid = await currentSid(home);
    await icacls(home, '/grant:r', '*S-1-5-32-546:(OI)(CI)(R)');
    if (layout === 'protected') {
      await icacls(path, '/grant:r', `${sid}:F`);
      await icacls(path, '/inheritance:r');
    } else {
      await icacls(path, '/deny', '*S-1-5-32-546:R');
    }
    const inherited = join(home, 'ordinary.txt');
    await writeFile(inherited, 'fixture');
    const original = await readDacl(path);
    expect(await readDacl(inherited)).not.toBe(original);
    let atWrite;
    onTemporaryOpen(async (handle, temporary) => {
      atWrite = { size: (await handle.stat()).size, dacl: await readDacl(temporary) };
    });

    await expect(remove(home)).resolves.toBeUndefined();
    expect(atWrite).toEqual({ size: 0, dacl: original });
    expect(await readDacl(path)).toBe(original);
    expect(await readFile(path, 'utf8')).toBe(headers);
    expect((await readdir(home)).sort()).toEqual(['config.toml', 'ordinary.txt']);
  },
);

const windowsTest = it.skipIf(process.platform !== 'win32');

windowsTest('does not write Windows config bytes when the ACL helper is unavailable', async () => {
  const { home, path } = await fixture(headers + target);
  const original = await readDacl(path);
  vi.stubEnv('SystemRoot', home);
  const staged = vi.fn();
  onTemporaryOpen(staged);
  try {
    await expect(remove(home)).rejects.toStrictEqual(new Error('configChanged'));
  } finally {
    vi.unstubAllEnvs();
  }
  expect(staged).not.toHaveBeenCalled();
  expect(await readFile(path, 'utf8')).toBe(headers + target);
  expect(await readDacl(path)).toBe(original);
  expect(await readdir(home)).toEqual(['config.toml']);
});

windowsTest('leaves original config intact if the verified empty Windows stage is replaced', async () => {
  const { home, path } = await fixture(headers + target);
  const original = await readDacl(path);
  const replacement = join(home, 'ordinary.txt');
  await writeFile(replacement, 'unprotected fixture');
  const observer = vi.fn();
  vi.mocked(open).mockImplementation(async (file, flags, ...args) => {
    if (flags === constants.O_WRONLY) {
      observer();
      await rename(replacement, file);
    }
    return originalOpen(file, flags, ...args);
  });

  await expect(remove(home)).rejects.toStrictEqual(new Error('configChanged'));
  expect(observer).toHaveBeenCalledOnce();
  expect(await readFile(path, 'utf8')).toBe(headers + target);
  expect(await readDacl(path)).toBe(original);
  expect(await readdir(home)).toEqual(['config.toml']);
});

windowsTest('does not write config when the original Windows DACL denies writing data', async () => {
  const { home, path } = await fixture(headers + target);
  const sid = await currentSid(home);
  await icacls(path, '/deny', `${sid}:(WD)`);
  try {
    const original = await readDacl(path);
    await expect(remove(home)).rejects.toStrictEqual(new Error('configChanged'));
    expect(await readFile(path, 'utf8')).toBe(headers + target);
    expect(await readDacl(path)).toBe(original);
    expect(await readdir(home)).toEqual(['config.toml']);
  } finally {
    await icacls(path, '/remove:d', sid);
  }
});

windowsTest('does not rename a different file substituted for the completed Windows stage', async () => {
  const { home, path } = await fixture(headers + target);
  const original = await readDacl(path);
  const replacement = join(home, 'ordinary.txt');
  await writeFile(replacement, 'not config');
  let replaced = false;
  vi.mocked(lstat).mockImplementation(async (file, ...args) => {
    const stat = await originalLstat(file, ...args);
    if (file.endsWith('.tmp') && Number(stat.size) > 0) {
      replaced = true;
      await rename(replacement, file);
      return originalLstat(file, ...args);
    }
    return stat;
  });

  await expect(remove(home)).rejects.toStrictEqual(new Error('configChanged'));
  expect(replaced).toBe(true);
  expect(await readFile(path, 'utf8')).toBe(headers + target);
  expect(await readDacl(path)).toBe(original);
  expect(await readdir(home)).toEqual(['config.toml']);
});
