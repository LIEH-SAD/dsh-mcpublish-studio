import * as React from 'react';
import { api } from '../api.js';
import { t, timeAgo } from '../i18n.js';
import { applyProject } from '../store.js';
import { Badge, Btn, Card, Empty, Field, IconBtn, Input, Modal, PlatformMark, Tag, Textarea } from '../ui.jsx';

const PLATFORM_FIELDS = [
  ['modrinthId', 'modrinth', 'Modrinth'],
  ['curseforgeId', 'curseforge', 'CurseForge'],
  ['githubRepo', 'github', 'GitHub'],
  ['hangarSlug', 'hangar', 'Hangar'],
];

function projectFormState(project) {
  return {
    name: project?.name || '',
    description: project?.description || '',
    modrinthId: project?.modrinthId || '',
    curseforgeId: project?.curseforgeId || '',
    githubRepo: project?.githubRepo || '',
    hangarSlug: project?.hangarSlug || '',
    defaultLoaders: (project?.defaultLoaders || []).join(', '),
    defaultGameVersions: (project?.defaultGameVersions || []).join(', '),
  };
}

function ProjectEditor({ app, project, onClose }) {
  const [form, setForm] = React.useState(() => projectFormState(project));
  const [saving, setSaving] = React.useState(false);
  const baseline = React.useRef(JSON.stringify(projectFormState(project)));
  const dirty = JSON.stringify(form) !== baseline.current;
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const requestClose = async () => {
    if (saving) return;
    if (!dirty) {
      onClose();
      return;
    }
    const discard = await app.confirm({
      title: t('dsh.discardTitle'),
      message: t('dsh.discardBody'),
      confirmLabel: t('dsh.discardConfirm'),
      danger: true,
    });
    if (discard) onClose();
  };

  const submit = async (event) => {
    event?.preventDefault?.();
    const name = form.name.trim();
    if (!name) {
      app.notify(t('projects.nameRequired'), '', 'error');
      document.getElementById('mcp-project-name')?.focus();
      return;
    }
    const split = (value) =>
      String(value || '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
    const payload = {
      ...(project?.id ? { id: project.id } : {}),
      name,
      description: form.description.trim(),
      modrinthId: form.modrinthId.trim(),
      curseforgeId: form.curseforgeId.trim(),
      githubRepo: form.githubRepo.trim(),
      hangarSlug: form.hangarSlug.trim(),
      defaultLoaders: split(form.defaultLoaders),
      defaultGameVersions: split(form.defaultGameVersions),
    };
    setSaving(true);
    try {
      const response = await api.saveProject(payload);
      await app.refresh();
      app.notify(project ? t('projects.updated') : t('projects.created'), response.project?.name || name, 'success');
      onClose();
    } catch (error) {
      app.notify(t('projects.saveFailed'), error.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={project ? t('projects.editTitle') : t('projects.newTitle')}
      subtitle={t('projects.subtitleForm')}
      onClose={requestClose}
      footer={
        <>
          <Btn variant="ghost" onClick={requestClose} disabled={saving}>
            {t('common.cancel')}
          </Btn>
          <Btn variant="primary" icon="check" onClick={submit} disabled={saving}>
            {project ? t('common.saveChanges') : t('projects.create')}
          </Btn>
        </>
      }
    >
      <form onSubmit={submit} className="mcp-stack">
        <Field label={t('projects.name')} required htmlFor="mcp-project-name">
          <Input
            id="mcp-project-name"
            value={form.name}
            onChange={set('name')}
            autoFocus
            autoComplete="off"
            maxLength={120}
          />
        </Field>
        <Field label={t('projects.description')} htmlFor="mcp-project-description">
          <Textarea
            id="mcp-project-description"
            value={form.description}
            onChange={set('description')}
            style={{ minHeight: 68 }}
            maxLength={2000}
          />
        </Field>
        <div className="mcp-grid2">
          <Field label={t('projects.modrinth')} htmlFor="mcp-project-modrinth">
            <Input id="mcp-project-modrinth" mono value={form.modrinthId} onChange={set('modrinthId')} autoComplete="off" placeholder="slug / project ID" />
          </Field>
          <Field label={t('projects.curseforge')} htmlFor="mcp-project-curseforge">
            <Input id="mcp-project-curseforge" mono value={form.curseforgeId} onChange={set('curseforgeId')} autoComplete="off" placeholder="123456" />
          </Field>
          <Field label={t('projects.github')} htmlFor="mcp-project-github">
            <Input id="mcp-project-github" mono value={form.githubRepo} onChange={set('githubRepo')} autoComplete="off" placeholder="owner/repo" />
          </Field>
          <Field label={t('projects.hangar')} htmlFor="mcp-project-hangar">
            <Input id="mcp-project-hangar" mono value={form.hangarSlug} onChange={set('hangarSlug')} autoComplete="off" placeholder="Author/Project" />
          </Field>
        </div>
        <div className="mcp-grid2">
          <Field label={t('projects.loaders')} hint={t('projects.commaSeparated')} htmlFor="mcp-project-loaders">
            <Input id="mcp-project-loaders" mono value={form.defaultLoaders} onChange={set('defaultLoaders')} autoComplete="off" placeholder="fabric, neoforge" />
          </Field>
          <Field label={t('projects.versions')} hint={t('projects.commaSeparated')} htmlFor="mcp-project-versions">
            <Input id="mcp-project-versions" mono value={form.defaultGameVersions} onChange={set('defaultGameVersions')} autoComplete="off" placeholder="1.21.1, 1.20.1" />
          </Field>
        </div>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Modal>
  );
}

export function ProjectsView({ app }) {
  const projects = app.server.projects || [];
  const [editing, setEditing] = React.useState(null);

  const remove = async (project) => {
    const ok = await app.confirm({
      title: t('projects.deleteTitle'),
      message: t('projects.deleteBody', { name: project.name }),
      confirmLabel: t('projects.deleteConfirm'),
      danger: true,
    });
    if (!ok) return;
    try {
      await api.deleteProject(project.id);
      if (app.draft.projectId === project.id) app.setDraft((current) => ({ ...current, projectId: null }));
      await app.refresh();
      app.notify(t('projects.deleted'), project.name, 'info');
    } catch (error) {
      app.notify(t('projects.deleteFailed'), error.message, 'error');
    }
  };

  const compose = (project) => {
    app.setDraft((current) => applyProject(current, project));
    app.setTab('release');
    app.notify(t('release.projectLoaded'), t('release.projectLoadedBody', { name: project.name }), 'info');
  };

  return (
    <div className="mcp-view">
      <div className="mcp-row mcp-row--between">
        <div>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>{t('projects.title')}</h3>
          <p className="mcp-sub">{t('projects.subtitle')}</p>
        </div>
        <Btn variant="primary" icon="plus" onClick={() => setEditing({})}>
          {t('projects.newProject')}
        </Btn>
      </div>

      {projects.length ? (
        <div className="mcp-stack">
          {projects.map((project) => {
            const defaults = [];
            if (project.defaultLoaders?.length) defaults.push(project.defaultLoaders.join(' / '));
            if (project.defaultGameVersions?.length) defaults.push(project.defaultGameVersions.slice(0, 3).join(', '));
            const platforms = PLATFORM_FIELDS.filter(([key]) => project[key]);
            return (
              <article className="mcp-card" key={project.id}>
                <div className="mcp-card__body" style={{ paddingTop: 12 }}>
                  <div className="mcp-row mcp-row--top mcp-row--nowrap">
                    <div className="mcp-avatar" aria-hidden="true" style={{ width: 34, height: 34, borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, background: 'color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent)', color: 'var(--dsw-alias-brand-primary)', flex: 'none' }}>
                      {(project.name || '?').slice(0, 1).toUpperCase()}
                    </div>
                    <div className="mcp-grow">
                      <h4 className="mcp-truncate" style={{ margin: 0, fontSize: 13.5, fontWeight: 600 }} title={project.name}>
                        {project.name}
                      </h4>
                      <div className="mcp-tiny mcp-muted mcp-mono mcp-truncate">{project.slug || ''}</div>
                    </div>
                    <div className="mcp-row mcp-row--nowrap" style={{ gap: 0, flex: 'none' }}>
                      <IconBtn icon="edit" label={t('common.edit')} onClick={() => setEditing(project)} />
                      <IconBtn icon="trash" variant="danger" label={t('common.delete')} onClick={() => remove(project)} />
                    </div>
                  </div>
                  <p className="mcp-small mcp-muted" style={{ margin: '8px 0 7px', lineHeight: 1.55, overflowWrap: 'anywhere' }}>
                    {project.description || t('projects.noDescription')}
                  </p>
                  <div className="mcp-chipset">
                    {platforms.length ? (
                      platforms.map(([, platform, label]) => (
                        <span className="mcp-chip mcp-chip--xs is-accent" key={platform}>
                          {label}
                        </span>
                      ))
                    ) : (
                      <Badge tone="idle">{t('projects.noPlatforms')}</Badge>
                    )}
                    {defaults.length ? <Tag title={defaults.join(' · ')}>{defaults.join(' · ')}</Tag> : <Tag>{t('projects.noDefaults')}</Tag>}
                  </div>
                  <div className="mcp-row mcp-row--between mcp-mt8">
                    <span className="mcp-tiny mcp-muted">{timeAgo(project.updatedAt || project.createdAt)}</span>
                    <div className="mcp-row mcp-row--nowrap">
                      <Btn variant="ghost" size="sm" icon="edit" onClick={() => setEditing(project)}>
                        {t('common.edit')}
                      </Btn>
                      <Btn variant="accent" size="sm" icon="release" onClick={() => compose(project)}>
                        {t('projects.compose')}
                      </Btn>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <Card>
          <Empty
            icon="projects"
            title={t('projects.emptyTitle')}
            text={t('projects.emptyText')}
            action={
              <Btn variant="primary" icon="plus" onClick={() => setEditing({})}>
                {t('projects.emptyAction')}
              </Btn>
            }
          />
        </Card>
      )}

      {editing ? <ProjectEditor app={app} project={editing.id ? editing : null} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}
