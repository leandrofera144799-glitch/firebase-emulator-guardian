import { mkdir, mkdtemp, realpath, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const workspace = await mkdtemp(join(await realpath(process.argv[2] ?? tmpdir()), 'guardian-demo-'));
for (const name of ['store', 'recovery', 'exports/completed/firestore_export']) {
  await mkdir(join(workspace, name), { recursive: true, mode: 0o700 });
}
const json = (path, value) => writeFile(join(workspace, path), JSON.stringify(value) + '\n', { flag: 'wx' });
await json('guardian.json', {
  schemaVersion: 1, projectId: 'demo-guardian', firebaseConfig: 'firebase.json', backupRoot: 'store',
});
await json('firebase.json', {});
const source = 'exports/completed/';
await json(source + 'firebase-export-metadata.json', {
  version: '16.0.1',
  firestore: {
    version: '1.23.0', path: 'firestore_export',
    metadata_file: 'firestore_export/firestore_export.overall_export_metadata',
  },
});
await writeFile(join(workspace, source, 'firestore_export', 'firestore_export.overall_export_metadata'),
  'synthetic bytes for structural validation only\n', { flag: 'wx' });
console.log(workspace);
