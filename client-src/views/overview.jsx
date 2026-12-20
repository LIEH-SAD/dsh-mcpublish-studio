import * as React from 'react';
import { formatBytes, formatNumber, statusLabel, t, timeAgo, tp } from '../i18n.js';
import { PLATFORM_META, selectedArtifacts } from '../store.js';
import { Badge, Btn, Card, Empty, Icon, PlatformMark, StatusBadge } from '../ui.jsx';

const TARGET_ORDER = ['modrinth', 'curseforge', 'github', 'hangar'];

function greetingKey() {
  const hour = new Date().getHours();
  if (hour < 5) return 'dashboard.greetingLate';
  if (hour < 12) return 'dashboard.greetingMorning';
  if (hour < 18) return 'dashboard.greetingAfternoon';
  return 'dashboard.greetingEvening';
}

export function OverviewView({ app }) {
  const { server, draft, tokens, setTab, openRunDetail } = app;
  const artifacts = server.artifacts || [];
  const projects = server.projects || [];
  const runs = server.runs || [];
  const envTokens = server.envTokens || {};
  const storedTokens = server.storedTokens || {};

  const totalBytes = artifacts.reduce((sum, artifact) => sum + (artifact.size || 0), 0);
  const platformLinks = projects.reduce(
    (sum, project) => sum + [project.modrinthId, project.curseforgeId, project.githubRepo, project.hangarSlug].filter(Boolean).length,
    0,
  );
  const successfulRuns = runs.filter((run) => run.status === 'success').length;
  const shipped = runs.reduce(
    (sum, run) => sum + (run.results || []).reduce((inner, result) => inner + (result.files || []).filter((file) => file.status === 'success').length, 0),
    0,
  );

  const stats = [
    { label: t('dashboard.stats.artifacts'), value: artifacts.length, icon: 'artifacts', foot: t('dashboard.stats.artifactsFoot', { size: formatBytes(totalBytes) }) },
    { label: t('dashboard.stats.projects'), value: projects.length, icon: 'projects', foot: tp('dashboard.stats.projectsFoot', platformLinks) },
    { label: t('dashboard.stats.successfulRuns'), value: successfulRuns, icon: 'bolt', foot: tp('dashboard.stats.runsFoot', runs.length) },
    { label: t('dashboard.stats.filesShipped'), value: shipped, icon: 'globe', foot: t('dashboard.stats.shippedFoot') },
  ];

  const steps = [
    { label: t('dashboard.stepUpload'), done: artifacts.length > 0 },
    { label: t('dashboard.stepConfigure'), done: Object.values(draft.targets).some((target) => target.enabled) },
    { label: t('dashboard.stepDryRun'), done: runs.some((run) => run.dryRun) },
    { label: t('dashboard.stepPublish'), done: runs.some((run) => !run.dryRun && run.status !== 'failed') },
  ];
  const doneCount = steps.filter((step) => step.done).length;

  return (
    <div className="mcp-view">
      <section className="mcp-card mcp-card--accent">
        <div style={{ padding: '14px 14px 13px' }}>
          <div className="mcp-overline" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <Icon name="shield" size={12} />
            {t('dashboard.badge')}
          </div>
          <div className="mcp-small mcp-muted" style={{ marginTop: 6 }}>
            {t(greetingKey())}
          </div>
          <h3 style={{ margin: '1px 0 4px', fontSize: 17, lineHeight: 1.4, fontWeight: 600 }}>
            {runs.length ? t('dashboard.titleReturning') : t('dashboard.titleEmpty')}
          </h3>
          <p className="mcp-small mcp-muted" style={{ margin: 0, lineHeight: 1.6 }}>
            {t('dashboard.subtitle')}
          </p>
          <div className="mcp-row mcp-mt12">
            <Btn variant="primary" icon="release" onClick={() => setTab('release')}>
              {t('dashboard.compose')}
            </Btn>
            <Btn variant="secondary" icon="artifacts" onClick={() => setTab('artifacts')}>
              {t('dashboard.browse')}
            </Btn>
          </div>
        </div>
      </section>

      <div className="mcp-stat-grid">
        {stats.map((stat) => (
          <div className="mcp-stat" key={stat.label}>
            <div className="mcp-stat__label">
              <span>{stat.label}</span>
              <Icon name={stat.icon} size={14} />
            </div>
            <div className="mcp-stat__value">{formatNumber(stat.value)}</div>
            <div className="mcp-stat__foot" title={stat.foot}>
              {stat.foot}
            </div>
          </div>
        ))}
      </div>

      <Card
        title={t('dashboard.recentTitle')}
        icon="history"
        actions={
          <Btn variant="ghost" size="sm" icon="arrowRight" onClick={() => setTab('runs')}>
            {t('dashboard.allRuns')}
          </Btn>
        }
      >
        {runs.length ? (
          <div className="mcp-list">
            {runs.slice(0, 5).map((run) => (
              <button type="button" className="mcp-list-row mcp-list-row--btn" key={run.id} onClick={() => openRunDetail(run)}>
                <span className={`mcp-dot ${run.status === 'failed' ? 'is-off' : 'is-on'}`} aria-hidden="true" />
                <span className="mcp-list-row__main">
                  <span className="mcp-list-row__title" style={{ display: 'block' }}>
                    {run.release?.name || t('release.untitled')} <span className="mcp-muted">v{run.release?.version || '?'}</span>
                  </span>
                  <span className="mcp-list-row__meta">
                    <span>{tp('common.targetCount', (run.results || []).length)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{tp('common.fileCount', (run.artifacts || []).length)}</span>
                  </span>
                </span>
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3, flex: 'none' }}>
                  <StatusBadge status={run.status} label={run.dryRun ? t('status.dryRun') : statusLabel(run.status)} />
                  <span className="mcp-tiny mcp-muted">{timeAgo(run.createdAt)}</span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <Empty
            icon="release"
            title={t('dashboard.noRuns')}
            action={
              <Btn variant="secondary" size="sm" icon="release" onClick={() => setTab('release')}>
                {t('dashboard.compose')}
              </Btn>
            }
          />
        )}
      </Card>

      <Card
        title={t('dashboard.readinessTitle')}
        icon="key"
        actions={
          <Btn variant="ghost" size="sm" icon="arrowRight" onClick={() => setTab('settings')}>
            {t('dashboard.configure')}
          </Btn>
        }
      >
        <div className="mcp-list">
          {TARGET_ORDER.map((platform) => {
            const hasEnv = Boolean(envTokens[platform]);
            const hasLocal = Boolean(tokens[platform]);
            const hasHost = Boolean(storedTokens[platform]);
            const ready = hasEnv || hasLocal || hasHost;
            return (
              <button type="button" className="mcp-list-row mcp-list-row--btn" key={platform} onClick={() => setTab('settings')}>
                <PlatformMark platform={platform} />
                <span className="mcp-list-row__main">
                  <span className="mcp-list-row__title" style={{ display: 'block' }}>
                    {t(`platform.${platform}.label`)}
                  </span>
                  <span className="mcp-list-row__meta">
                    {ready
                      ? t(hasEnv ? 'dashboard.envToken' : hasLocal ? 'dashboard.browserToken' : 'dsh.hostToken')
                      : t('dashboard.noCredentials')}
                  </span>
                </span>
                <Badge tone={ready ? 'success' : 'idle'}>{ready ? t('common.ready') : t('common.setup')}</Badge>
              </button>
            );
          })}
        </div>
      </Card>

      <Card title={t('dashboard.onboardingTitle')} icon="shield">
        <h4 style={{ margin: '0 0 3px', fontSize: 13.5, fontWeight: 600 }}>
          {doneCount === steps.length ? t('dashboard.allSet') : t('dashboard.checklistTitle')}
        </h4>
        <p className="mcp-note">{t('dashboard.checklistText')}</p>
        <div className="mcp-stack mcp-stack--tight mcp-mt8">
          {steps.map((step, index) => (
            <div className={`mcp-checkrow ${step.done ? 'is-done' : ''}`} key={step.label}>
              <Icon name={step.done ? 'check' : 'info'} size={14} />
              <span>{step.label}</span>
              <span className="mcp-checkrow__detail">{index + 1} / {steps.length}</span>
            </div>
          ))}
        </div>
        <Btn variant="secondary" icon="release" block className="mcp-mt12" onClick={() => setTab('release')}>
          {t('dashboard.startComposing')}
        </Btn>
      </Card>
    </div>
  );
}
