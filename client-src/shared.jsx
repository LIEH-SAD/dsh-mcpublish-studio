import * as React from 'react';
import { api } from './api.js';
import { formatDate, formatDuration, statusLabel, t, tp } from './i18n.js';
import { PLATFORM_META } from './store.js';
import { Badge, Btn, Card, Icon, IconBtn, Modal, PlatformMark, StatusBadge } from './ui.jsx';

export { StatusBadge, PlatformMark };

export function ConsoleLog({ logs }) {
  if (!logs?.length) return <div className="mcp-note">{t('release.noLog')}</div>;
  return (
    <div className="mcp-log" role="log" aria-label={t('runs.console')}>
      {logs.map((log, index) => (
        <div className="mcp-log__row" key={`${log.at}-${index}`}>
          <span className={`mcp-log__level is-${log.level}`} title={log.at}>
            {log.level}
          </span>
          <span className="mcp-log__msg">{log.message}</span>
        </div>
      ))}
    </div>
  );
}

export function safeUrl(value) {
  try {
    const url = new URL(String(value));
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

export function TargetResultRow({ result }) {
  const link = safeUrl(result.url);
  return (
    <div className="mcp-list-row mcp-row--top">
      <PlatformMark platform={result.platform} />
      <div className="mcp-list-row__main">
        <div className="mcp-list-row__title">{result.label || t(`platform.${result.platform}.label`)}</div>
        <div className="mcp-small mcp-muted mcp-break">{result.message || t('release.noDetails')}</div>
      </div>
      <StatusBadge status={result.status} label={statusLabel(result.status)} />
      {link ? (
        <a className="mcp-iconbtn" href={link} target="_blank" rel="noreferrer" aria-label={t('common.openRelease')} title={t('common.openRelease')}>
          <Icon name="external" size={15} />
        </a>
      ) : null}
    </div>
  );
}

export function RunResultPanel({ run, onOpen }) {
  if (!run) return null;
  const failed = run.status === 'failed';
  const dryRun = run.status === 'dry-run';
  return (
    <Card
      className="mcp-card--accent"
      title={dryRun ? t('release.resultPreflight') : failed ? t('release.resultFailed') : t('release.resultComplete')}
      icon={failed ? 'alert' : dryRun ? 'shield' : 'check'}
      actions={
        <>
          <StatusBadge status={run.status} label={statusLabel(run.status)} />
          <Btn variant="ghost" size="sm" icon="external" onClick={() => onOpen(run)}>
            {t('release.openDetails')}
          </Btn>
        </>
      }
    >
      <div className="mcp-stack">
        <p className="mcp-note" style={{ marginTop: -4 }}>
          {t('release.resultSub', {
            name: run.release?.name || t('release.untitled'),
            version: run.release?.version || '?',
            files: tp('common.fileCount', (run.artifacts || []).length),
            targets: tp('common.targetCount', (run.results || []).length),
            duration: formatDuration(run.createdAt, run.finishedAt),
          })}
        </p>
        <div className="mcp-list">
          {(run.results || []).map((result) => (
            <TargetResultRow result={result} key={result.platform} />
          ))}
        </div>
        {(run.artifacts || []).length ? (
          <div className="mcp-chipset">
            {run.artifacts.map((artifact) => (
              <span className={`mcp-chip mcp-chip--xs ${artifact.primary ? 'is-on' : ''}`} key={artifact.id} title={artifact.filename}>
                {artifact.filename}
              </span>
            ))}
          </div>
        ) : null}
        <details>
          <summary className="mcp-small mcp-muted" style={{ cursor: 'pointer' }}>
            {t('release.runLog')} · {t('release.logLines', { count: (run.logs || []).length })}
          </summary>
          <div className="mcp-mt8">
            <ConsoleLog logs={run.logs || []} />
          </div>
        </details>
      </div>
    </Card>
  );
}

export function RunDetailModal({ run, onClose }) {
  const [copied, setCopied] = React.useState('');
  if (!run) return null;
  const dryRun = Boolean(run.dryRun);
  const copyLogs = async () => {
    const text = (run.logs || []).map((log) => `[${log.at}] ${String(log.level).toUpperCase()} ${log.message}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(t('runs.logCopied'));
      setTimeout(() => setCopied(''), 2000);
    } catch {
      setCopied(t('runs.logCopyFailed'));
    }
  };
  return (
    <Modal
      wide
      title={t('runs.detailTitle')}
      subtitle={`${formatDate(run.createdAt)} · ${run.id}`}
      onClose={onClose}
      footer={
        <Btn variant="ghost" onClick={onClose}>
          {t('common.close')}
        </Btn>
      }
    >
      <div className="mcp-grid3">
        {[
          [t('runs.release'), run.release?.name || '—'],
          [t('runs.version'), run.release?.version || '—'],
          [t('runs.duration'), formatDuration(run.createdAt, run.finishedAt)],
          [t('runs.mode'), dryRun ? t('runs.dryRun') : t('runs.live')],
          [t('runs.when'), formatDate(run.createdAt)],
          [t('runs.targets'), (run.targets || []).map((target) => t(`platform.${target.platform}.label`)).join(', ') || '—'],
        ].map(([label, value]) => (
          <div className="mcp-stat" key={label} style={{ padding: '7px 9px' }}>
            <div className="mcp-stat__label">{label}</div>
            <div className="mcp-small mcp-break" style={{ fontWeight: 500, marginTop: 2 }}>
              {value}
            </div>
          </div>
        ))}
      </div>

      <div>
        <h4 className="mcp-modal__section-title">{t('runs.targetResults')}</h4>
        {(run.results || []).length ? (
          <div className="mcp-list">
            {run.results.map((result) => (
              <TargetResultRow result={result} key={result.platform} />
            ))}
          </div>
        ) : (
          <p className="mcp-note">{t('runs.noResults')}</p>
        )}
      </div>

      <div>
        <h4 className="mcp-modal__section-title">{t('runs.artifacts')}</h4>
        {(run.artifacts || []).length ? (
          <div className="mcp-chipset">
            {run.artifacts.map((artifact) => (
              <span className={`mcp-chip mcp-chip--xs ${artifact.primary ? 'is-on' : ''}`} key={artifact.id} title={artifact.filename}>
                {artifact.filename}
                <span className="mcp-faint mcp-mono">{(artifact.hashes?.sha256 || '').slice(0, 8)}</span>
              </span>
            ))}
          </div>
        ) : (
          <p className="mcp-note">{t('runs.noArtifacts')}</p>
        )}
      </div>

      <div>
        <div className="mcp-row mcp-row--between" style={{ marginBottom: 5 }}>
          <h4 className="mcp-modal__section-title" style={{ margin: 0 }}>
            {t('runs.console')}
          </h4>
          <Btn variant="ghost" size="sm" icon="copy" onClick={copyLogs}>
            {t('runs.copyLog')}
          </Btn>
        </div>
        <ConsoleLog logs={run.logs || []} />
        {copied ? (
          <p className="mcp-note mcp-mt4" role="status">
            {copied}
          </p>
        ) : null}
      </div>

      <div className="mcp-row mcp-small mcp-muted">
        <span className="mcp-mono mcp-break">{run.id}</span>
        <span aria-hidden="true">·</span>
        <StatusBadge status={run.status} label={statusLabel(run.status)} />
        {dryRun ? <Badge tone="info">{t('runs.dryRun')}</Badge> : null}
      </div>
    </Modal>
  );
}
