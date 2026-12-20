import * as React from 'react';
import { api } from '../api.js';
import { copyText, downloadText, formatBytes, t } from '../i18n.js';
import { PLATFORM_META, TARGET_DOCS, TOKEN_PLATFORMS, workflowPayload } from '../store.js';
import { Badge, Btn, Card, Icon, Modal, PasswordInput, PlatformMark } from '../ui.jsx';

function WorkflowModal({ result, onClose, app }) {
  const [copied, setCopied] = React.useState(false);
  const copy = async () => {
    const ok = await copyText(result.content);
    setCopied(ok);
    app.notify(ok ? t('settings.workflowCopied') : t('common.copyFailed'), '', ok ? 'success' : 'error');
    setTimeout(() => setCopied(false), 1800);
  };
  const download = () => {
    downloadText('mc-publish.yml', result.content, 'text/yaml;charset=utf-8');
    app.notify(t('settings.workflowDownloaded'), 'mc-publish.yml', 'info');
  };
  return (
    <Modal
      wide
      title={t('settings.workflowTitle')}
      subtitle={t('settings.workflowSubtitle')}
      onClose={onClose}
      footer={
        <>
          <Btn variant="ghost" icon="copy" onClick={copy}>
            {copied ? t('common.copied') : t('common.copy')}
          </Btn>
          <Btn variant="primary" icon="download" onClick={download}>
            {t('common.download')}
          </Btn>
        </>
      }
    >
      <div className="mcp-small mcp-muted mcp-mono mcp-break">{result.filename}</div>
      <pre className="mcp-pre" style={{ maxHeight: 320 }}>
        {result.content}
      </pre>
      <div className="mcp-callout is-info">
        <Icon name="info" size={14} />
        <div>{t('settings.workflowNote')}</div>
      </div>
    </Modal>
  );
}

export function SettingsView({ app }) {
  const { server, draft, tokens, prefs } = app;
  const [workflow, setWorkflow] = React.useState(null);
  const [generating, setGenerating] = React.useState(false);
  const [hostStored, setHostStored] = React.useState(null);
  const envTokens = server.envTokens || {};

  React.useEffect(() => {
    let cancelled = false;
    api
      .getHostTokens()
      .then((result) => {
        if (!cancelled) setHostStored(result.stored || {});
      })
      .catch(() => {
        if (!cancelled) setHostStored(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const generate = async () => {
    setGenerating(true);
    try {
      const result = await api.workflow(workflowPayload(draft, server.projects || []));
      setWorkflow(result);
    } catch (error) {
      app.notify(t('settings.workflowFailed'), error.message, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const clearTokens = async () => {
    const ok = await app.confirm({
      title: t('settings.clearTokensTitle'),
      message: t('settings.clearTokensBody'),
      confirmLabel: t('settings.clearTokensConfirm'),
      danger: true,
    });
    if (!ok) return;
    app.setTokens({});
    app.setDraft((current) => {
      const next = structuredClone(current);
      for (const target of Object.values(next.targets)) target.token = '';
      return next;
    });
    try {
      const result = await api.clearHostTokens();
      setHostStored(result.stored || {});
      app.notify(t('settings.tokensCleared'), '', 'info');
    } catch (error) {
      app.notify(t('settings.tokensCleared'), t('dsh.hostClearedFailed', { error: error.message }), 'error');
    }
  };

  const saveTokens = async () => {
    app.setDraft((current) => current);
    app.setTokens((current) => ({ ...current }));
    const values = { ...tokens };
    for (const platform of [...TOKEN_PLATFORMS, 'webhook']) values[platform] = tokens[platform] || '';
    try {
      const result = await api.saveHostTokens(values);
      setHostStored(result.stored || {});
      app.notify(t('settings.tokensSaved'), t('dsh.hostSaved'), 'success');
    } catch (error) {
      app.notify(t('settings.tokensSaved'), t('dsh.hostSaveFailed', { error: error.message }), 'error');
    }
  };

  const toggleRemember = (checked) => {
    app.setPrefs({ rememberTokens: checked });
    app.notify(
      checked ? t('settings.tokensRemember') : t('settings.tokensForget'),
      checked ? t('settings.tokensRememberBody') : t('settings.tokensForgetBody'),
      'info',
    );
  };

  const resetDraft = async () => {
    const ok = await app.confirm({
      title: t('settings.resetDraftTitle'),
      message: t('settings.resetDraftBody'),
      confirmLabel: t('settings.resetDraftConfirm'),
      danger: true,
    });
    if (!ok) return;
    app.resetDraft();
    app.notify(t('release.draftReset'), '', 'info');
  };

  const clearLocal = async () => {
    const ok = await app.confirm({
      title: t('settings.clearLocalTitle'),
      message: t('settings.clearLocalBody'),
      confirmLabel: t('settings.clearLocalConfirm'),
      danger: true,
    });
    if (!ok) return;
    app.resetLocal();
    app.notify(t('settings.tokensCleared'), '', 'info');
  };

  const infoRows = [
    [t('settings.application'), `${server.app?.name || 'MCPublish Studio'} v${server.app?.version || ''}`],
    [t('settings.node'), server.app?.node || '—'],
    [t('settings.dataDir'), server.app?.dataDir || '—'],
    [t('settings.maxUpload'), formatBytes(server.app?.maxUpload || 0)],
    [t('settings.savedProjects'), String((server.projects || []).length)],
    [t('settings.storedArtifacts'), String((server.artifacts || []).length)],
  ];

  return (
    <div className="mcp-view">
      <div>
        <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>{t('dsh.toolsTitle')}</h3>
        <p className="mcp-sub">{t('dsh.toolsSubtitle')}</p>
      </div>
      <div className="mcp-callout is-info">
        <Icon name="info" size={14} />
        <div>
          <div>{t('dsh.followHost')}</div>
          <div className="mcp-mt4">{t('dsh.agentHint')}</div>
        </div>
      </div>

      <Card title={t('settings.credentialsTitle')} icon="key" subtitle={t('settings.credentialsDesc')}>
        <div className="mcp-stack">
          {TOKEN_PLATFORMS.map((platform) => {
            const meta = PLATFORM_META[platform];
            const hasEnv = Boolean(envTokens[platform]);
            return (
              <div key={platform}>
                <div className="mcp-row mcp-row--between" style={{ marginBottom: 5 }}>
                  <span className="mcp-row mcp-row--nowrap">
                    <PlatformMark platform={platform} />
                    <span style={{ fontSize: 12.5, fontWeight: 600 }}>{t(`platform.${platform}.label`)}</span>
                    <span className="mcp-tiny mcp-muted mcp-mono">{meta.tokenEnv}</span>
                  </span>
                  <a className="mcp-link" href={TARGET_DOCS[platform]} target="_blank" rel="noreferrer">
                    {t('release.tokenSetup')}
                    <Icon name="external" size={11} />
                  </a>
                </div>
                <PasswordInput
                  value={tokens[platform] || ''}
                  onChange={(value) => app.setTokens((current) => ({ ...current, [platform]: value }))}
                  placeholder={t('token.placeholderLocal')}
                  label={t('token.access')}
                />
                <div className="mcp-row mcp-mt4" style={{ gap: 8 }}>
                  {hasEnv ? (
                    <Badge tone="success">
                      {t('settings.envDetected', { name: meta.tokenEnv })}
                    </Badge>
                  ) : null}
                  {hostStored?.[platform] ? <Badge tone="success">{t('dsh.hostStored')}</Badge> : null}
                  <span className="mcp-tiny mcp-muted">
                    {tokens[platform]
                      ? t('settings.storedBrowser')
                      : hostStored?.[platform]
                        ? t('dsh.hostToken')
                        : t('common.notConfigured')}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mcp-row mcp-row--between mcp-mt12">
          <label className="mcp-check">
            <input type="checkbox" checked={prefs.rememberTokens} onChange={(event) => toggleRemember(event.target.checked)} />
            {t('settings.remember')}
          </label>
          <div className="mcp-row mcp-row--nowrap">
            <Btn variant="dangerGhost" size="sm" onClick={clearTokens}>
              {t('settings.clear')}
            </Btn>
            <Btn variant="primary" size="sm" icon="check" onClick={saveTokens}>
              {t('settings.saveCredentials')}
            </Btn>
          </div>
        </div>
        <div className="mcp-callout is-info mcp-mt12">
          <Icon name="shield" size={14} />
          <div>{t('dsh.securityNote')}</div>
        </div>
      </Card>

      <Card title={t('settings.bridgeTitle')} icon="code" subtitle={t('settings.bridgeDesc')}>
        <p className="mcp-note">{t('settings.bridgeText')}</p>
        <pre className="mcp-snippet mcp-mt8">
{`- name: Publish with mc-publish
  uses: Kir-Antipov/mc-publish@v3.3
  with:
    files: |
      build/libs/*.jar
    version: ${draft.version || '1.0.0'}
    game-versions: ${draft.gameVersions.join(', ') || '1.21.1'}
    loaders: ${draft.loaders.join(', ') || 'fabric'}`}
        </pre>
        <div className="mcp-row mcp-row--between mcp-mt12">
          <Btn variant="secondary" size="sm" icon="code" onClick={generate} disabled={generating}>
            {t('settings.generateWorkflow')}
          </Btn>
          <a className="mcp-link" href="https://github.com/Kira-NT/mc-publish" target="_blank" rel="noreferrer">
            {t('settings.upstreamDocs')}
            <Icon name="external" size={11} />
          </a>
        </div>
      </Card>

      <Card title={t('settings.serverTitle')} icon="server" subtitle={t('settings.serverDesc')}>
        <div className="mcp-info-list">
          {infoRows.map(([label, value]) => (
            <div className="mcp-info-row" key={label}>
              <span className="mcp-info-row__label">{label}</span>
              <span className="mcp-info-row__value mcp-mono">{value}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card title={t('settings.localDataTitle')} icon="alert" subtitle={t('settings.localDataDesc')}>
        <div className="mcp-row">
          <Btn variant="secondary" size="sm" icon="refresh" onClick={resetDraft}>
            {t('settings.resetDraft')}
          </Btn>
          <Btn variant="dangerGhost" size="sm" icon="trash" onClick={clearTokens}>
            {t('settings.clearTokens')}
          </Btn>
          <Btn variant="dangerGhost" size="sm" icon="trash" onClick={clearLocal}>
            {t('settings.clearLocal')}
          </Btn>
        </div>
        <p className="mcp-note mcp-mt8">{t('settings.localDataHint')}</p>
      </Card>

      {workflow ? <WorkflowModal result={workflow} onClose={() => setWorkflow(null)} app={app} /> : null}
    </div>
  );
}
