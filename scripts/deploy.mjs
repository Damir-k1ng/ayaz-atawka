// Публикует сборку в ветку gh-pages (GitHub Pages «из ветки»).
// Запуск: npm run deploy. Сначала идут проверки: если они красные, деплоя не будет.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BRANCH = 'gh-pages';
const NPM = process.platform === 'win32' ? 'npm.cmd' : 'npm';

/**
 * @param {string} command
 * @param {string[]} args
 * @param {string} [cwd]
 * @returns {string}
 */
function run(command, args, cwd = ROOT) {
  return execFileSync(command, args, {
    cwd,
    stdio: ['ignore', 'pipe', 'inherit'],
    encoding: 'utf8',
  }).trim();
}

try {
  // Публикуем только то, что закоммичено: сборка должна соответствовать коммиту.
  if (run('git', ['status', '--porcelain']) !== '') {
    throw new Error('Есть незакоммиченные изменения: сначала коммит, потом деплой.');
  }
  run(NPM, ['run', 'check']);
  run(NPM, ['run', 'build']);

  const remote = run('git', ['remote', 'get-url', 'origin']);
  const revision = run('git', ['rev-parse', '--short', 'HEAD']);
  const outDir = mkdtempSync(join(tmpdir(), 'ayaz-pages-'));
  try {
    cpSync(join(ROOT, 'dist'), outDir, { recursive: true });
    // Без .nojekyll GitHub Pages пропускает сборку через Jekyll.
    writeFileSync(join(outDir, '.nojekyll'), '');
    run('git', ['init', '--quiet', '--initial-branch', BRANCH], outDir);
    run('git', ['add', '--all'], outDir);
    run('git', ['commit', '--quiet', '--message', `deploy: build of ${revision}`], outDir);
    // Ветка gh-pages хранит только последнюю сборку, поэтому перезаписывается.
    run('git', ['push', '--quiet', '--force', remote, BRANCH], outDir);
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
  console.log(`Опубликована сборка ${revision} в ветку ${BRANCH}.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
