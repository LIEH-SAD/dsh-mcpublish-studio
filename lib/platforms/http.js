import { USER_AGENT } from '../config.js';
import { truncate } from '../util.js';

export class PlatformError extends Error {
  constructor(message, { status = 0, details = '', url = '' } = {}) {
    super(message);
    this.name = 'PlatformError';
    this.status = status;
    this.details = details;
    this.url = url;
  }
}

function errorMessage(data, fallback) {
  if (!data) return fallback;
  if (typeof data === 'string') return data;
  if (typeof data.description === 'string') return data.description;
  if (typeof data.errorMessage === 'string') return data.errorMessage;
  if (typeof data.message === 'string') return data.message;
  if (typeof data.error === 'string') return data.error;
  if (Array.isArray(data.errors) && data.errors.length) {
    return data.errors
      .map((item) => (typeof item === 'string' ? item : item?.message || JSON.stringify(item)))
      .join('; ');
  }
  return fallback;
}

export async function request(url, { method = 'GET', headers = {}, body, timeout = 120_000 } = {}) {
  let response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        'User-Agent': USER_AGENT,
        ...headers,
      },
      body,
      signal: AbortSignal.timeout(timeout),
    });
  } catch (error) {
    const cause = error?.cause?.code || error?.cause?.message || error?.message || 'unknown error';
    throw new PlatformError(`Network request failed (${cause})`, { url });
  }

  const raw = await response.text().catch(() => '');
  let data = raw;
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      // Keep the raw response; some APIs return empty or HTML error pages.
    }
  }

  if (!response.ok) {
    const message = errorMessage(data, `HTTP ${response.status} ${response.statusText}`.trim());
    const details = typeof data === 'string' ? truncate(data, 1200) : truncate(JSON.stringify(data), 1200);
    throw new PlatformError(message, {
      status: response.status,
      details,
      url,
    });
  }

  return { response, data };
}

export function jsonRequest(url, { method = 'POST', headers = {}, payload, timeout } = {}) {
  return request(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    },
    body: JSON.stringify(payload),
    timeout,
  });
}

export function formRequest(url, { method = 'POST', headers = {}, form, timeout } = {}) {
  return request(url, {
    method,
    headers: {
      Accept: 'application/json',
      ...headers,
    },
    body: form,
    timeout,
  });
}

export function artifactBlob(artifact) {
  return new Blob([artifact.buffer], { type: 'application/java-archive' });
}
