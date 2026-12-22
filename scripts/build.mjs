// Bundles every userscript. `--check` fails instead of writing when a committed file is stale.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { build } from 'esbuild';
import { USERSCRIPTS, userscriptHeader } from './userscripts.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const checkOnly = process.argv.includes('--check');
const read = (file) => readFile(path.join(root, file), 'utf8');
const iconLicense = `/*\n${await read('LICENSE.lucide')}\n*/\n`;

for (const script of USERSCRIPTS) {
  const { version } = JSON.parse(await read(`${script.product}/package.json`));
  const bundle = await build({
    absWorkingDir: root,
    entryPoints: [script.entry],
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2020',
    legalComments: 'inline',
  });
  const license = script.kind === 'gestures' ? iconLicense : '';
  const text = `${userscriptHeader(script, version)}\n\n${license}${bundle.outputFiles[0].text}`.replace(/\r\n/g, '\n');
  new vm.Script(text, { filename: script.output });
  if (!checkOnly) await writeFile(path.join(root, script.output), text);
  else if ((await read(script.output)) !== text) throw new Error('Needs rebuild: ' + script.output);
  console.log(`${checkOnly ? 'Verified' : 'Built'} ${script.output}`);
}
