import * as React from 'react';
import { api } from '../api.js';
import { copyText, formatBytes, formatDate, t, timeAgo, tp } from '../i18n.js';
import { Btn, Card, Empty, Field, Icon, IconBtn, Modal, Tag } from '../ui.jsx';

function InspectModal({ app, artifact, onClose }) {
  const metadata = artifact.metadata || {};
  const [copied, setCopied] = React.useState(false);
  const summary = [
    [t('common.project'), metadata.projectName || '—'],
    [t('common.version'), metadata.version || '—'],
    [t('artifacts.source'), metadata.source || 'filename'],
    [t('artifacts.kind'), metadata.kind || 'mod'],
    [t('artifacts.confidence'), metadata.confidence || 'low'],
    [t('common.size'), formatBytes(artifact.size)],
  ];
  const copyJson = async () => {
    const ok = await copyText(JSON.stringify(metadata, null, 2));
    setCopied(ok);
    app.notify(ok ? t('common.copiedToClipboard') : t('common.copyFailed'), '', ok ? 'success' : 'error');
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <Modal
      wide
      title={artifact.filename}
      subtitle={formatDate(artifact.createdAt)}
      onClose={onClose}
      footer={
        <>
          <a className="mcp-btn mcp-btn--ghost" href={api.artifactDownloadUrl(artifact.id)} download={artifact.filename}>
            <Icon name="download" size={14} />
            {t('common.download')}
          </a>
          <Btn variant="ghost" icon="copy" onClick={copyJson}>
            {copied ? t('common.copied') : t('artifacts.copyJson')}
          </Btn>
          <Btn
            variant="primary"
            icon="release"
            onClick={() => {
              app.useArtifact(artifact);
              onClose();
            }}
          >
            {t('artifacts.useInRelease')}
          </Btn>
        </>
      }
    >
      <div className="mcp-grid3">
        {summary.map(([label, value]) => (
          <div className="mcp-stat" key={label} style={{ padding: '7px 9px' }}>
            <div className="mcp-stat__label">{label}</div>
            <div className="mcp-small mcp-break" style={{ fontWeight: 500, marginTop: 2 }}>
              {value}
            </div>
          </div>
        ))}
      </div>
      <div>
        <h4 className="mcp-modal__section-title">{t('artifacts.compatibility')}</h4>
        <div className="mcp-chipset">
          {(metadata.loaders || []).map((loader) => (
            <Tag accent key={`l-${loader}`}>
              {loader}
            </Tag>
          ))}
          {(metadata.gameVersions || []).map((version) => (
            <Tag key={`v-${version}`}>{version}</Tag>
          ))}
          {!(metadata.loaders || []).length && !(metadata.gameVersions || []).length ? (
            <span className="mcp-note">{t('artifacts.noCompatibility')}</span>
          ) : null}
        </div>
      </div>
      <div>
        <h4 className="mcp-modal__section-title">{t('artifacts.hashes')}</h4>
        <pre className="mcp-pre">{JSON.stringify(artifact.hashes || {}, null, 2)}</pre>
      </div>
      <div>
        <h4 className="mcp-modal__section-title">{t('artifacts.metadata')}</h4>
        <pre className="mcp-pre">{JSON.stringify(metadata, null, 2)}</pre>
      </div>
    </Modal>
  );
}

export function ArtifactsView({ app }) {
  const artifacts = app.server.artifacts || [];
  const [query, setQuery] = React.useState('');
  const [inspecting, setInspecting] = React.useState(null);
  const inputRef = React.useRef(null);

  const needle = query.trim().toLowerCase();
  const filtered = needle
    ? artifacts.filter((artifact) => {
        const metadata = artifact.metadata || {};
        return [artifact.filename, metadata.projectName, metadata.modId, metadata.version, ...(metadata.loaders || []), ...(metadata.gameVersions || [])]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(needle);
      })
    : artifacts;
  const total = artifacts.reduce((sum, artifact) => sum + (artifact.size || 0), 0);

  const remove = async (artifact) => {
    const ok = await app.confirm({
      title: t('artifacts.deleteTitle'),
      message: t('artifacts.deleteBody', { name: artifact.filename }),
      confirmLabel: t('artifacts.deleteConfirm'),
      danger: true,
    });
    if (!ok) return;
    try {
      await api.deleteArtifact(artifact.id);
      await app.refresh();
      app.notify(t('artifacts.deleted'), artifact.filename, 'info');
    } catch (error) {
      app.notify(t('artifacts.deleteFailed'), error.message, 'error');
    }
  };

  const refresh = async () => {
    try {
      await app.refresh();
      app.notify(t('common.updated'), '', 'success');
    } catch (error) {
      app.notify(t('artifacts.refreshFailed'), error.message, 'error');
    }
  };

  return (
    <div className="mcp-view">
      <div className="mcp-row mcp-row--between">
        <div style={{ minWidth: 0 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>{t('artifacts.title')}</h3>
          <p className="mcp-sub">{tp('artifacts.subtitle', artifacts.length, { size: formatBytes(total) })}</p>
        </div>
        <Btn variant="primary" icon="upload" onClick={() => inputRef.current?.click()}>
          {t('artifacts.upload')}
        </Btn>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".jar,.zip,.litedot,application/java-archive"
          hidden
          onChange={(event) => {
            const files = [...(event.target.files || [])];
            event.target.value = '';
            if (files.length) app.uploadFiles(files, { adopt: false });
          }}
        />
      </div>

      {app.uploads.length ? (
        <Card title={t('release.uploading')}>
          <div className="mcp-stack mcp-stack--tight">
            {app.uploads.map((row) => (
              <div key={row.id}>
                <div className="mcp-row mcp-row--between mcp-small">
                  <span className="mcp-truncate mcp-grow">{row.name}</span>
                  <span className="mcp-mono mcp-muted">{row.percent}%</span>
                </div>
                <div className="mcp-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={row.percent} aria-label={row.name}>
                  <div className="mcp-progress__bar" style={{ width: `${row.percent}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <div className="mcp-row mcp-row--nowrap">
        <div className="mcp-input-wrap mcp-grow">
          <input
            className="mcp-input"
            style={{ paddingLeft: 30 }}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('artifacts.searchPlaceholder')}
            aria-label={t('common.search')}
          />
          <span style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: 'var(--dsw-alias-label-secondary)', display: 'inline-flex' }}>
            <Icon name="search" size={14} />
          </span>
        </div>
        <span className="mcp-tiny mcp-muted" style={{ flex: 'none' }}>
          {t('artifacts.shown', { shown: filtered.length, total: artifacts.length })}
        </span>
        <IconBtn icon="refresh" label={t('artifacts.refresh')} onClick={refresh} />
      </div>

      {!artifacts.length ? (
        <Card>
          <Empty
            icon="artifacts"
            title={t('artifacts.noArtifactsTitle')}
            text={t('artifacts.noArtifactsText')}
            action={
              <Btn variant="primary" icon="upload" onClick={() => inputRef.current?.click()}>
                {t('artifacts.noArtifactsAction')}
              </Btn>
            }
          />
        </Card>
      ) : !filtered.length ? (
        <Card>
          <Empty icon="search" title={t('artifacts.noMatchesTitle')} text={t('artifacts.noMatchesText')} />
        </Card>
      ) : (
        <div className="mcp-stack">
          {filtered.map((artifact) => {
            const metadata = artifact.metadata || {};
            return (
              <article className="mcp-card" key={artifact.id}>
                <div className="mcp-card__body" style={{ paddingTop: 11 }}>
                  <div className="mcp-row mcp-row--top mcp-row--nowrap">
                    <div className="mcp-fileicon" aria-hidden="true">
                      JAR
                    </div>
                    <div className="mcp-grow">
                      <div className="mcp-truncate" style={{ fontSize: 12.5, fontWeight: 600 }} title={artifact.filename}>
                        {artifact.filename}
                      </div>
                      <div className="mcp-tiny mcp-muted mcp-truncate">
                        {metadata.projectName || metadata.modId || t('common.unknownProject')} · {metadata.source || 'filename'}
                      </div>
                    </div>
                  </div>
                  <div className="mcp-chipset mcp-mt8">
                    {(metadata.loaders || []).slice(0, 3).map((loader) => (
                      <Tag accent key={loader}>
                        {loader}
                      </Tag>
                    ))}
                    {metadata.version ? <Tag>v{metadata.version}</Tag> : null}
                    {(metadata.gameVersions || []).slice(0, 3).map((version) => (
                      <Tag key={version}>{version}</Tag>
                    ))}
                    {(metadata.gameVersions || []).length > 3 ? <Tag>+{metadata.gameVersions.length - 3}</Tag> : null}
                    {!(metadata.loaders || []).length && !(metadata.gameVersions || []).length ? <Tag>{t('artifacts.noTags')}</Tag> : null}
                  </div>
                  <div className="mcp-row mcp-row--between mcp-mt8">
                    <span className="mcp-tiny mcp-muted mcp-mono mcp-truncate" title={artifact.hashes?.sha256 || ''}>
                      {formatBytes(artifact.size)} · {(artifact.hashes?.sha256 || '—').slice(0, 12)}… · {timeAgo(artifact.createdAt)}
                    </span>
                  </div>
                  <div className="mcp-row mcp-mt8" style={{ justifyContent: 'flex-end' }}>
                    <Btn variant="accent" size="sm" icon="release" onClick={() => app.useArtifact(artifact)}>
                      {t('artifacts.use')}
                    </Btn>
                    <IconBtn icon="eye" label={t('artifacts.inspect')} onClick={() => setInspecting(artifact)} />
                    <a
                      className="mcp-iconbtn"
                      href={api.artifactDownloadUrl(artifact.id)}
                      download={artifact.filename}
                      aria-label={t('artifacts.download')}
                      title={t('artifacts.download')}
                    >
                      <Icon name="download" size={15} />
                    </a>
                    <IconBtn icon="trash" variant="danger" label={t('artifacts.delete')} onClick={() => remove(artifact)} />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {inspecting ? <InspectModal app={app} artifact={inspecting} onClose={() => setInspecting(null)} /> : null}
    </div>
  );
}
