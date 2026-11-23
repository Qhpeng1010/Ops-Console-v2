import { cp, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const skillRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

async function shellFiles(root = skillRoot) {
  const domain = JSON.parse(await readFile(resolve(root, 'modules/operations/domain.json'), 'utf8'));
  const shell = domain.adapter?.execution?.shell ?? {};
  return [...(shell.sources ?? []), ...(shell.assets ?? [])];
}

export async function syncPlatformCopy(project, { root = skillRoot } = {}) {
  const files = await shellFiles(root);
  const sourceRoot = resolve(root, 'modules/operations/shell');
  const targetRoot = resolve(project, 'src/platform');
  const copied = [];
  for (const file of files) {
    await cp(resolve(sourceRoot, file), resolve(targetRoot, file), { force: true });
    copied.push(file);
  }
  const targetConfigPath = resolve(targetRoot, 'platform.config.json');
  await cp(resolve(root, 'modules/operations/platform.config.json'), targetConfigPath, { force: true });
  // React Changes may opt into the shared reload-reset contract per page. Keep
  // that decision when the canonical platform config is copied into the Change.
  try {
    const pageSpec = JSON.parse(await readFile(resolve(project, 'page-spec.json'), 'utf8'));
    if (pageSpec.shell?.resetOnReload !== undefined) {
      const config = JSON.parse(await readFile(targetConfigPath, 'utf8'));
      config.shell = { ...config.shell, resetOnReload: Boolean(pageSpec.shell.resetOnReload) };
      await writeFile(targetConfigPath, `${JSON.stringify(config, null, 2)}\n`);
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  copied.push('platform.config.json');
  return copied;
}

async function main() {
  const args = process.argv.slice(2);
  const index = args.indexOf('--project');
  if (index < 0 || !args[index + 1]) throw new Error('Usage: node scripts/sync-platform-copy.mjs --project <change-directory>');
  const copied = await syncPlatformCopy(resolve(args[index + 1]));
  console.log(`Synchronized canonical platform sources (${copied.length} files).`);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
