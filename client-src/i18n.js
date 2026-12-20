import en from './locales/en.js';
import zhCN from './locales/zh-CN.js';

const EXTRA = {
  'en-US': {
    dsh: {
      followHost: 'Language, light/dark theme, and text size follow your DeepSeek Harness settings.',
      hostStored: 'In DSH credentials',
      hostToken: 'DSH-stored token',
      hostSaved: 'Synced to the DSH credential store. Agent tools (mcpublish_*) on this host can now publish with these tokens.',
      hostSaveFailed: 'Saved in this browser, but writing to the DSH credential store failed: {error}',
      hostClearedFailed: 'Cleared in this browser, but cleaning the DSH credential store failed: {error}',
      securityNote: 'Tokens stay in this browser by default. "Save credentials" also writes them into the local DSH credential store so the mcpublish_* agent tools can publish on this machine; they are never written to release history or logs, and tokens in logs are redacted.',
      agentHint: 'AI assistants can use the mcpublish_* tools to read the workspace, import JARs, run preflight checks, publish, and export workflows.',
      sectionTitle: 'MCPublish Studio',
      toolsTab: 'Credentials & tools',
      toolsTitle: 'Credentials & tools',
      toolsSubtitle: 'Platform tokens, mc-publish workflow export, server info, and local data.',
      uploadSummary: '{ok} uploaded, {failed} failed{duplicates}',
      duplicatesSuffix: ', {count} duplicate(s)',
      partialBody: '{failed} destination(s) failed. Successful destinations are unaffected — review the run details before retrying.',
      discardTitle: 'Discard unsaved changes?',
      discardBody: 'This project form has edits that have not been saved. Closing it now will lose them.',
      discardConfirm: 'Discard changes',
    },
  },
  'zh-CN': {
    dsh: {
      followHost: '界面语言、浅色/深色主题与字号跟随 DeepSeek Harness 的设置。',
      hostStored: '已存入 DSH 凭据库',
      hostToken: 'DSH 凭据库 Token',
      hostSaved: '已同步到 DSH 凭据库，AI 助手可通过 mcpublish_* 工具使用它发布。',
      hostSaveFailed: '已保存在当前浏览器，但写入 DSH 凭据库失败：{error}',
      hostClearedFailed: '已清除当前浏览器的凭据，但清理 DSH 凭据库失败：{error}',
      securityNote: '平台 Token 默认只保存在当前浏览器；点击「保存凭据」后还会写入本机 DSH 凭据库，供 AI 助手的 mcpublish_* 工具在本机发布时使用。Token 不会写进发布历史，日志中的 Token 会被脱敏。',
      agentHint: 'AI 助手可以通过 mcpublish_* 工具读取工作区、导入 JAR、Dry Run 预检、正式发布与导出工作流。',
      sectionTitle: 'MCPublish 发布台',
      toolsTab: '凭据与工具',
      toolsTitle: '凭据与工具',
      toolsSubtitle: '平台 Token、mc-publish 工作流导出、服务信息与本地数据。',
      uploadSummary: '{ok} 个已上传，{failed} 个失败{duplicates}',
      duplicatesSuffix: '，{count} 个重复',
      partialBody: '{failed} 个目标失败，已成功的平台不受影响——请先查看结果明细，再决定是否重试。',
      discardTitle: '放弃未保存的修改？',
      discardBody: '项目表单还有未保存的内容，现在关闭会丢失这些修改。',
      discardConfirm: '放弃修改',
    },
  },
};

const DICTIONARIES = { 'en-US': en, 'zh-CN': zhCN };
let current = 'zh-CN';

/** Resolve a DSH locale id (zh, zh-CN, en, en-US, …) to one of our dictionaries. */
export function resolveLocale(id) {
  return /^zh/i.test(String(id || '')) ? 'zh-CN' : 'en-US';
}

export function setLocale(id) {
  current = resolveLocale(id);
  return current;
}

export function getLocale() {
  return current;
}

function lookup(dictionary, key) {
  return key.split('.').reduce((value, part) => (value == null ? undefined : value[part]), dictionary);
}

function lookupAny(key) {
  let value = lookup(DICTIONARIES[current], key);
  if (value === undefined) value = lookup(EXTRA[current] || {}, key);
  if (value === undefined) value = lookup(DICTIONARIES['en-US'], key);
  if (value === undefined) value = lookup(EXTRA['en-US'], key);
  return value;
}

function interpolate(template, params = {}) {
  return String(template).replace(/\{(\w+)\}/g, (match, name) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
  );
}

export function t(key, params = {}) {
  let value = lookupAny(key);
  if (value === undefined) return key;
  if (value && typeof value === 'object' && !Array.isArray(value)) value = value.other ?? value.one;
  return interpolate(value, params);
}

export function tp(key, count, params = {}) {
  let value = lookupAny(key);
  if (value === undefined) return key;
  if (value && typeof value === 'object') value = count === 1 ? value.one ?? value.other : value.other ?? value.one;
  return interpolate(value, { count, ...params });
}

export function formatNumber(value) {
  return new Intl.NumberFormat(current).format(Number(value) || 0);
}

export function formatDate(value, options = {}) {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(current, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    ...options,
  }).format(date);
}

export function timeAgo(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const diff = Math.max(0, Date.now() - date.getTime());
  const minutes = Math.round(diff / 60_000);
  if (minutes < 1) return t('time.justNow');
  if (minutes < 60) return tp('time.minutesAgo', minutes);
  const hours = Math.round(minutes / 60);
  if (hours < 24) return tp('time.hoursAgo', hours);
  const days = Math.round(hours / 24);
  if (days < 30) return tp('time.daysAgo', days);
  return formatDate(value, { year: 'numeric' });
}

export function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KiB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MiB`;
  return `${(n / 1024 ** 3).toFixed(2)} GiB`;
}

export function formatDuration(start, end) {
  if (!start || !end) return '—';
  const seconds = Math.max(0, Math.round((new Date(end) - new Date(start)) / 1000));
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

export function statusLabel(status) {
  const key = `status.${status === 'dry-run' ? 'dryRun' : status}`;
  const label = t(key);
  return label === key ? status || t('common.unknown') : label;
}

export function copyText(text) {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text).then(() => true, () => fallbackCopy(text));
  }
  return Promise.resolve(fallbackCopy(text));
}

function fallbackCopy(text) {
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

export function downloadText(filename, content, type = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
