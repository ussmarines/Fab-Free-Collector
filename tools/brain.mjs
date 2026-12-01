import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
const candidates = [process.env.BRAIN_CLI, join(import.meta.dirname, '../node_modules/@mindmux/brain-md/bin/brain.mjs'), join(homedir(), '.codex/skills/brain-page/bin/brain.mjs'), join(homedir(), '.agents/skills/brain-page/bin/brain.mjs')].filter(Boolean);
const cli = candidates.find(path => existsSync(path));
if (!cli) { console.error('Brain CLI unavailable. Install the brain-page skill or set BRAIN_CLI to its bin/brain.mjs.'); process.exitCode = 2; }
else {
  const result = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], { cwd: process.cwd(), stdio: 'inherit' });
  process.exitCode = result.status ?? 1;
}
