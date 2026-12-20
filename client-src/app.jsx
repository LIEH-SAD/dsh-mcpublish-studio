import * as React from 'react';
import { api } from './api.js';
import { t, tp } from './i18n.js';
import { CSS } from './styles.js';
import {
  adoptArtifact,
  buildPublishPayload,
  clearLocalData,
  defaultForm,
  loadDraft,
  loadPrefs,
  loadTab,
  loadTokens,
  pruneDraft,
  saveDraft,
  savePrefs,
  saveTab,
  saveTokens,
  validateDraft,
} from './store.js';
import { Btn, Card, Icon, IconBtn, Modal } from './ui.jsx';
import { OverviewView } from './views/overview.jsx';
import { ReleaseView } from './views/release.jsx';
import { ProjectsView } from './views/projects.jsx';
import { ArtifactsView } from './views/artifacts.jsx';
import { RunsView } from './views/runs.jsx';
import { SettingsView } from './views/settings.jsx';
import { RunDetailModal } from './shared.jsx';

const TABS = [
  { id: 'overview', label: 'nav.overview', icon: 'overview' },
  { id: 'release', label: 'nav.newRelease', icon: 'release' },
  { id: 'projects', label: 'nav.projects', icon: 'projects' },
  { id: 'artifacts', label: 'nav.artifacts', icon: 'artifacts' },
  { id: 'runs', label: 'nav.releaseRuns', icon: 'runs' },
  { id: 'settings', label: 'dsh.toolsTab', icon: 'settings' },
];

function makeId() {
  return Math.random().toString(36).slice(2, 10);
}

export function App() {
  const [server, setServer] = React.useState(null);
  const [loadError, setLoadError] = React.useState('');
  const [refreshing, setRefreshing] = React.useState(false);
  const [draft, setDraftState] = React.useState(() => loadDraft());
  const [tokens, setTokensState] = React.useState(() => loadTokens());
  const [prefs, setPrefsState] = React.useState(() => loadPrefs());
  const [tab, setTabState] = React.useState(() => {
    const saved = loadTab();
    return TABS.some((item) => item.id === saved) ? saved : 'overview';
  });
  const [toast, setToast] = React.useState(null);
  const [publishing, setPublishing] = React.useState(false);
  const [lastRun, setLastRun] = React.useState(null);
  const [publishError, setPublishError] = React.useState(null);
  const [uploads, setUploads] = React.useState([]);
  const [confirmState, setConfirmState] = React.useState(null);
  const [runDetail, setRunDetail] = React.useState(null);

  const draftRef = React.useRef(draft);
  const tokensRef = React.useRef(tokens);
  const prefsRef = React.useRef(prefs);
  const serverRef = React.useRef(server);
  serverRef.current = server;

  const setDraft = React.useCallback((nextOrUpdater) => {
    const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(draftRef.current) : nextOrUpdater;
    draftRef.current = next;
    setDraftState(next);
    saveDraft(next);
    return next;
  }, []);

  const setTokens = React.useCallback((nextOrUpdater) => {
    const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(tokensRef.current) : nextOrUpdater;
    tokensRef.current = next;
    setTokensState(next);
    saveTokens(next, prefsRef.current);
    return next;
  }, []);

  const setPrefs = React.useCallback((patch) => {
    const next = { ...prefsRef.current, ...patch };
    prefsRef.current = next;
    setPrefsState(next);
    savePrefs(next, tokensRef.current);
    return next;
  }, []);

  const setTab = React.useCallback((next) => {
    setTabState(next);
    saveTab(next);
  }, []);

  const notify = React.useCallback((title, message = '', type = 'info') => {
    setToast({ id: makeId(), title, message, type });
  }, []);

  React.useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast((current) => (current && current.id === toast.id ? null : current)), 4600);
    return () => clearTimeout(timer);
  }, [toast]);

  const refresh = React.useCallback(async () => {
    try {
      const data = await api.getState();
      setServer(data);
      setLoadError('');
      setDraft((current) => pruneDraft(current, data.artifacts));
      return data;
    } catch (error) {
      setLoadError(error.message || t('app.backendUnreachable'));
      throw error;
    }
  }, [setDraft]);

  React.useEffect(() => {
    refresh().catch(() => {});
  }, [refresh]);

  const manualRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh();
      notify(t('common.updated'), '', 'success');
    } catch (error) {
      notify(t('app.backendUnreachable'), error.message, 'error');
    } finally {
      setRefreshing(false);
    }
  };

  const confirm = React.useCallback(
    (options) =>
      new Promise((resolve) => {
        setConfirmState({ ...options, resolve });
      }),
    [],
  );

  const answerConfirm = (result) => {
    confirmState?.resolve?.(result);
    setConfirmState(null);
  };

  const uploadFiles = React.useCallback(
    async (files, { adopt = true } = {}) => {
      const list = [...files];
      if (!list.length) return;
      const max = serverRef.current?.app?.maxUpload || 0;
      let uploaded = 0;
      let duplicates = 0;
      const failures = [];
      for (const file of list) {
        if (max && file.size > max) {
          failures.push({ name: file.name, message: t('release.fileTooLargeBody', { name: file.name, size: `${Math.round(max / 1024 / 1024)} MiB` }) });
          continue;
        }
        const rowId = makeId();
        setUploads((current) => [...current, { id: rowId, name: file.name, percent: 0 }]);
        try {
          const result = await api.uploadArtifact(file, (progress) => {
            const percent = Math.round(progress * 100);
            setUploads((current) => current.map((row) => (row.id === rowId ? { ...row, percent } : row)));
          });
          setServer((current) =>
            current
              ? { ...current, artifacts: [result.artifact, ...current.artifacts.filter((item) => item.id !== result.artifact.id)] }
              : current,
          );
          if (adopt) setDraft((current) => adoptArtifact(current, result.artifact));
          uploaded += 1;
          if (result.duplicate) duplicates += 1;
        } catch (error) {
          failures.push({ name: file.name, message: error.message || t('release.uploadFailed') });
        } finally {
          setUploads((current) => current.filter((row) => row.id !== rowId));
        }
      }
      if (!uploaded && !failures.length) return;
      if (!failures.length && adopt) setTab('release');
      // One summary for the whole batch so a mixed result can never read as a
      // clean success; failed file names stay visible in the toast message.
      const duplicateText = duplicates ? t('dsh.duplicatesSuffix', { count: duplicates }) : '';
      const summary = t('dsh.uploadSummary', { ok: uploaded, failed: failures.length, duplicates: duplicateText });
      if (failures.length) {
        const detail = failures.slice(0, 3).map((item) => `${item.name}: ${item.message}`).join(' · ');
        notify(t('release.uploadFailed'), `${summary} — ${detail}`, 'error');
      } else {
        notify(t('release.artifactAdded'), summary, 'success');
      }
    },
    [notify, setDraft, setTab],
  );

  const useArtifact = React.useCallback(
    (artifact, { go = true } = {}) => {
      setDraft((current) => adoptArtifact(current, artifact));
      if (go) setTab('release');
      notify(t('artifacts.attached'), artifact.filename, 'info');
    },
    [notify, setDraft, setTab],
  );

  const publish = async () => {
    const current = draftRef.current;
    const state = serverRef.current;
    if (!state) return;
    const issues = validateDraft(current, state.artifacts, tokensRef.current, state.envTokens || {}, t);
    if (issues.length) {
      setPublishError({ message: t('release.preflightFailed'), issues });
      setTab('release');
      return;
    }
    setPublishing(true);
    setPublishError(null);
    setLastRun(null);
    try {
      // `current` is the immutable snapshot submitted for this run; edits the
      // user makes while the request is in flight stay persisted via setDraft.
      const { run } = await api.publish(buildPublishPayload(current, tokensRef.current));
      setLastRun(run);
      setServer((previous) =>
        previous ? { ...previous, runs: [run, ...previous.runs.filter((item) => item.id !== run.id)].slice(0, 100) } : previous,
      );
      if (run.status === 'failed') {
        notify(t('release.releaseFailed'), t('release.releaseFailedBody'), 'error');
      } else if (run.status === 'dry-run') {
        notify(t('release.preflightComplete'), t('release.preflightCompleteBody'), 'info');
      } else if (run.status === 'partial') {
        const failed = run.results.filter((result) => result.status === 'failed').length;
        notify(t('status.partial'), t('dsh.partialBody', { failed }), 'warn');
      } else {
        notify(
          t('release.releasePublished'),
          tp('release.releasePublishedBody', run.results.filter((result) => result.status === 'success').length),
          'success',
        );
      }
    } catch (error) {
      setPublishError({
        message: error.message || t('release.publishFailed'),
        issues: Array.isArray(error.details?.issues) ? error.details.issues : [],
      });
      notify(t('release.publishFailed'), t('release.publishFailedBody'), 'error');
    } finally {
      setPublishing(false);
    }
  };

  const resetDraft = () => {
    setDraft(defaultForm());
    setPublishError(null);
    setLastRun(null);
  };

  const resetLocal = () => {
    clearLocalData();
    draftRef.current = defaultForm();
    tokensRef.current = {};
    prefsRef.current = { rememberTokens: true };
    setDraftState(draftRef.current);
    setTokensState(tokensRef.current);
    setPrefsState(prefsRef.current);
    setPublishError(null);
    setLastRun(null);
    setTabState('overview');
  };

  const app = React.useMemo(
    () => ({
      server,
      draft,
      tokens,
      prefs,
      tab,
      publishing,
      lastRun,
      publishError,
      uploads,
      t,
      tp,
      setDraft,
      setTokens,
      setPrefs,
      setTab,
      notify,
      confirm,
      refresh,
      uploadFiles,
      useArtifact,
      publish,
      resetDraft,
      resetLocal,
      clearPublishError: () => setPublishError(null),
      openRunDetail: (run) => setRunDetail(run),
      setPublishError,
      setLastRun,
    }),
    [server, draft, tokens, prefs, tab, publishing, lastRun, publishError, uploads, setDraft, setTokens, setPrefs, setTab, notify, confirm, refresh, uploadFiles, useArtifact],
  );

  const activeTab = TABS.find((item) => item.id === tab) || TABS[0];
  const online = Boolean(server);

  return (
    <div className="mcp-root">
      <style>{CSS}</style>

      <div className="mcp-head">
        <div className="mcp-head__mark" aria-hidden="true">
          <Icon name="upload" size={20} strokeWidth={2} />
        </div>
        <div className="mcp-head__text">
          <div className="mcp-overline">DeepSeek Harness · Plugin</div>
          <h2 className="mcp-title">{t('app.name')}</h2>
          <p className="mcp-sub">
            {online ? `${t('app.backendOnline')} · v${server.app?.version || '0.1.0'}` : t('app.loading')}
          </p>
        </div>
        <IconBtn
          icon={online ? 'refresh' : 'alert'}
          label={t('app.refresh')}
          onClick={manualRefresh}
          disabled={refreshing}
        />
      </div>

      <div className="mcp-tabs" role="tablist" aria-label={t('app.name')}>
        {TABS.map((item) => {
          const selected = item.id === activeTab.id;
          const count = item.id === 'artifacts' ? server?.artifacts?.length : item.id === 'runs' ? server?.runs?.length : 0;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`mcp-tab-${item.id}`}
              aria-selected={selected ? 'true' : 'false'}
              aria-controls="mcp-tabpanel"
              className="mcp-tab"
              onClick={() => setTab(item.id)}
            >
              <Icon name={item.icon} size={14} />
              {t(item.label)}
              {count ? <span className="mcp-tab__badge">{count}</span> : null}
            </button>
          );
        })}
      </div>

      <div id="mcp-tabpanel" role="tabpanel" aria-labelledby={`mcp-tab-${activeTab.id}`} className="mcp-view">
        {!server && !loadError ? (
          <Card>
            <div className="mcp-row mcp-row--between" style={{ padding: '10px 2px' }}>
              <span className="mcp-row">
                <span className="mcp-spinner" />
                {t('app.loading')}
              </span>
            </div>
          </Card>
        ) : null}
        {!server && loadError ? (
          <Card className="mcp-card--danger">
            <div className="mcp-empty">
              <div className="mcp-empty__icon">
                <Icon name="alert" size={18} />
              </div>
              <div className="mcp-empty__title">{t('app.backendOfflineTitle')}</div>
              <div className="mcp-empty__text mcp-break">{loadError}</div>
              <div className="mcp-mt8">
                <Btn variant="primary" icon="refresh" onClick={manualRefresh} disabled={refreshing}>
                  {t('common.retry')}
                </Btn>
              </div>
            </div>
          </Card>
        ) : null}
        {server && tab === 'overview' ? <OverviewView app={app} /> : null}
        {server && tab === 'release' ? <ReleaseView app={app} /> : null}
        {server && tab === 'projects' ? <ProjectsView app={app} /> : null}
        {server && tab === 'artifacts' ? <ArtifactsView app={app} /> : null}
        {server && tab === 'runs' ? <RunsView app={app} /> : null}
        {server && tab === 'settings' ? <SettingsView app={app} /> : null}
      </div>

      {confirmState ? (
        <Modal
          title={confirmState.title}
          onClose={() => answerConfirm(false)}
          footer={
            <>
              <Btn variant="ghost" onClick={() => answerConfirm(false)}>
                {t('common.cancel')}
              </Btn>
              <Btn variant={confirmState.danger ? 'danger' : 'primary'} onClick={() => answerConfirm(true)}>
                {confirmState.confirmLabel || t('common.confirm')}
              </Btn>
            </>
          }
        >
          <p className="mcp-small" style={{ margin: 0, lineHeight: 1.65 }}>
            {confirmState.message}
          </p>
        </Modal>
      ) : null}

      {runDetail ? <RunDetailModal run={runDetail} onClose={() => setRunDetail(null)} /> : null}

      {toast ? (
        <div className="mcp-toast-stack" aria-live="polite">
          <div className="mcp-toast" role="status">
            <span className={`mcp-toast__icon is-${toast.type}`}>
              <Icon name={toast.type === 'error' || toast.type === 'warn' ? 'alert' : toast.type === 'success' ? 'check' : 'info'} size={15} />
            </span>
            <div className="mcp-grow">
              <div className="mcp-toast__title">{toast.title}</div>
              {toast.message ? <div className="mcp-toast__msg">{toast.message}</div> : null}
            </div>
            <IconBtn icon="close" label={t('common.dismiss')} size={13} onClick={() => setToast(null)} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
