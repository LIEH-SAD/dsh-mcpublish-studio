export const API_BASE = '/mcpublish-studio/api';

export class ApiError extends Error {
  constructor(message, { status = 0, details = undefined } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

async function request(path, { method = 'GET', body, headers = {}, signal } = {}) {
  let response;
  try {
    response = await fetch(API_BASE + path, {
      method,
      credentials: 'same-origin',
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new ApiError('Cannot reach the MCPublish backend inside DeepSeek Harness.');
  }
  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (!response.ok) {
    throw new ApiError(
      typeof data === 'object' && data?.error ? data.error : `Request failed (HTTP ${response.status}).`,
      { status: response.status, details: data?.details },
    );
  }
  return data;
}

export function uploadArtifact(file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/artifacts`);
    xhr.setRequestHeader('X-Filename', encodeURIComponent(file.name));
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      let data = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        data = xhr.responseText;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data);
        return;
      }
      reject(
        new ApiError(
          typeof data === 'object' && data?.error ? data.error : `Upload failed (HTTP ${xhr.status}).`,
          { status: xhr.status, details: data?.details },
        ),
      );
    };
    xhr.onerror = () => reject(new ApiError('Upload failed because the connection was interrupted.'));
    xhr.onabort = () => reject(new ApiError('Upload cancelled.'));
    xhr.send(file);
  });
}

export const api = {
  getState: () => request('/state'),
  getHostTokens: () => request('/tokens'),
  saveHostTokens: (tokens) => request('/tokens', { method: 'PUT', body: { tokens } }),
  clearHostTokens: () => request('/tokens', { method: 'DELETE' }),
  saveProject: (project) => request('/projects', { method: 'POST', body: project }),
  deleteProject: (id) => request(`/projects/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  deleteArtifact: (id) => request(`/artifacts/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  publish: (payload) => request('/publish', { method: 'POST', body: payload }),
  getRun: (id) => request(`/runs/${encodeURIComponent(id)}`),
  deleteRun: (id) => request(`/runs/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  workflow: (payload) => request('/export/workflow', { method: 'POST', body: payload }),
  artifactDownloadUrl: (id) => `${API_BASE}/artifacts/${encodeURIComponent(id)}/download`,
};
