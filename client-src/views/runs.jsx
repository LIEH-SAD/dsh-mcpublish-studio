import * as React from 'react';
import { api } from '../api.js';
import { formatDuration, statusLabel, t, timeAgo, tp } from '../i18n.js';
import { PLATFORM_META } from '../store.js';
import { Btn, Card, Chip, Empty, Icon, IconBtn, PlatformMark, StatusBadge } from '../ui.jsx';

const FILTERS = [
  ['all', 'runs.filters.all'],
  ['success', 'runs.filters.success'],
  ['partial', 'runs.filters.partial'],
  ['failed', 'runs.filters.failed'],
  ['dry-run', 'runs.filters.dryRun'],
];

export function RunsView({ app }) {
  const runs = app.server.runs || [];
  const [filter, setFilter] = React.useState('all');
  const filtered = filter === 'all' ? runs : runs.filter((run) => run.status === filter);
  const live = runs.filter((run) => !run.dryRun).length;

  const remove = async (run) => {
    const ok = await app.confirm({
      title: t('runs.deleteTitle'),
      message: t('runs.deleteBody', { name: run.release?.name || t('release.untitled'), version: run.release?.version || '?' }),
      confirmLabel: t('runs.deleteConfirm'),
      danger: true,
    });
    if (!ok) return;
    try {
      await api.deleteRun(run.id);
      if (app.lastRun?.id === run.id) app.setLastRun(null);
      await app.refresh();
      app.notify(t('runs.deleted'), '', 'info');
    } catch (error) {
      app.notify(t('runs.deleteFailed'), error.message, 'error');
    }
  };

  return (
    <div className="mcp-view">
      <div className="mcp-row mcp-row--between">
        <div style={{ minWidth: 0 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>{t('runs.title')}</h3>
          <p className="mcp-sub">{tp('runs.subtitle', runs.length, { live })}</p>
        </div>
        <Btn variant="primary" icon="release" onClick={() => app.setTab('release')}>
          {t('runs.noRunsAction')}
        </Btn>
      </div>

      <div className="mcp-row mcp-row--between">
        <div className="mcp-chipset" role="group" aria-label={t('runs.title')}>
          {FILTERS.map(([value, key]) => {
            const count = value === 'all' ? runs.length : runs.filter((run) => run.status === value).length;
            return (
              <Chip key={value} selected={filter === value} onClick={() => setFilter(value)}>
                {t(key)}
                <span className="mcp-faint">{count}</span>
              </Chip>
            );
          })}
        </div>
        <span className="mcp-tiny mcp-muted">{t('runs.shown', { count: filtered.length })}</span>
      </div>

      {!runs.length ? (
        <Card>
          <Empty
            icon="history"
            title={t('runs.noRunsTitle')}
            text={t('runs.noRunsText')}
            action={
              <Btn variant="primary" icon="release" onClick={() => app.setTab('release')}>
                {t('runs.noRunsAction')}
              </Btn>
            }
          />
        </Card>
      ) : !filtered.length ? (
        <Card>
          <Empty
            icon="search"
            title={t('runs.noFilteredTitle', { filter: t(FILTERS.find(([value]) => value === filter)?.[1] || 'runs.filters.all') })}
            text={t('runs.noFilteredText')}
          />
        </Card>
      ) : (
        <div className="mcp-stack">
          {filtered.map((run) => {
            const results = new Map((run.results || []).map((result) => [result.platform, result]));
            return (
              <article
                className="mcp-card"
                key={run.id}
                role="button"
                tabIndex={0}
                style={{ cursor: 'pointer' }}
                onClick={() => app.openRunDetail(run)}
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget) return;
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    app.openRunDetail(run);
                  }
                }}
                aria-label={`${run.release?.name || t('release.untitled')} v${run.release?.version || '?'}`}
              >
                <div className="mcp-card__body" style={{ paddingTop: 11 }}>
                  <div className="mcp-row mcp-row--between">
                    <span className="mcp-row mcp-row--nowrap">
                      <StatusBadge status={run.status} label={run.dryRun ? t('status.dryRun') : statusLabel(run.status)} />
                      <span className="mcp-summary-version">v{run.release?.version || '?'}</span>
                    </span>
                    <span className="mcp-tiny mcp-muted">{timeAgo(run.createdAt)}</span>
                  </div>
                  <div className="mcp-truncate" style={{ fontSize: 13, fontWeight: 600, marginTop: 6 }} title={run.release?.name || ''}>
                    {run.release?.name || t('release.untitled')}
                  </div>
                  <div className="mcp-row mcp-row--between mcp-mt8">
                    <div className="mcp-row" style={{ gap: 4 }}>
                      {(run.targets || []).map((target) => {
                        const result = results.get(target.platform);
                        return (
                          <span
                            key={target.platform}
                            title={`${t(`platform.${target.platform}.label`)}: ${statusLabel(result?.status || 'skipped')}`}
                            style={{ display: 'inline-flex', opacity: result && result.status !== 'failed' ? 1 : 0.72 }}
                          >
                            <PlatformMark platform={target.platform} />
                          </span>
                        );
                      })}
                    </div>
                    <span className="mcp-tiny mcp-muted mcp-mono">
                      {tp('common.artifactCount', (run.artifacts || []).length)} · {formatDuration(run.createdAt, run.finishedAt)}
                    </span>
                  </div>
                  <div className="mcp-row mcp-row--between mcp-mt8" onClick={(event) => event.stopPropagation()}>
                    <span className="mcp-tiny mcp-muted mcp-mono mcp-truncate" style={{ maxWidth: 190 }}>
                      {run.id}
                    </span>
                    <span className="mcp-row mcp-row--nowrap">
                      <Btn variant="ghost" size="sm" icon="eye" onClick={() => app.openRunDetail(run)}>
                        {t('runs.viewRun')}
                      </Btn>
                      <IconBtn icon="trash" variant="danger" label={t('runs.deleteRun')} onClick={() => remove(run)} />
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
