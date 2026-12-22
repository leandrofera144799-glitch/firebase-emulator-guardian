import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const here = (file) => fileURLToPath(new URL(file, import.meta.url));
const temp = realpathSync(tmpdir());
const commands = [
  ['G3-R1 producer lease operation drills', ['--test', here('lease-recovery.mjs')]],
  ['Recovered G2-E-R1 CLI smoke', [here('recovered/cli-smoke.mjs'), root, temp]],
  ['Recovered G2-E-R1 durability fault probe', [here('recovered/durability-fault-probe.mjs'), root, temp]],
  ['Recovered G2-E-R1 ESM probe', [here('recovered/esm-probe.mjs'), temp]],
  ['Recovered G2-E-R1 filesystem probe', [here('recovered/filesystem-probe.mjs'), temp]],
];
for (const [name, args] of commands) {
  console.log(name);
  const result = spawnSync(process.execPath, args, { encoding: 'utf8', stdio: 'inherit', timeout: 90_000 });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exitCode = 1;
}
