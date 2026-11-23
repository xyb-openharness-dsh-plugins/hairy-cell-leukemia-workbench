#!/usr/bin/env node
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { Workbench } from '../dsh/workbench.js';
import { createHandler } from '../dsh/server.js';
import { PUBLIC_DIR, API_BASE_HOSTED } from '../dsh/index.js';
import { version, displayVersion, build as buildDate } from '../lib/version.js';

const configRoot = process.env.HCL_CONFIG_ROOT || join(homedir(), '.dsh', 'hairy-cell-leukemia-workbench');
const port = Number(process.env.PORT || 8129);
const wb = new Workbench({ root: configRoot });
wb.open();

const services = {
  version,
  displayVersion,
  buildDate,
  capabilities: ['bootstrap', 'health', 'data-root', 'subjects', 'records', 'trials', 'mineru'],
  bootstrap: (exit) => wb.bootstrap(exit),
  trialMatch: (keyword, opts) => wb.trialMatch(keyword, opts),
  dataRoot: () => wb.dataRoot,
  setDataRoot: (dir) => wb.setDataRoot(dir),
  mineruStatus: () => wb.mineruStatus(),
  saveMineruToken: (input) => wb.saveMineruToken(input),
  mineruImport: (input) => wb.mineruImport(input),
  mineruExtractLocal: (input) => wb.mineruExtractLocal(input),
  mineruCloudExtract: (input) => wb.mineruCloudExtract(input),
  mineruVerify: (input) => wb.mineruVerify(input),
  listSubjects: () => wb.listSubjects(),
  createSubject: (input) => wb.createSubject(input),
  deleteSubject: (key) => wb.deleteSubject(key),
  addRecord: (input) => wb.addRecord(input),
};

const handler = createHandler({ apiBase: API_BASE_HOSTED, publicDir: PUBLIC_DIR, services });
const server = createServer(handler);

server.listen(port, '127.0.0.1', () => {
  console.log(`HCL dev server running at http://127.0.0.1:${port}${API_BASE_HOSTED}/ui/`);
});
