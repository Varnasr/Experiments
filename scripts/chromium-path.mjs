/* Where the Chromium that the browser-backed checks launch actually is.
 *
 *   import { chromiumPath } from '../scripts/chromium-path.mjs';
 *   const browser = await chromium.launch({ executablePath: chromiumPath() });
 *
 * This was written three times, in scripts/axe.mjs, littlek/tests/sequence.mjs
 * and alab/tests/board.mjs, and all three looked only for chrome-linux/chrome,
 * the layout Playwright used to unpack into. The agent sandbox uses
 * chrome-linux64/, so all three found nothing and returned undefined, and the
 * launch fell back to the revision playwright-core asks for. That worked only
 * while the installed revision happened to match: raising playwright-core from
 * 1.63.0 to 1.66.1 moved the asked-for revision from 1243 to 1260 and every
 * local run died on "Executable doesn't exist", which is the one case this
 * search exists to cover. CI was never affected, because it installs the
 * browser the lockfile names, so nothing here could see it.
 *
 * Returning undefined is a valid answer: it means no browser was found at a
 * known address and the caller should let Playwright use its own.
 */
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

export function chromiumPath() {
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH || '/opt/pw-browsers';
  if (!existsSync(base)) { return undefined; }

  // A stable path beside the versioned directories, where the sandbox keeps
  // one. It is the only address that does not move when a browser is replaced.
  const stable = path.join(base, 'chromium');
  try { if (statSync(stable).isFile()) { return stable; } } catch (e) {}

  for (const name of readdirSync(base)) {
    if (!name.startsWith('chromium')) { continue; }
    for (const dir of ['chrome-linux64', 'chrome-linux']) {
      for (const bin of ['chrome', 'headless_shell']) {
        const candidate = path.join(base, name, dir, bin);
        if (existsSync(candidate)) { return candidate; }
      }
    }
  }
  return undefined;
}
