export const CSS = `
.mcp-root {
  display: flex; flex-direction: column; gap: 12px; min-width: 0; padding: 4px 0 10px;
  color: var(--dsw-alias-label-primary); font-size: 13px; line-height: 1.5;
}
.mcp-root *, .mcp-root *::before, .mcp-root *::after { box-sizing: border-box; }
.mcp-root button, .mcp-root input, .mcp-root textarea, .mcp-root select { font: inherit; color: inherit; }
.mcp-root button { -webkit-tap-highlight-color: transparent; }
.mcp-root button:focus-visible, .mcp-root a:focus-visible, .mcp-root [role='switch']:focus-visible, .mcp-root [role='button']:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px;
}
.mcp-root code, .mcp-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.mcp-muted { color: var(--dsw-alias-label-secondary); }
.mcp-faint { color: color-mix(in srgb, var(--dsw-alias-label-secondary) 70%, transparent); }
.mcp-small { font-size: 12px; }
.mcp-tiny { font-size: 11px; }
.mcp-grow { flex: 1; min-width: 0; }
.mcp-truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mcp-break { overflow-wrap: anywhere; word-break: break-word; }
.mcp-mt4 { margin-top: 4px; } .mcp-mt8 { margin-top: 8px; } .mcp-mt12 { margin-top: 12px; } .mcp-mt16 { margin-top: 16px; }

/* ---------- header + tabs ---------- */
.mcp-head { display: flex; align-items: flex-start; gap: 10px; }
.mcp-head__mark {
  width: 38px; height: 38px; border-radius: 10px; flex: none; display: flex; align-items: center; justify-content: center;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent); color: var(--dsw-alias-brand-primary);
}
.mcp-head__text { flex: 1; min-width: 0; }
.mcp-overline { font-size: 10.5px; font-weight: 600; letter-spacing: 0.09em; text-transform: uppercase; color: var(--dsw-alias-label-secondary); }
.mcp-title { margin: 0; font-size: 18px; line-height: 26px; font-weight: 600; }
.mcp-sub { margin: 1px 0 0; font-size: 12px; color: var(--dsw-alias-label-secondary); line-height: 1.45; }
.mcp-tabs {
  display: flex; gap: 2px; margin: 0 -4px; padding: 0 4px 3px; overflow-x: auto;
  scrollbar-width: thin; scrollbar-color: var(--dsw-alias-border-l2) transparent;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.mcp-tabs::-webkit-scrollbar { height: 4px; }
.mcp-tabs::-webkit-scrollbar-thumb { background: var(--dsw-alias-border-l2); border-radius: 999px; }
.mcp-tabs::-webkit-scrollbar-track { background: transparent; }
.mcp-tab {
  appearance: none; border: none; background: transparent; padding: 7px 10px 8px; margin-bottom: -1px;
  font-size: 13px; font-weight: 500; color: var(--dsw-alias-label-secondary); cursor: pointer; white-space: nowrap;
  display: inline-flex; align-items: center; gap: 5px; border-bottom: 2px solid transparent; border-radius: 6px 6px 0 0;
}
.mcp-tab:hover { color: var(--dsw-alias-label-primary); background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent); }
.mcp-tab[aria-selected='true'] { color: var(--dsw-alias-brand-primary); border-bottom-color: var(--dsw-alias-brand-primary); }
.mcp-tab__badge {
  font-size: 10px; font-weight: 600; padding: 0 5px; min-width: 16px; height: 16px; line-height: 16px; text-align: center;
  border-radius: 999px; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent);
  color: var(--dsw-alias-brand-primary);
}
.mcp-view { display: flex; flex-direction: column; gap: 12px; min-width: 0; }

/* ---------- layout helpers ---------- */
.mcp-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-width: 0; }
.mcp-row--between { justify-content: space-between; }
.mcp-row--end { justify-content: flex-end; }
.mcp-row--top { align-items: flex-start; }
.mcp-row--nowrap { flex-wrap: nowrap; }
.mcp-stack { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.mcp-stack--tight { gap: 6px; }
.mcp-grid2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.mcp-grid3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }

/* ---------- cards ---------- */
.mcp-card {
  border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-1);
  min-width: 0; overflow: hidden;
}
.mcp-card--plain { background: transparent; }
.mcp-card--accent { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 45%, var(--dsw-alias-border-l1)); }
.mcp-card--danger { border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 40%, var(--dsw-alias-border-l1)); }
.mcp-card__head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 11px 14px 9px; flex-wrap: wrap; }
.mcp-card__head--tight { padding-bottom: 4px; }
.mcp-card__title { display: flex; align-items: center; gap: 6px; font-size: 13.5px; font-weight: 600; margin: 0; min-width: 0; }
.mcp-card__title svg { color: var(--dsw-alias-label-secondary); flex: none; }
.mcp-card__sub { font-size: 11.5px; color: var(--dsw-alias-label-secondary); margin: 2px 0 0; line-height: 1.5; }
.mcp-card__body { padding: 2px 14px 14px; min-width: 0; }
.mcp-card__body--flush { padding: 0; }
.mcp-card__foot { padding: 9px 14px; border-top: 1px solid var(--dsw-alias-border-l1); display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.mcp-overline-label { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--dsw-alias-label-secondary); }

/* ---------- buttons ---------- */
.mcp-btn {
  appearance: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 32px; padding: 0 12px;
  border-radius: 8px; border: 1px solid transparent; background: transparent; color: var(--dsw-alias-label-primary);
  font-size: 12.5px; font-weight: 500; cursor: pointer; white-space: nowrap; text-decoration: none; line-height: 1;
  transition: background-color 0.12s ease, border-color 0.12s ease, opacity 0.12s ease;
}
.mcp-btn--sm { height: 28px; padding: 0 10px; font-size: 12px; border-radius: 7px; }
.mcp-btn--block { width: 100%; }
.mcp-btn--primary { background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-bg-base); font-weight: 600; }
.mcp-btn--primary:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 86%, var(--dsw-alias-label-primary)); }
.mcp-btn--secondary { border-color: var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-base); }
.mcp-btn--secondary:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, var(--dsw-alias-bg-base)); }
.mcp-btn--ghost { color: var(--dsw-alias-label-secondary); }
.mcp-btn--ghost:hover:not(:disabled) { color: var(--dsw-alias-label-primary); background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent); }
.mcp-btn--accent { color: var(--dsw-alias-brand-primary); }
.mcp-btn--accent:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent); }
.mcp-btn--danger { background: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-bg-base); font-weight: 600; }
.mcp-btn--danger-ghost { color: var(--dsw-alias-state-error-primary); }
.mcp-btn--danger-ghost:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); }
.mcp-btn:disabled { opacity: 0.48; cursor: not-allowed; }
.mcp-iconbtn {
  appearance: none; display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; flex: none;
  border: none; border-radius: 7px; background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; text-decoration: none;
}
.mcp-iconbtn:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent); color: var(--dsw-alias-label-primary); }
.mcp-iconbtn--danger:hover:not(:disabled) { color: var(--dsw-alias-state-error-primary); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); }
.mcp-iconbtn:disabled { opacity: 0.4; cursor: not-allowed; }
.mcp-link { color: var(--dsw-alias-brand-primary); text-decoration: none; font-size: 12px; display: inline-flex; align-items: center; gap: 3px; }
.mcp-link:hover { text-decoration: underline; }

/* ---------- form controls ---------- */
.mcp-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.mcp-field__label { font-size: 11.5px; font-weight: 500; color: var(--dsw-alias-label-secondary); display: flex; align-items: center; gap: 4px; }
.mcp-field__req { color: var(--dsw-alias-state-error-primary); }
.mcp-field__hint { font-size: 11px; color: var(--dsw-alias-label-secondary); line-height: 1.5; }
.mcp-input, .mcp-textarea, .mcp-select {
  width: 100%; height: 32px; padding: 0 9px; border-radius: 8px; border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); outline: none; font-size: 12.5px; min-width: 0;
  transition: border-color 0.12s ease, box-shadow 0.12s ease;
}
.mcp-input::placeholder, .mcp-textarea::placeholder { color: color-mix(in srgb, var(--dsw-alias-label-secondary) 72%, transparent); }
.mcp-input:focus, .mcp-textarea:focus, .mcp-select:focus {
  border-color: var(--dsw-alias-brand-primary); box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, transparent);
}
.mcp-input[readonly] { color: var(--dsw-alias-label-secondary); }
.mcp-textarea { height: auto; min-height: 92px; padding: 8px 9px; line-height: 1.55; resize: vertical; }
.mcp-select { padding-right: 6px; cursor: pointer; }
.mcp-input--mono, .mcp-textarea--mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; }
.mcp-input-wrap { position: relative; display: flex; align-items: center; }
.mcp-input-wrap .mcp-input { padding-right: 34px; }
.mcp-input-action { position: absolute; right: 2px; top: 50%; transform: translateY(-50%); }
.mcp-check { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; cursor: pointer; user-select: none; }
.mcp-check input { width: 14px; height: 14px; accent-color: var(--dsw-alias-brand-primary); margin: 0; cursor: pointer; }
.mcp-switch {
  appearance: none; position: relative; width: 34px; height: 20px; flex: none; border-radius: 999px; border: none; padding: 0; cursor: pointer;
  background: color-mix(in srgb, var(--dsw-alias-label-secondary) 40%, transparent); transition: background-color 0.15s ease;
}
.mcp-switch::after {
  content: ''; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%;
  background: var(--dsw-alias-bg-base); box-shadow: 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 30%, transparent);
  transition: transform 0.15s ease;
}
.mcp-switch[aria-checked='true'] { background: var(--dsw-alias-brand-primary); }
.mcp-switch[aria-checked='true']::after { transform: translateX(14px); }
.mcp-switch:disabled { opacity: 0.5; cursor: not-allowed; }

/* ---------- chips / badges / tags ---------- */
.mcp-chip {
  appearance: none; display: inline-flex; align-items: center; gap: 3px; min-height: 27px; padding: 3px 10px; border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l2); background: transparent; color: var(--dsw-alias-label-secondary);
  font-size: 12px; line-height: 1.3; cursor: pointer; white-space: nowrap; max-width: 100%;
}
button.mcp-chip:hover { color: var(--dsw-alias-label-primary); border-color: color-mix(in srgb, var(--dsw-alias-label-secondary) 70%, transparent); }
.mcp-chip[aria-pressed='true'], .mcp-chip.is-on { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-brand-primary); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent); font-weight: 500; }
.mcp-chip--xs { min-height: 21px; padding: 1px 7px; font-size: 10.5px; cursor: default; gap: 4px; }
.mcp-chip--xs.is-accent { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 45%, transparent); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent); color: var(--dsw-alias-label-primary); }
.mcp-chip--remove { padding-right: 4px; }
.mcp-chip__x { appearance: none; border: none; background: transparent; padding: 0; width: 16px; height: 16px; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; color: inherit; cursor: pointer; opacity: 0.7; }
.mcp-chip__x:hover { opacity: 1; background: color-mix(in srgb, var(--dsw-alias-label-primary) 12%, transparent); }
.mcp-chipset { display: flex; flex-wrap: wrap; gap: 5px; }
.mcp-taginput {
  display: flex; flex-wrap: wrap; gap: 5px; align-items: center; padding: 4px 6px; min-height: 34px; border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-base);
}
.mcp-taginput:focus-within { border-color: var(--dsw-alias-brand-primary); box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, transparent); }
.mcp-taginput input { flex: 1; min-width: 100px; height: 24px; border: none; background: transparent; outline: none; font-size: 12px; padding: 0 3px; }
.mcp-taginput input::placeholder { color: color-mix(in srgb, var(--dsw-alias-label-secondary) 72%, transparent); }
.mcp-badge {
  display: inline-flex; align-items: center; gap: 4px; padding: 1px 7px; border-radius: 999px; font-size: 10.5px; font-weight: 600;
  line-height: 18px; white-space: nowrap; border: 1px solid transparent; flex: none;
}
.mcp-badge.is-success { color: var(--dsw-alias-state-success-primary); background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 13%, transparent); }
.mcp-badge.is-error { color: var(--dsw-alias-state-error-primary); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent); }
.mcp-badge.is-warn { color: var(--dsw-alias-state-warn-primary); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 14%, transparent); }
.mcp-badge.is-info { color: var(--dsw-alias-brand-primary); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent); }
.mcp-badge.is-idle { color: var(--dsw-alias-label-secondary); background: color-mix(in srgb, var(--dsw-alias-label-secondary) 12%, transparent); }
.mcp-dot { width: 6px; height: 6px; border-radius: 50%; flex: none; background: var(--dsw-alias-state-idle-primary); }
.mcp-dot.is-on { background: var(--dsw-alias-state-success-primary); }
.mcp-dot.is-off { background: var(--dsw-alias-state-error-primary); }

/* ---------- stats / list rows / empty ---------- */
.mcp-stat-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.mcp-stat { border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-1); padding: 10px 12px; min-width: 0; }
.mcp-stat__label { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 11.5px; color: var(--dsw-alias-label-secondary); }
.mcp-stat__label svg { opacity: 0.8; }
.mcp-stat__value { font-size: 22px; font-weight: 600; line-height: 1.25; margin-top: 2px; font-variant-numeric: tabular-nums; }
.mcp-stat__foot { font-size: 11px; color: var(--dsw-alias-label-secondary); margin-top: 1px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mcp-list { display: flex; flex-direction: column; }
.mcp-list-row { display: flex; align-items: center; gap: 9px; min-width: 0; padding: 8px 2px; border-top: 1px solid var(--dsw-alias-border-l1); }
.mcp-list-row:first-child { border-top: none; }
.mcp-list-row--btn { appearance: none; background: transparent; border-left: none; border-right: none; border-bottom: none; width: 100%; text-align: left; cursor: pointer; border-radius: 8px; padding: 8px 6px; margin: 0 -4px; width: calc(100% + 8px); }
.mcp-list-row--btn:hover { background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent); }
.mcp-list-row__main { flex: 1; min-width: 0; }
.mcp-list-row__title { font-size: 12.5px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mcp-list-row__meta { font-size: 11px; color: var(--dsw-alias-label-secondary); display: flex; gap: 5px; flex-wrap: wrap; align-items: center; margin-top: 1px; }
.mcp-empty { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 4px; padding: 22px 12px; color: var(--dsw-alias-label-secondary); }
.mcp-empty__icon { width: 36px; height: 36px; border-radius: 10px; display: flex; align-items: center; justify-content: center; background: color-mix(in srgb, var(--dsw-alias-label-secondary) 12%, transparent); margin-bottom: 2px; }
.mcp-empty__title { font-size: 13px; font-weight: 600; color: var(--dsw-alias-label-primary); }
.mcp-empty__text { font-size: 12px; max-width: 320px; line-height: 1.55; }

/* ---------- artifacts / release ---------- */
.mcp-fileicon { width: 28px; height: 32px; flex: none; border-radius: 6px; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-base); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; font-size: 8px; font-weight: 700; letter-spacing: 0.04em; color: var(--dsw-alias-label-secondary); }
.mcp-card--plain .mcp-fileicon { background: var(--dsw-alias-bg-base); }
.mcp-dropzone { display: flex; align-items: center; gap: 10px; padding: 12px; border-radius: 10px; border: 1px dashed var(--dsw-alias-border-l2); background: color-mix(in srgb, var(--dsw-alias-label-primary) 2%, transparent); cursor: pointer; transition: border-color 0.12s ease, background-color 0.12s ease; }
.mcp-dropzone:hover, .mcp-dropzone.is-over { border-color: var(--dsw-alias-brand-primary); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent); }
.mcp-dropzone__icon { width: 34px; height: 34px; border-radius: 9px; flex: none; display: flex; align-items: center; justify-content: center; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 13%, transparent); color: var(--dsw-alias-brand-primary); }
.mcp-dropzone__title { font-size: 12.5px; font-weight: 500; }
.mcp-dropzone__link { color: var(--dsw-alias-brand-primary); }
.mcp-dropzone__sub { font-size: 11px; color: var(--dsw-alias-label-secondary); margin-top: 1px; }
.mcp-progress { height: 4px; border-radius: 999px; background: color-mix(in srgb, var(--dsw-alias-label-primary) 10%, transparent); overflow: hidden; margin-top: 4px; }
.mcp-progress__bar { height: 100%; border-radius: 999px; background: var(--dsw-alias-brand-primary); transition: width 0.15s ease; }
.mcp-artifact-row { display: flex; align-items: center; gap: 9px; padding: 8px 0; border-top: 1px solid var(--dsw-alias-border-l1); min-width: 0; }
.mcp-artifact-row:first-child { border-top: none; }
.mcp-artifact-row__main { flex: 1; min-width: 0; }
.mcp-artifact-row__name { font-size: 12.5px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mcp-artifact-row__meta { display: flex; flex-wrap: wrap; gap: 4px 6px; align-items: center; font-size: 11px; color: var(--dsw-alias-label-secondary); margin-top: 2px; }
.mcp-radio { appearance: none; border: none; background: transparent; padding: 3px 5px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: var(--dsw-alias-label-secondary); white-space: nowrap; }
.mcp-radio:hover { background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent); color: var(--dsw-alias-label-primary); }
.mcp-radio.is-on { color: var(--dsw-alias-brand-primary); font-weight: 600; }
.mcp-radio__dot { width: 12px; height: 12px; border-radius: 50%; border: 1.5px solid currentColor; display: inline-flex; align-items: center; justify-content: center; flex: none; }
.mcp-radio.is-on .mcp-radio__dot::after { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.mcp-target { border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-base); overflow: hidden; }
.mcp-target.is-on { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, var(--dsw-alias-border-l1)); }
.mcp-target__head { display: flex; align-items: center; gap: 8px; padding: 8px 10px; min-width: 0; }
.mcp-target__info { flex: 1; min-width: 0; }
.mcp-target__name { display: flex; align-items: center; gap: 5px; font-size: 12.5px; font-weight: 600; flex-wrap: wrap; }
.mcp-target__status { display: flex; align-items: center; gap: 8px; flex: none; }
.mcp-target__body { padding: 2px 10px 10px; display: flex; flex-direction: column; gap: 8px; border-top: 1px solid var(--dsw-alias-border-l1); padding-top: 9px; }
.mcp-target__grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.mcp-plat { width: 26px; height: 26px; flex: none; border-radius: 7px; display: inline-flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; letter-spacing: 0.01em; background: color-mix(in srgb, var(--dsw-alias-label-primary) 9%, transparent); color: var(--dsw-alias-label-primary); }
.mcp-callout { display: flex; align-items: flex-start; gap: 7px; padding: 8px 10px; border-radius: 9px; font-size: 12px; line-height: 1.5; min-width: 0; }
.mcp-callout svg { flex: none; margin-top: 1px; }
.mcp-callout.is-error { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 11%, transparent); border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 36%, transparent); }
.mcp-callout.is-error > svg { color: var(--dsw-alias-state-error-primary); }
.mcp-callout.is-info { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, transparent); border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 28%, transparent); }
.mcp-callout.is-info > svg { color: var(--dsw-alias-brand-primary); }
.mcp-callout.is-warn { background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, transparent); border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 36%, transparent); }
.mcp-callout.is-warn > svg { color: var(--dsw-alias-state-warn-primary); }
.mcp-callout ul { margin: 4px 0 0; padding-left: 18px; }
.mcp-checkrow { display: flex; align-items: center; gap: 7px; font-size: 12px; padding: 3px 0; min-width: 0; }
.mcp-checkrow svg { flex: none; color: var(--dsw-alias-state-idle-primary); }
.mcp-checkrow.is-done svg { color: var(--dsw-alias-state-success-primary); }
.mcp-checkrow.is-warn svg { color: var(--dsw-alias-state-warn-primary); }
.mcp-checkrow__detail { margin-left: auto; font-size: 11px; color: var(--dsw-alias-label-secondary); text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 55%; }
.mcp-stickybar {
  position: sticky; bottom: 4px; z-index: 5; display: flex; align-items: center; gap: 8px; padding: 8px 10px;
  border: 1px solid var(--dsw-alias-border-l2); border-radius: 12px; background: var(--dsw-alias-bg-overlay);
  box-shadow: 0 6px 18px color-mix(in srgb, var(--dsw-alias-label-primary) 12%, transparent);
}
.mcp-stickybar__error { color: var(--dsw-alias-state-error-primary); font-weight: 600; margin-top: 1px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mcp-summary-version { font-size: 16px; font-weight: 600; font-variant-numeric: tabular-nums; }
.mcp-summary-name { font-size: 12px; color: var(--dsw-alias-label-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* ---------- messages / logs / code ---------- */
.mcp-pre, .mcp-snippet {
  margin: 0; padding: 9px 10px; border-radius: 8px; border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-base); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; max-height: 260px; overflow: auto; color: var(--dsw-alias-label-primary);
}
.mcp-snippet { max-height: none; color: var(--dsw-alias-label-secondary); }
.mcp-log { display: flex; flex-direction: column; gap: 2px; max-height: 220px; overflow: auto; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; line-height: 1.55; }
.mcp-log__row { display: flex; gap: 7px; align-items: flex-start; min-width: 0; }
.mcp-log__level { flex: none; width: 46px; text-transform: uppercase; font-weight: 600; font-size: 9.5px; letter-spacing: 0.04em; padding-top: 1px; color: var(--dsw-alias-label-secondary); }
.mcp-log__level.is-error { color: var(--dsw-alias-state-error-primary); }
.mcp-log__level.is-warn { color: var(--dsw-alias-state-warn-primary); }
.mcp-log__level.is-success { color: var(--dsw-alias-state-success-primary); }
.mcp-log__msg { flex: 1; min-width: 0; overflow-wrap: anywhere; white-space: pre-wrap; }
.mcp-note { font-size: 11.5px; line-height: 1.6; color: var(--dsw-alias-label-secondary); margin: 0; }
.mcp-info-list { display: flex; flex-direction: column; }
.mcp-info-row { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 6px 0; border-top: 1px solid var(--dsw-alias-border-l1); font-size: 12px; }
.mcp-info-row:first-child { border-top: none; }
.mcp-info-row__label { color: var(--dsw-alias-label-secondary); flex: none; }
.mcp-info-row__value { text-align: right; min-width: 0; overflow-wrap: anywhere; }
.mcp-md { font-size: 12.5px; line-height: 1.65; min-height: 60px; max-height: 260px; overflow: auto; overflow-wrap: anywhere; }
.mcp-md h1, .mcp-md h2, .mcp-md h3 { margin: 8px 0 4px; font-size: 13.5px; font-weight: 600; }
.mcp-md p { margin: 0 0 6px; }
.mcp-md ul { margin: 0 0 6px; padding-left: 18px; }
.mcp-md code { font-size: 11px; padding: 1px 4px; border-radius: 4px; background: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent); }
.mcp-md pre { margin: 6px 0; padding: 8px; border-radius: 8px; background: var(--dsw-alias-bg-base); border: 1px solid var(--dsw-alias-border-l1); overflow: auto; }
.mcp-md pre code { padding: 0; background: transparent; }
.mcp-md blockquote { margin: 6px 0; padding-left: 9px; border-left: 2px solid var(--dsw-alias-border-l2); color: var(--dsw-alias-label-secondary); }
.mcp-md a { color: var(--dsw-alias-brand-primary); }

/* ---------- modal / toast / spinner ---------- */
.mcp-modal-overlay {
  position: fixed; inset: 0; z-index: 1100; display: flex; align-items: center; justify-content: center; padding: 24px;
  background: color-mix(in srgb, var(--dsw-alias-bg-base) 68%, transparent); backdrop-filter: blur(3px);
}
.mcp-modal {
  width: min(540px, 100%); max-height: min(84vh, 740px); display: flex; flex-direction: column; overflow: hidden;
  border-radius: 14px; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-1);
  box-shadow: 0 18px 48px color-mix(in srgb, var(--dsw-alias-label-primary) 24%, transparent); outline: none;
}
.mcp-modal--wide { width: min(660px, 100%); }
.mcp-modal__head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; padding: 15px 18px 10px; }
.mcp-modal__title { margin: 0; font-size: 15.5px; font-weight: 600; line-height: 1.4; overflow-wrap: anywhere; }
.mcp-modal__sub { margin: 2px 0 0; font-size: 11.5px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.mcp-modal__body { padding: 2px 18px 14px; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; min-height: 0; }
.mcp-modal__foot { display: flex; justify-content: flex-end; align-items: center; gap: 8px; padding: 10px 18px 14px; border-top: 1px solid var(--dsw-alias-border-l1); flex-wrap: wrap; }
.mcp-modal__section-title { font-size: 11.5px; font-weight: 600; color: var(--dsw-alias-label-secondary); margin: 0 0 5px; text-transform: uppercase; letter-spacing: 0.05em; }
.mcp-toast-stack { position: fixed; left: 50%; bottom: 26px; transform: translateX(-50%); z-index: 1200; display: flex; flex-direction: column; align-items: center; gap: 8px; pointer-events: none; width: min(400px, calc(100vw - 32px)); }
.mcp-toast {
  pointer-events: auto; display: flex; align-items: flex-start; gap: 8px; width: 100%; padding: 9px 11px; border-radius: 10px;
  border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-overlay); font-size: 12.5px; line-height: 1.45;
  box-shadow: 0 10px 28px color-mix(in srgb, var(--dsw-alias-label-primary) 20%, transparent);
}
.mcp-toast__icon { flex: none; margin-top: 1px; }
.mcp-toast__icon.is-success { color: var(--dsw-alias-state-success-primary); }
.mcp-toast__icon.is-error { color: var(--dsw-alias-state-error-primary); }
.mcp-toast__icon.is-warn { color: var(--dsw-alias-state-warn-primary); }
.mcp-toast__icon.is-info { color: var(--dsw-alias-brand-primary); }
.mcp-toast__title { font-weight: 600; }
.mcp-toast__msg { color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.mcp-spinner { width: 14px; height: 14px; flex: none; border-radius: 50%; border: 2px solid color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent); border-top-color: var(--dsw-alias-brand-primary); animation: mcp-spin 0.8s linear infinite; }
@keyframes mcp-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) {
  .mcp-spinner { animation-duration: 2s; }
  .mcp-root * { transition: none !important; }
}
`;
