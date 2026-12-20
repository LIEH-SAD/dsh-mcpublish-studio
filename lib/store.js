import fs from 'node:fs/promises';
import path from 'node:path';
import { ARTIFACTS_DIR, DATA_DIR, STORE_FILE } from './config.js';
import { nowIso } from './util.js';

const EMPTY_STORE = {
  version: 1,
  createdAt: null,
  projects: [],
  artifacts: [],
  runs: [],
};

export class Store {
  constructor() {
    this.data = structuredClone(EMPTY_STORE);
    this.queue = Promise.resolve();
    this.ready = false;
  }

  async init() {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.mkdir(ARTIFACTS_DIR, { recursive: true });
    try {
      const raw = await fs.readFile(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      this.data = {
        ...structuredClone(EMPTY_STORE),
        ...parsed,
        projects: Array.isArray(parsed.projects) ? parsed.projects : [],
        artifacts: Array.isArray(parsed.artifacts) ? parsed.artifacts : [],
        runs: Array.isArray(parsed.runs) ? parsed.runs : [],
      };
    } catch (error) {
      if (error.code !== 'ENOENT') {
        const backup = `${STORE_FILE}.corrupt-${Date.now()}`;
        await fs.copyFile(STORE_FILE, backup).catch(() => {});
        console.warn(`Could not read store.json (${error.message}); starting fresh. Backup: ${backup}`);
      }
      this.data = structuredClone(EMPTY_STORE);
      this.data.createdAt = nowIso();
    }
    if (!this.data.createdAt) this.data.createdAt = nowIso();
    this.ready = true;
    await this.save();
  }

  async save() {
    this.queue = this.queue
      .catch(() => {})
      .then(async () => {
        await fs.mkdir(DATA_DIR, { recursive: true });
        const temporary = `${STORE_FILE}.${process.pid}.tmp`;
        await fs.writeFile(temporary, `${JSON.stringify(this.data, null, 2)}\n`, { mode: 0o600 });
        try {
          await fs.rename(temporary, STORE_FILE);
        } catch {
          await fs.rm(STORE_FILE, { force: true });
          await fs.rename(temporary, STORE_FILE);
        }
      });
    return this.queue;
  }

  async addArtifact(artifact) {
    this.data.artifacts.unshift(artifact);
    await this.save();
    return artifact;
  }

  getArtifact(id) {
    return this.data.artifacts.find((artifact) => artifact.id === id) || null;
  }

  async removeArtifact(id) {
    const existing = this.getArtifact(id);
    if (!existing) return false;
    this.data.artifacts = this.data.artifacts.filter((artifact) => artifact.id !== id);
    this.data.projects = this.data.projects.map((project) => ({
      ...project,
      defaultArtifactIds: (project.defaultArtifactIds || []).filter((artifactId) => artifactId !== id),
    }));
    await this.save();
    await fs.rm(path.join(ARTIFACTS_DIR, id), { recursive: true, force: true }).catch(() => {});
    return true;
  }

  async upsertProject(project) {
    const index = this.data.projects.findIndex((item) => item.id === project.id);
    if (index >= 0) this.data.projects[index] = { ...this.data.projects[index], ...project };
    else this.data.projects.unshift(project);
    await this.save();
    return project;
  }

  async removeProject(id) {
    const before = this.data.projects.length;
    this.data.projects = this.data.projects.filter((project) => project.id !== id);
    if (this.data.projects.length === before) return false;
    await this.save();
    return true;
  }

  async addRun(run) {
    this.data.runs.unshift(run);
    if (this.data.runs.length > 100) this.data.runs.length = 100;
    await this.save();
    return run;
  }

  getRun(id) {
    return this.data.runs.find((run) => run.id === id) || null;
  }

  async updateRun(id, patch) {
    const index = this.data.runs.findIndex((run) => run.id === id);
    if (index < 0) return null;
    this.data.runs[index] = { ...this.data.runs[index], ...patch };
    await this.save();
    return this.data.runs[index];
  }

  async removeRun(id) {
    const before = this.data.runs.length;
    this.data.runs = this.data.runs.filter((run) => run.id !== id);
    if (this.data.runs.length === before) return false;
    await this.save();
    return true;
  }

  publicArtifact(artifact) {
    const { storedPath, ...rest } = artifact;
    return rest;
  }

  publicState() {
    return {
      projects: this.data.projects,
      artifacts: this.data.artifacts.map((artifact) => this.publicArtifact(artifact)),
      runs: this.data.runs,
      createdAt: this.data.createdAt,
    };
  }
}

export const store = new Store();
