import { asString } from '../util.js';
import { request } from './http.js';

export const webhook = {
  id: 'webhook',
  label: 'Custom backend',
  tokenEnv: '',
  experimental: true,

  validate({ target, artifacts, dryRun }) {
    const errors = [];
    let url;
    try {
      url = new URL(asString(target.url).trim());
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('unsupported protocol');
    } catch {
      errors.push('Webhook URL must be a valid http(s) URL.');
    }
    if (!artifacts.length) errors.push('At least one artifact is required.');
    if (!dryRun && !asString(target.url).trim()) errors.push('Webhook URL is required.');
    return errors;
  },

  async publish(ctx) {
    const { release, target, artifacts, token, dryRun, log, publicBaseUrl } = ctx;
    const endpoint = asString(target.url).trim();
    const payload = {
      event: 'mcpublish.release',
      createdAt: new Date().toISOString(),
      dryRun,
      release: {
        name: release.name,
        version: release.version,
        versionType: release.versionType,
        changelog: release.changelog,
        gameVersions: release.gameVersions,
        loaders: release.loaders,
        featured: release.featured,
        dependencies: release.dependencies,
      },
      artifacts: artifacts.map((artifact) => ({
        filename: artifact.filename,
        size: artifact.size,
        hashes: artifact.hashes,
        primary: Boolean(artifact.primary),
        metadata: artifact.metadata,
        downloadUrl: `${publicBaseUrl}/api/artifacts/${encodeURIComponent(artifact.id)}/download`,
      })),
    };

    if (dryRun) {
      log('plan', `POST ${endpoint}`);
      log('plan', `Payload includes ${artifacts.length} artifact(s) and release metadata.`);
      log('plan', 'DRY RUN — no request sent to webhook.');
      return {
        status: 'dry-run',
        message: 'Validated webhook payload; nothing was sent.',
        url: endpoint,
        files: artifacts.map((artifact) => ({
          artifact: artifact.filename,
          status: 'dry-run',
          message: 'Included in webhook payload.',
        })),
      };
    }

    log('info', `Sending release payload to custom backend…`);
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const { response } = await request(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      timeout: 120_000,
    });
    log('success', `Webhook responded with HTTP ${response.status}.`);
    return {
      status: 'success',
      message: `Custom backend accepted the release (HTTP ${response.status}).`,
      url: endpoint,
      files: artifacts.map((artifact) => ({
        artifact: artifact.filename,
        status: 'success',
        message: 'Sent in webhook payload.',
      })),
    };
  },
};
