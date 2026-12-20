import * as React from 'react';
import { formatBytes, statusLabel, t, timeAgo, tp } from '../i18n.js';
import {
  ALL_LOADERS,
  COMMON_VERSIONS,
  DEPENDENCY_TYPES,
  LOADER_LABELS,
  PLATFORM_META,
  TARGET_DOCS,
  TARGET_ORDER,
  applyProject,
  primaryArtifact,
  selectedArtifacts,
  tokenOptional,
} from '../store.js';
import {
  Badge,
  Btn,
  Card,
  Chip,
  Empty,
  Field,
  Icon,
  IconBtn,
  Input,
  Modal,
  PasswordInput,
  PlatformMark,
  Select,
  Spinner,
  Switch,
  Tag,
  TagInput,
  Textarea,
} from '../ui.jsx';
import { RunResultPanel, StatusBadge } from '../shared.jsx';

/* ------------------------------------------------------------------ */
/* Markdown preview (small, dependency-free)                          */
/* ------------------------------------------------------------------ */

function renderInline(text) {
  const nodes = [];
  const re = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\((https?:\/\/[^\s)]+)\)|\*[^*\n]+\*)/g;
  let last = 0;
  let match;
  let index = 0;
  while ((match = re.exec(text))) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    const key = `i${index++}`;
    if (token.startsWith('**')) nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    else if (token.startsWith('`')) nodes.push(<code key={key}>{token.slice(1, -1)}</code>);
    else if (token.startsWith('[')) {
      const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(token);
      nodes.push(
        <a key={key} href={link[2]} target="_blank" rel="noreferrer">
          {link[1]}
        </a>,
      );
    } else nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    last = match.index + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

function Markdown({ source }) {
  const text = String(source ?? '').replace(/\r\n/g, '\n');
  if (!text.trim()) return <p className="mcp-note">{t('release.previewEmpty')}</p>;
  const lines = text.split('\n');
  const out = [];
  let paragraph = [];
  let list = [];
  let code = [];
  let inCode = false;
  let key = 0;
  const flushParagraph = () => {
    if (!paragraph.length) return;
    out.push(
      <p key={`p${key++}`}>
        {paragraph.map((line, i) => (
          <React.Fragment key={i}>
            {i ? <br /> : null}
            {renderInline(line)}
          </React.Fragment>
        ))}
      </p>,
    );
    paragraph = [];
  };
  const flushList = () => {
    if (!list.length) return;
    out.push(
      <ul key={`u${key++}`}>
        {list.map((item, i) => (
          <li key={i}>{renderInline(item)}</li>
        ))}
      </ul>,
    );
    list = [];
  };
  const flushCode = () => {
    if (!code.length) return;
    out.push(
      <pre key={`c${key++}`}>
        <code>{code.join('\n')}</code>
      </pre>,
    );
    code = [];
  };
  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      if (inCode) {
        flushCode();
        inCode = false;
      } else {
        flushParagraph();
        flushList();
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      code.push(line);
      continue;
    }
    if (!line.trim()) {
      flushParagraph();
      flushList();
      continue;
    }
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    if (heading) {
      flushParagraph();
      flushList();
      const level = heading[1].length;
      const Heading = `h${level}`;
      out.push(<Heading key={`h${key++}`}>{renderInline(heading[2])}</Heading>);
      continue;
    }
    const item = /^\s*[-*]\s+(.+)$/.exec(line);
    if (item) {
      flushParagraph();
      list.push(item[1]);
      continue;
    }
    const quote = /^>\s?(.*)$/.exec(line);
    if (quote) {
      flushParagraph();
      flushList();
      out.push(<blockquote key={`q${key++}`}>{renderInline(quote[1])}</blockquote>);
      continue;
    }
    flushList();
    paragraph.push(line.trim());
  }
  flushParagraph();
  flushList();
  if (inCode) flushCode();
  return <div className="mcp-md">{out}</div>;
}

/* ------------------------------------------------------------------ */
/* Release view                                                        */
/* ------------------------------------------------------------------ */

function updateTarget(app, platform, patch) {
  app.setDraft((current) => ({
    ...current,
    targets: { ...current.targets, [platform]: { ...current.targets[platform], ...patch } },
  }));
}

function UploadRows({ uploads }) {
  if (!uploads.length) return null;
  return (
    <div className="mcp-stack mcp-stack--tight mcp-mt8" aria-live="polite">
      {uploads.map((row) => (
        <div key={row.id}>
          <div className="mcp-row mcp-row--between mcp-small">
            <span className="mcp-row mcp-row--nowrap mcp-grow">
              <Spinner />
              <span className="mcp-truncate">{row.name}</span>
            </span>
            <span className="mcp-mono mcp-muted">{row.percent}%</span>
          </div>
          <div className="mcp-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={row.percent} aria-label={row.name}>
            <div className="mcp-progress__bar" style={{ width: `${row.percent}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function ArtifactsCard({ app }) {
  const { draft, server } = app;
  const [over, setOver] = React.useState(false);
  const [libraryOpen, setLibraryOpen] = React.useState(false);
  const inputRef = React.useRef(null);
  const artifacts = server.artifacts || [];
  const selected = selectedArtifacts(draft, artifacts);

  const remove = (id) => {
    app.setDraft((current) => {
      const artifactIds = current.artifactIds.filter((item) => item !== id);
      const primaryArtifactId = current.primaryArtifactId === id ? artifactIds[0] || null : current.primaryArtifactId;
      return { ...current, artifactIds, primaryArtifactId };
    });
  };

  return (
    <Card
      title={`01 · ${t('release.artifactsTitle')}`}
      icon="artifacts"
      actions={
        <>
          <Btn variant="ghost" size="sm" icon="artifacts" onClick={() => setLibraryOpen(true)}>
            {t('release.library')}
          </Btn>
          <Btn variant="secondary" size="sm" icon="plus" onClick={() => inputRef.current?.click()}>
            {t('release.addFile')}
          </Btn>
        </>
      }
    >
      <div
        className={`mcp-dropzone ${over ? 'is-over' : ''}`}
        role="button"
        tabIndex={0}
        aria-label={t('release.addFile')}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          if (event.dataTransfer?.files?.length) app.uploadFiles(event.dataTransfer.files, { adopt: true });
        }}
      >
        <div className="mcp-dropzone__icon">
          <Icon name="upload" size={17} />
        </div>
        <div className="mcp-grow">
          <div className="mcp-dropzone__title">{t('release.dropTitle', { browse: t('release.dropBrowse') })}</div>
          <div className="mcp-dropzone__sub">{t('release.dropSubtitle', { size: formatBytes(server.app?.maxUpload || 0) })}</div>
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".jar,.zip,.litedot,application/java-archive"
        hidden
        onChange={(event) => {
          const files = [...(event.target.files || [])];
          event.target.value = '';
          if (files.length) app.uploadFiles(files, { adopt: true });
        }}
      />
      <UploadRows uploads={app.uploads} />

      {selected.length ? (
        <div className="mcp-mt8">
          {selected.map((artifact) => {
            const metadata = artifact.metadata || {};
            const isPrimary = draft.primaryArtifactId === artifact.id || (selected.length === 1 && !draft.primaryArtifactId);
            return (
              <div className="mcp-artifact-row" key={artifact.id}>
                <span className="mcp-fileicon" aria-hidden="true">
                  JAR
                </span>
                <div className="mcp-artifact-row__main">
                  <div className="mcp-artifact-row__name" title={artifact.filename}>
                    {artifact.filename}
                  </div>
                  <div className="mcp-artifact-row__meta">
                    <span>{formatBytes(artifact.size)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="mcp-truncate" style={{ maxWidth: 120 }} title={artifact.hashes?.sha256 || ''}>
                      {(artifact.hashes?.sha256 || '').slice(0, 12)}…
                    </span>
                    {(metadata.loaders || []).slice(0, 2).map((loader) => (
                      <Tag accent key={loader}>
                        {loader}
                      </Tag>
                    ))}
                    {metadata.version ? <Tag>v{metadata.version}</Tag> : null}
                  </div>
                </div>
                <div className="mcp-row mcp-row--nowrap" style={{ gap: 2, flex: 'none' }}>
                  <button
                    type="button"
                    className={`mcp-radio ${isPrimary ? 'is-on' : ''}`}
                    aria-pressed={isPrimary ? 'true' : 'false'}
                    title={isPrimary ? t('common.primary') : t('common.makePrimary')}
                    onClick={() => app.setDraft((current) => ({ ...current, primaryArtifactId: artifact.id }))}
                  >
                    <span className="mcp-radio__dot" aria-hidden="true" />
                    <span className="mcp-small">{isPrimary ? t('common.primary') : t('common.makePrimary')}</span>
                  </button>
                  <IconBtn icon="close" label={t('release.removeArtifact', { name: artifact.filename })} onClick={() => remove(artifact.id)} />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="mcp-note mcp-mt8">{t('release.noArtifact')}</p>
      )}

      {libraryOpen ? (
        <Modal
          wide
          title={t('release.openLibrary')}
          subtitle={tp('release.librarySubtitle', artifacts.length)}
          onClose={() => setLibraryOpen(false)}
          footer={
            <Btn variant="ghost" onClick={() => setLibraryOpen(false)}>
              {t('common.close')}
            </Btn>
          }
        >
          {artifacts.length ? (
            <div className="mcp-list">
              {artifacts.map((artifact) => {
                const added = draft.artifactIds.includes(artifact.id);
                return (
                  <div className="mcp-artifact-row" key={artifact.id} style={{ borderTop: 'none' }}>
                    <span className="mcp-fileicon" aria-hidden="true">
                      JAR
                    </span>
                    <div className="mcp-artifact-row__main">
                      <div className="mcp-artifact-row__name">{artifact.filename}</div>
                      <div className="mcp-artifact-row__meta">
                        <span>{formatBytes(artifact.size)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{(artifact.metadata?.loaders || []).join(' / ') || t('common.unknown')}</span>
                        <span aria-hidden="true">·</span>
                        <span>{(artifact.metadata?.gameVersions || []).join(', ') || t('common.unknown')}</span>
                      </div>
                    </div>
                    <Btn
                      variant="secondary"
                      size="sm"
                      disabled={added}
                      onClick={() => {
                        app.useArtifact(artifact, { go: false });
                        setLibraryOpen(false);
                      }}
                    >
                      {added ? t('release.added') : t('common.add')}
                    </Btn>
                  </div>
                );
              })}
            </div>
          ) : (
            <Empty icon="artifacts" title={t('release.libraryEmpty')} text={t('release.libraryEmptyText')} />
          )}
        </Modal>
      ) : null}
    </Card>
  );
}

function DetailsCard({ app }) {
  const { draft } = app;
  const versionTypes = ['release', 'beta', 'alpha'];

  return (
    <Card title={`02 · ${t('release.detailsTitle')}`} icon="edit">
      <div className="mcp-stack">
        <Field label={t('release.releaseTitle')} htmlFor="mcp-release-name">
          <Input
            id="mcp-release-name"
            value={draft.name}
            onChange={(event) => app.setDraft((current) => ({ ...current, name: event.target.value }))}
            placeholder={t('release.releaseTitleHint')}
            autoComplete="off"
          />
        </Field>
        <div className="mcp-grid2">
          <Field label={t('release.version')} required htmlFor="mcp-release-version">
            <Input
              id="mcp-release-version"
              mono
              value={draft.version}
              onChange={(event) => app.setDraft((current) => ({ ...current, version: event.target.value }))}
              placeholder="1.0.0"
              autoComplete="off"
              spellCheck="false"
            />
          </Field>
          <Field label={t('release.channel')}>
            <div className="mcp-chipset" role="group" aria-label={t('release.channel')}>
              {versionTypes.map((type) => (
                <Chip
                  key={type}
                  selected={draft.versionType === type}
                  onClick={() => app.setDraft((current) => ({ ...current, versionType: type }))}
                >
                  {t(`channel.${type}`)}
                </Chip>
              ))}
            </div>
          </Field>
        </div>

        <Field label={`${t('release.gameVersions')} (${t('release.selectedCount', { count: draft.gameVersions.length })})`}>
          <TagInput
            values={draft.gameVersions}
            onChange={(values) => app.setDraft((current) => ({ ...current, gameVersions: values }))}
            placeholder={t('release.versionPlaceholder')}
            suggestions={COMMON_VERSIONS}
            addLabel={t('common.add')}
          />
        </Field>

        <Field label={`${t('release.loaders')} (${t('release.selectedCount', { count: draft.loaders.length })})`}>
          <div className="mcp-chipset" role="group" aria-label={t('release.loaders')}>
            {ALL_LOADERS.map((loader) => {
              const on = draft.loaders.includes(loader);
              return (
                <Chip
                  key={loader}
                  selected={on}
                  onClick={() =>
                    app.setDraft((current) => ({
                      ...current,
                      loaders: on ? current.loaders.filter((item) => item !== loader) : [...current.loaders, loader],
                    }))
                  }
                >
                  {LOADER_LABELS[loader] || loader}
                </Chip>
              );
            })}
          </div>
        </Field>

        <details>
          <summary className="mcp-small" style={{ cursor: 'pointer', fontWeight: 500 }}>
            {t('release.dependenciesOptions')}
            <span className="mcp-chip mcp-chip--xs" style={{ marginLeft: 6 }}>
              {tp('release.dependencyCount', draft.dependencies.length)}
            </span>
          </summary>
          <div className="mcp-stack mcp-mt8">
            <div className="mcp-row mcp-row--between">
              <span className="mcp-note">{t('release.dependenciesHint')}</span>
              <Btn
                variant="accent"
                size="sm"
                icon="plus"
                onClick={() =>
                  app.setDraft((current) => ({
                    ...current,
                    dependencies: [...current.dependencies, { projectId: '', versionId: '', type: 'required' }],
                  }))
                }
              >
                {t('release.addDependency')}
              </Btn>
            </div>
            {draft.dependencies.length ? (
              <div className="mcp-stack mcp-stack--tight">
                {draft.dependencies.map((dependency, index) => {
                  const patchDependency = (patch) =>
                    app.setDraft((current) => ({
                      ...current,
                      dependencies: current.dependencies.map((item, i) => (i === index ? { ...item, ...patch } : item)),
                    }));
                  return (
                    <div className="mcp-card mcp-card--plain" key={index} style={{ padding: 8 }}>
                      <div className="mcp-target__grid">
                        <Field label={t('release.projectId')}>
                          <Input
                            mono
                            value={dependency.projectId || ''}
                            onChange={(event) => patchDependency({ projectId: event.target.value })}
                            autoComplete="off"
                          />
                        </Field>
                        <Field label={t('release.versionIdOptional')}>
                          <Input
                            mono
                            value={dependency.versionId || ''}
                            onChange={(event) => patchDependency({ versionId: event.target.value })}
                            autoComplete="off"
                          />
                        </Field>
                        <Field label={t('release.dependencyType')}>
                          <Select
                            value={dependency.type || 'required'}
                            onChange={(event) => patchDependency({ type: event.target.value })}
                            options={DEPENDENCY_TYPES.map((type) => ({
                              value: type,
                              label: t(`release.dependency${type[0].toUpperCase()}${type.slice(1)}`),
                            }))}
                          />
                        </Field>
                        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-end' }}>
                          <IconBtn
                            icon="trash"
                            variant="danger"
                            label={t('common.remove')}
                            onClick={() =>
                              app.setDraft((current) => ({
                                ...current,
                                dependencies: current.dependencies.filter((_, i) => i !== index),
                              }))
                            }
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}
            <label className="mcp-check">
              <input
                type="checkbox"
                checked={Boolean(draft.featured)}
                onChange={(event) => app.setDraft((current) => ({ ...current, featured: event.target.checked }))}
              />
              {t('release.featured')}
            </label>
          </div>
        </details>
      </div>
    </Card>
  );
}

function TokenField({ app, platform, hintKey }) {
  const envName = PLATFORM_META[platform]?.tokenEnv;
  const hasEnv = Boolean(app.server.envTokens?.[platform]);
  return (
    <Field label={t('token.access')} hint={hasEnv ? t('token.envHint', { name: envName }) : t(hintKey)}>
      <PasswordInput
        value={app.tokens[platform] || ''}
        onChange={(value) => app.setTokens((current) => ({ ...current, [platform]: value }))}
        placeholder={hasEnv ? t('token.placeholderEnv') : t('token.placeholderLocal')}
        label={`${t(`platform.${platform}.label`)} ${t('token.access')}`}
      />
    </Field>
  );
}

function TargetFields({ app, platform }) {
  const { draft } = app;
  const target = draft.targets[platform];
  const patch = (value) => updateTarget(app, platform, value);

  if (platform === 'modrinth') {
    return (
      <>
        <Field label={t('release.modrinthProject')}>
          <Input mono value={target.projectId} onChange={(event) => patch({ projectId: event.target.value })} placeholder={t('release.modrinthPlaceholder')} autoComplete="off" />
        </Field>
        <TokenField app={app} platform="modrinth" hintKey="token.localHint" />
      </>
    );
  }
  if (platform === 'curseforge') {
    return (
      <>
        <Field label={t('release.curseforgeProject')}>
          <Input mono value={target.projectId} onChange={(event) => patch({ projectId: event.target.value })} placeholder={t('release.curseforgePlaceholder')} inputMode="numeric" autoComplete="off" />
        </Field>
        <TokenField app={app} platform="curseforge" hintKey="token.localHint" />
      </>
    );
  }
  if (platform === 'github') {
    return (
      <>
        <div className="mcp-target__grid">
          <Field label={t('release.repository')}>
            <Input mono value={target.repo} onChange={(event) => patch({ repo: event.target.value })} placeholder={t('release.repoPlaceholder')} autoComplete="off" spellCheck="false" />
          </Field>
          <Field label={t('release.tag')} hint={t('release.tagDefault', { version: draft.version || '1.0.0' })}>
            <Input mono value={target.tag} onChange={(event) => patch({ tag: event.target.value })} autoComplete="off" spellCheck="false" />
          </Field>
        </div>
        <TokenField app={app} platform="github" hintKey="token.localHint" />
        <div className="mcp-row" style={{ gap: '6px 14px' }}>
          <label className="mcp-check">
            <input type="checkbox" checked={Boolean(target.draft)} onChange={(event) => patch({ draft: event.target.checked })} />
            {t('release.draftRelease')}
          </label>
          <label className="mcp-check">
            <input type="checkbox" checked={Boolean(target.prerelease)} onChange={(event) => patch({ prerelease: event.target.checked })} />
            {t('release.prerelease')}
          </label>
          <label className="mcp-check">
            <input type="checkbox" checked={target.updateExisting !== false} onChange={(event) => patch({ updateExisting: event.target.checked })} />
            {t('release.updateExisting')}
          </label>
        </div>
      </>
    );
  }
  if (platform === 'hangar') {
    return (
      <>
        <div className="mcp-target__grid">
          <Field label={t('release.hangarSlug')}>
            <Input mono value={target.slug} onChange={(event) => patch({ slug: event.target.value })} placeholder={t('release.hangarSlugPlaceholder')} autoComplete="off" />
          </Field>
          <Field label={t('release.hangarChannel')} hint={t('release.hangarChannelHint')}>
            <Select
              value={target.channel || ''}
              onChange={(event) => patch({ channel: event.target.value })}
              options={[
                { value: '', label: t('release.hangarChannelAuto') },
                ...['Release', 'Snapshot', 'Beta', 'Alpha'].map((channel) => ({ value: channel, label: channel })),
              ]}
            />
          </Field>
        </div>
        <TokenField app={app} platform="hangar" hintKey="token.localHint" />
      </>
    );
  }
  return (
    <>
      <Field label={t('release.endpointUrl')} hint={t('release.webhookHint')}>
        <Input mono value={target.url} onChange={(event) => patch({ url: event.target.value })} placeholder={t('release.endpointPlaceholder')} autoComplete="off" spellCheck="false" />
      </Field>
      <Field label={t('token.bearerOptional')} hint={t('token.bearerHint')}>
        <PasswordInput
          value={app.tokens.webhook || ''}
          onChange={(value) => app.setTokens((current) => ({ ...current, webhook: value }))}
          placeholder={t('token.placeholderLocal')}
          label={`${t('platform.webhook.label')} ${t('token.access')}`}
        />
      </Field>
    </>
  );
}

function TargetsCard({ app }) {
  const { draft } = app;
  const enabledCount = TARGET_ORDER.filter((platform) => draft.targets[platform].enabled).length;
  return (
    <Card
      title={`03 · ${t('release.destinationsTitle')}`}
      icon="globe"
      actions={<span className="mcp-tiny mcp-muted">{t('release.destinationCount', { selected: enabledCount, total: TARGET_ORDER.length })}</span>}
    >
      <div className="mcp-stack mcp-stack--tight">
        {TARGET_ORDER.map((platform) => {
          const target = draft.targets[platform];
          const envTokens = app.server.envTokens || {};
          const storedTokens = app.server.storedTokens || {};
          const statusText = tokenOptional(platform)
            ? app.tokens[platform]
              ? t('token.statusSet')
              : t('common.optional')
            : app.tokens[platform]
              ? t('token.statusSet')
              : storedTokens[platform]
                ? t('dsh.hostToken')
                : envTokens[platform]
                  ? t('token.statusEnv')
                  : t('token.statusNeeded');
          return (
            <div className={`mcp-target ${target.enabled ? 'is-on' : ''}`} key={platform}>
              <div className="mcp-target__head">
                <PlatformMark platform={platform} />
                <div className="mcp-target__info">
                  <div className="mcp-target__name">
                    {t(`platform.${platform}.label`)}
                    {platform === 'hangar' || platform === 'webhook' ? <Badge tone="idle">{t('common.experimental')}</Badge> : null}
                  </div>
                </div>
                <div className="mcp-target__status">
                  <span className="mcp-tiny mcp-muted">{statusText}</span>
                  <Switch
                    checked={Boolean(target.enabled)}
                    onChange={(checked) => updateTarget(app, platform, { enabled: checked })}
                    label={t(`platform.${platform}.label`)}
                  />
                </div>
              </div>
              {target.enabled ? (
                <div className="mcp-target__body">
                  <TargetFields app={app} platform={platform} />
                  {TARGET_DOCS[platform] ? (
                    <div className="mcp-row" style={{ justifyContent: 'flex-end' }}>
                      <a className="mcp-link" href={TARGET_DOCS[platform]} target="_blank" rel="noreferrer">
                        {t('release.tokenSetup')}
                        <Icon name="external" size={11} />
                      </a>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function ChangelogCard({ app }) {
  const { draft } = app;
  const [preview, setPreview] = React.useState(false);
  const fileRef = React.useRef(null);
  return (
    <Card
      title={`04 · ${t('release.changelogTitle')}`}
      icon="edit"
      actions={
        <Btn variant="ghost" size="sm" icon="upload" onClick={() => fileRef.current?.click()}>
          {t('release.importMd')}
        </Btn>
      }
    >
      <div className="mcp-chipset" role="group" aria-label={t('release.changelogTitle')} style={{ marginBottom: 8 }}>
        <Chip selected={!preview} onClick={() => setPreview(false)}>
          {t('release.write')}
        </Chip>
        <Chip selected={preview} onClick={() => setPreview(true)}>
          {t('release.preview')}
        </Chip>
      </div>
      {preview ? (
        <div className="mcp-card mcp-card--plain" style={{ padding: '8px 10px', minHeight: 100 }}>
          <Markdown source={draft.changelog} />
        </div>
      ) : (
        <Field hint={`${t('release.changelogDesc')} · ${t('common.chars', { count: (draft.changelog || '').length })}`}>
          <Textarea
            value={draft.changelog || ''}
            onChange={(event) => app.setDraft((current) => ({ ...current, changelog: event.target.value }))}
            placeholder={t('release.changelogPlaceholder')}
            aria-label={t('release.changelogTitle')}
            maxLength={100000}
            style={{ minHeight: 112 }}
          />
        </Field>
      )}
      <input
        ref={fileRef}
        type="file"
        accept=".md,.markdown,.txt,text/markdown,text/plain"
        hidden
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (!file) return;
          try {
            const text = await file.text();
            app.setDraft((current) => ({ ...current, changelog: text.slice(0, 100000) }));
            setPreview(false);
            app.notify(t('release.changelogImported'), file.name, 'success');
          } catch (error) {
            app.notify(t('release.uploadFailed'), `${file.name}: ${error.message}`, 'error');
          }
        }}
      />
    </Card>
  );
}

function PublishSummary({ app }) {
  const { draft, tokens, server, publishing, publishError } = app;
  const artifacts = server.artifacts || [];
  const envTokens = server.envTokens || {};
  const storedTokens = server.storedTokens || {};
  const selected = selectedArtifacts(draft, artifacts);
  const primary = primaryArtifact(draft, artifacts);
  const enabledTargets = TARGET_ORDER.filter((platform) => draft.targets[platform].enabled);
  const readyTargets = enabledTargets.filter((platform) => {
    const target = draft.targets[platform];
    if (tokenOptional(platform)) return true;
    return Boolean(target.token || tokens[platform] || storedTokens[platform] || envTokens[platform]);
  });
  const credentialsDone = draft.dryRun || (enabledTargets.length > 0 && readyTargets.length === enabledTargets.length);
  const checks = [
    {
      label: t('release.checks.artifacts'),
      done: selected.length > 0,
      detail: selected.length ? tp('common.artifactCount', selected.length) : t('release.checks.none'),
    },
    {
      label: t('release.checks.version'),
      done: Boolean(draft.version && draft.name),
      detail: draft.version ? `v${draft.version}` : t('release.checks.missing'),
    },
    {
      label: t('release.checks.compatibility'),
      done: draft.gameVersions.length > 0 && draft.loaders.length > 0,
      detail: t('release.checks.compatibilityValue', { versions: draft.gameVersions.length, loaders: draft.loaders.length }),
    },
    {
      label: t('release.checks.destinations'),
      done: enabledTargets.length > 0,
      detail: enabledTargets.length ? t('release.checks.selectedValue', { count: enabledTargets.length }) : t('release.checks.none'),
    },
    {
      label: t('release.checks.credentials'),
      done: credentialsDone,
      warn: !draft.dryRun && enabledTargets.length > 0 && readyTargets.length < enabledTargets.length,
      detail: draft.dryRun
        ? t('release.checks.notRequired')
        : enabledTargets.length
          ? t('release.checks.readyValue', { ready: readyTargets.length, count: enabledTargets.length })
          : '—',
    },
  ];

  return (
    <Card
      className="mcp-card--accent"
      title={t('release.releasePreview')}
      icon="shield"
      actions={<Badge tone={draft.dryRun ? 'info' : 'idle'}>{draft.dryRun ? t('release.dryRun') : t('release.live')}</Badge>}
    >
      <div className="mcp-row mcp-row--between mcp-row--top">
        <div style={{ minWidth: 0 }}>
          <div className="mcp-summary-version">{draft.version ? `v${draft.version}` : <span className="mcp-faint">v—</span>}</div>
          <div className="mcp-summary-name" title={draft.name || ''}>
            {draft.name || t('release.untitled')}
          </div>
        </div>
        <div className="mcp-row mcp-row--nowrap" style={{ flex: 'none', color: 'var(--dsw-alias-label-secondary)', fontSize: 11.5 }}>
          <Icon name="artifacts" size={13} />
          <span>{selected.length ? tp('common.artifactCount', selected.length) : t('release.noArtifactsYet')}</span>
        </div>
      </div>
      {primary ? (
        <div className="mcp-tiny mcp-muted mcp-truncate" style={{ marginTop: 2 }} title={primary.filename}>
          {primary.filename}
        </div>
      ) : null}

      {publishError ? (
        <div className="mcp-callout is-error mcp-mt8" role="alert" id="mcp-publish-error" tabIndex={-1}>
          <Icon name="alert" size={15} />
          <div className="mcp-grow">
            <strong>{publishError.message}</strong>
            {publishError.issues?.length ? (
              <ul>
                {publishError.issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="mcp-mt8">
        {checks.map((check) => (
          <div className={`mcp-checkrow ${check.done ? 'is-done' : check.warn ? 'is-warn' : ''}`} key={check.label}>
            <Icon name={check.done ? 'check' : check.warn ? 'alert' : 'info'} size={14} />
            <span>{check.label}</span>
            <span className="mcp-checkrow__detail" title={check.detail}>
              {check.detail}
            </span>
          </div>
        ))}
      </div>

      <div className="mcp-row mcp-row--between mcp-mt8" style={{ padding: '8px 10px', borderRadius: 9, background: 'color-mix(in srgb, var(--dsw-alias-label-primary) 4%, transparent)' }}>
        <div>
          <div className="mcp-small" style={{ fontWeight: 600 }}>
            {t('release.dryRunLabel')}
          </div>
          <div className="mcp-tiny mcp-muted">{t('release.dryRunHelp')}</div>
        </div>
        <Switch
          checked={Boolean(draft.dryRun)}
          onChange={(checked) => app.setDraft((current) => ({ ...current, dryRun: checked }))}
          label={t('release.dryRunLabel')}
        />
      </div>
    </Card>
  );
}

function ProjectPicker({ app, onClose }) {
  const projects = app.server.projects || [];
  return (
    <Modal
      wide
      title={t('release.loadProjectTitle')}
      subtitle={projects.length ? t('release.loadProjectSubtitle') : ''}
      onClose={onClose}
      footer={
        <Btn variant="ghost" onClick={onClose}>
          {t('common.close')}
        </Btn>
      }
    >
      {projects.length ? (
        <div className="mcp-list">
          {projects.map((project) => (
            <div className="mcp-list-row" key={project.id}>
              <div
                aria-hidden="true"
                style={{ width: 30, height: 30, borderRadius: 8, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, background: 'color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent)', color: 'var(--dsw-alias-brand-primary)' }}
              >
                {(project.name || '?').slice(0, 1).toUpperCase()}
              </div>
              <div className="mcp-list-row__main">
                <div className="mcp-list-row__title">{project.name}</div>
                <div className="mcp-row" style={{ gap: 4, marginTop: 2 }}>
                  {project.modrinthId ? <Tag accent>Modrinth</Tag> : null}
                  {project.curseforgeId ? <Tag>CurseForge</Tag> : null}
                  {project.githubRepo ? <Tag>GitHub</Tag> : null}
                  {project.hangarSlug ? <Tag>Hangar</Tag> : null}
                </div>
              </div>
              <Btn
                variant="secondary"
                size="sm"
                onClick={() => {
                  app.setDraft((current) => applyProject(current, project));
                  onClose();
                  app.notify(t('release.projectLoaded'), t('release.projectLoadedBody', { name: project.name }), 'info');
                }}
              >
                {t('release.load')}
              </Btn>
            </div>
          ))}
        </div>
      ) : (
        <Empty
          icon="projects"
          title={t('release.noProjectsTitle')}
          text={t('release.noProjectsText')}
          action={
            <Btn
              variant="primary"
              icon="projects"
              onClick={() => {
                onClose();
                app.setTab('projects');
              }}
            >
              {t('release.goProjects')}
            </Btn>
          }
        />
      )}
    </Modal>
  );
}

export function ReleaseView({ app }) {
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const { draft, publishing } = app;
  const enabledCount = TARGET_ORDER.filter((platform) => draft.targets[platform].enabled).length;
  const selected = selectedArtifacts(draft, app.server.artifacts || []);

  React.useEffect(() => {
    if (!app.lastRun) return undefined;
    const timer = setTimeout(() => {
      document.getElementById('mcp-run-result')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 120);
    return () => clearTimeout(timer);
  }, [app.lastRun?.id]);

  // Preflight failures belong to the summary card at the top of the form, while
  // the Publish button sits in a sticky bar at the bottom: bring the summary
  // back into view (and announce it) whenever a new error arrives.
  React.useEffect(() => {
    if (!app.publishError) return undefined;
    const timer = setTimeout(() => {
      const panel = document.getElementById('mcp-publish-error');
      panel?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      panel?.focus?.({ preventScroll: true });
    }, 60);
    return () => clearTimeout(timer);
  }, [app.publishError]);

  const reset = async () => {
    const ok = await app.confirm({
      title: t('release.resetDraftTitle'),
      message: t('release.resetDraftBody'),
      confirmLabel: t('release.clearDraft'),
      danger: true,
    });
    if (!ok) return;
    app.resetDraft();
    app.notify(t('release.draftReset'), t('release.draftResetBody'), 'info');
  };

  return (
    <div className="mcp-view">
      <div className="mcp-row mcp-row--between">
        <div style={{ minWidth: 0 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>{t('release.title')}</h3>
          <p className="mcp-sub">{t('release.subtitle')}</p>
        </div>
        <div className="mcp-row mcp-row--nowrap">
          <Btn variant="ghost" size="sm" icon="refresh" onClick={reset}>
            {t('release.resetDraft')}
          </Btn>
          <Btn variant="secondary" size="sm" icon="projects" onClick={() => setPickerOpen(true)}>
            {t('release.loadProject')}
          </Btn>
        </div>
      </div>

      <PublishSummary app={app} />
      <ArtifactsCard app={app} />
      <DetailsCard app={app} />
      <TargetsCard app={app} />
      <ChangelogCard app={app} />

      {app.lastRun ? (
        <div id="mcp-run-result">
          <RunResultPanel run={app.lastRun} onOpen={app.openRunDetail} />
        </div>
      ) : null}

      <div className="mcp-stickybar">
        <div className="mcp-grow" style={{ minWidth: 0 }}>
          <div className="mcp-small mcp-truncate" style={{ fontWeight: 600 }}>
            {draft.version ? `v${draft.version}` : 'v—'} · {draft.name || t('release.untitled')}
          </div>
          <div className="mcp-tiny mcp-muted">
            {tp('common.artifactCount', selected.length)} · {tp('common.targetCount', enabledCount)}
          </div>
          {app.publishError ? (
            <div className="mcp-tiny mcp-stickybar__error" role="status">
              {app.publishError.message}
              {app.publishError.issues?.length ? ` · ${app.publishError.issues.length}` : ''}
            </div>
          ) : null}
        </div>
        <Btn variant="primary" icon={draft.dryRun ? 'shield' : 'release'} onClick={app.publish} disabled={publishing}>
          {publishing ? <Spinner /> : null}
          {draft.dryRun ? t('release.runPreflight') : t('release.publishRelease')}
        </Btn>
      </div>

      {pickerOpen ? <ProjectPicker app={app} onClose={() => setPickerOpen(false)} /> : null}
    </div>
  );
}
