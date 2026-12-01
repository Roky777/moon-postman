import {copyFile, lstat, mkdir, readdir, rm} from 'node:fs/promises';
import {dirname, resolve, sep} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const audioExtensions = /\.(?:mp3|ogg|opus|wav|m4a|flac)$/i;

export async function auditUpload(root, slug) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error('Invalid game slug.');
  const prefix = `games/${slug}/`;
  const files = [];
  const names = new Map();

  async function visit(path) {
    const key = prefix + path;
    if (Buffer.byteLength(key) > 1024 || !/^[A-Za-z0-9_-][A-Za-z0-9._-]*(?:\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/.test(path)) {
      throw new Error(`Unsafe upload path ${JSON.stringify(path)}. Use ASCII letters, numbers, dots, hyphens, and underscores.`);
    }
    const foldedKey = key.toLowerCase();
    if (names.has(foldedKey)) throw new Error(`Paths differ only by case: ${names.get(foldedKey)} and ${key}`);
    names.set(foldedKey, key);

    const entry = await lstat(resolve(root, path));
    if (entry.isDirectory()) {
      for (const name of (await readdir(resolve(root, path))).sort()) {
        if (path === `games/${slug}` && name === 'tests') continue;
        await visit(`${path}/${name}`);
      }
    } else if (entry.isFile() && entry.size > 0) {
      files.push({path, key, bytes: entry.size});
    } else {
      throw new Error(`Upload requires a nonempty regular file: ${key}`);
    }
  }

  for (const path of ['index.html', 'assets', 'games', 'shared']) await visit(path);
  for (const path of ['index.html', `games/${slug}/index.html`]) {
    if (!files.some(file => file.path === path)) throw new Error(`Missing game entry file: ${path}`);
  }
  return files;
}

async function run() {
  const [slug, output, ...extra] = process.argv.slice(2);
  if (!slug || extra.length) throw new Error('Usage: package-game-upload <slug> [--check | output-directory]');
  const root = fileURLToPath(new URL('../', import.meta.url));
  const files = await auditUpload(root, slug);
  const largest = files.reduce((first, second) => first.bytes >= second.bytes ? first : second);
  const audio = files.filter(file => audioExtensions.test(file.path));
  const totalBytes = entries => entries.reduce((total, file) => total + file.bytes, 0);
  console.log(`${slug}: ${files.length} files, ${totalBytes(files)} bytes; ${audio.length} audio files, ${totalBytes(audio)} bytes. Largest: ${largest.path} (${largest.bytes} bytes).`);
  if (output === '--check') return;

  const destination = resolve(output ?? resolve(root, 'dist/upload'));
  const target = resolve(destination, 'games', slug);
  for (const source of ['assets', 'games', 'shared'].map(path => resolve(root, path))) {
    if (target === source || target.startsWith(source + sep) || source.startsWith(target + sep)) {
      throw new Error('Choose an output location outside the game source folders.');
    }
  }
  await mkdir(dirname(target), {recursive: true});
  await mkdir(target);
  try {
    for (const file of files) {
      const to = resolve(destination, file.key);
      await mkdir(dirname(to), {recursive: true});
      await copyFile(resolve(root, file.path), to);
    }
  } catch (error) {
    await rm(target, {recursive: true, force: true});
    throw error;
  }
  console.log(`Packaged ${target}`);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) await run();
