import { API_BASE } from '../config.js';
import { request } from './http.js';
import { asString } from '../util.js';

function githubHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

function repoIsValid(repo) {
  return /^[\w.-]+\/[\w.-]+$/.test(repo);
}

async function findRelease(repo, tag, token) {
  const url = `${API_BASE.github}/repos/${repo}/releases/tags/${encodeURIComponent(tag)}`;
  const { data } = await request(url, { headers: githubHeaders(token) });
  return data;
}

export const github = {
  id: 'github',
  label: 'GitHub Releases',
  tokenEnv: 'GITHUB_TOKEN',

  validate({ target, artifacts, token, dryRun }) {
    const errors = [];
    if (!repoIsValid(asString(target.repo).trim())) {
      errors.push('GitHub repository must look like owner/repo.');
    }
    if (!dryRun && !token) errors.push('GitHub token is required (or set GITHUB_TOKEN).');
    if (!artifacts.length) errors.push('At least one artifact is required.');
    return errors;
  },

  async publish(ctx) {
    const { release, target, artifacts, token, dryRun, log } = ctx;
    const repo = asString(target.repo).trim();
    const tag = asString(target.tag).trim() || `v${release.version}`;
    const headers = githubHeaders(token);
    const releasePayload = {
      tag_name: tag,
      target_commitish: asString(target.commitish).trim() || undefined,
      name: release.name,
      body: release.changelog,
      draft: Boolean(target.draft),
      prerelease: Boolean(target.prerelease) || release.versionType !== 'release',
    };
    const releaseUrl = `${API_BASE.github}/repos/${repo}/releases`;

    if (dryRun) {
      log('plan', `POST ${releaseUrl}`);
      log('plan', `tag=${tag}, draft=${releasePayload.draft}, prerelease=${releasePayload.prerelease}`);
      log('plan', `Would upload ${artifacts.length} asset(s) after creating the release.`);
      log('plan', 'DRY RUN — no request sent to GitHub.');
      return {
        status: 'dry-run',
        message: 'Validated GitHub release plan; nothing was created.',
        url: `https://github.com/${repo}/releases/tag/${encodeURIComponent(tag)}`,
        files: artifacts.map((artifact) => ({
          artifact: artifact.filename,
          status: 'dry-run',
          message: 'Would upload as a release asset.',
        })),
      };
    }

    let data;
    try {
      log('info', `Creating GitHub release ${tag} in ${repo}…`);
      ({ data } = await request(releaseUrl, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(releasePayload),
      }));
    } catch (error) {
      if (error.status !== 422 || target.updateExisting === false) throw error;
      log('warn', `Release ${tag} already exists; updating it instead.`);
      data = await findRelease(repo, tag, token);
      const update = {
        name: releasePayload.name,
        body: releasePayload.body,
        draft: releasePayload.draft,
        prerelease: releasePayload.prerelease,
      };
      ({ data } = await request(`${releaseApiBase(data)}`, {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(update),
      }));
    }

    log('success', `GitHub release available at ${data.html_url}`);
    const existingAssets = new Map((data.assets || []).map((asset) => [asset.name, asset]));
    const files = [];

    for (const artifact of artifacts) {
      try {
        if (existingAssets.has(artifact.filename)) {
          if (target.updateExisting === false) {
            files.push({
              artifact: artifact.filename,
              status: 'skipped',
              message: 'An asset with this name already exists.',
            });
            continue;
          }
          log('warn', `Replacing existing asset ${artifact.filename}…`);
          await request(`${releaseApiBase(data)}/assets/${existingAssets.get(artifact.filename).id}`, {
            method: 'DELETE',
            headers,
          });
        }
        const uploadBase = (data.upload_url || '').replace(/\{.*\}$/, '');
        if (!uploadBase) throw new Error('GitHub did not return an upload_url.');
        const uploadUrl = `${uploadBase}?name=${encodeURIComponent(artifact.filename)}`;
        log('info', `Uploading ${artifact.filename} to GitHub…`);
        const { data: asset } = await request(uploadUrl, {
          method: 'POST',
          headers: {
            ...headers,
            'Content-Type': 'application/java-archive',
            'Content-Length': String(artifact.size),
          },
          body: artifact.buffer,
          timeout: 300_000,
        });
        log('success', `Asset ${asset.name} uploaded.`);
        files.push({
          artifact: artifact.filename,
          status: 'success',
          fileId: String(asset.id || ''),
          url: asset.browser_download_url || '',
          message: 'Uploaded as release asset.',
        });
      } catch (error) {
        log('error', `${artifact.filename}: ${error.message}`);
        files.push({
          artifact: artifact.filename,
          status: 'failed',
          message: error.message,
        });
      }
    }

    const succeeded = files.filter((file) => file.status === 'success').length;
    const status = succeeded === files.length ? 'success' : succeeded > 0 ? 'partial' : 'failed';
    return {
      status,
      message:
        status === 'success'
          ? `Release ${tag} published with ${succeeded} asset(s).`
          : `${succeeded}/${files.length} asset(s) uploaded to GitHub.`,
      url: data.html_url || `https://github.com/${repo}/releases/tag/${tag}`,
      files,
    };
  },
};

function releaseApiBase(release) {
  return String(release.url || '');
}
