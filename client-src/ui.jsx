import * as React from 'react';
import { t } from './i18n.js';

const PATHS = {
  overview: (
    <>
      <rect x="3" y="3" width="7.5" height="7.5" rx="1.6" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.6" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.6" />
      <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.6" />
    </>
  ),
  release: (
    <>
      <path d="M12 2.8c3.1 1.7 5 4.8 5 8.4l-1.9 3.8H8.9L7 11.2c0-3.6 1.9-6.7 5-8.4Z" />
      <circle cx="12" cy="9.2" r="1.7" />
      <path d="M8.9 15.2 6.4 19.4l3.1-1.3M15.1 15.2l2.5 4.2-3.1-1.3M12 16v4.6" />
    </>
  ),
  projects: (
    <path d="M3 7.2A1.7 1.7 0 0 1 4.7 5.5h4.1l2 2.2h8.5A1.7 1.7 0 0 1 21 9.4v8.4a1.7 1.7 0 0 1-1.7 1.7H4.7A1.7 1.7 0 0 1 3 17.8Z" />
  ),
  artifacts: (
    <>
      <path d="M12 3 20 7.2v9.6L12 21l-8-4.2V7.2Z" />
      <path d="m4 7.2 8 4.3 8-4.3M12 11.5V21" />
    </>
  ),
  runs: (
    <>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.2" />
      <path d="M3.5 4.4v3.8h3.8" />
      <path d="M12 7.8V12l2.8 1.8" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h9M17.5 7H20M4 12h3.5M12 12h8M4 17h11M19.5 17H20" />
      <circle cx="15.2" cy="7" r="2.2" />
      <circle cx="9.7" cy="12" r="2.2" />
      <circle cx="17.2" cy="17" r="2.2" />
    </>
  ),
  upload: <path d="M12 16V4M7.5 8.5 12 4l4.5 4.5M4 16v3.5A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5V16" />,
  download: <path d="M12 4v12M7.5 11.5 12 16l4.5-4.5M4 16v3.5A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5V16" />,
  trash: <path d="M4 7h16M9 7V4.8h6V7M6.5 7l.8 12a1.6 1.6 0 0 0 1.6 1.5h6.2a1.6 1.6 0 0 0 1.6-1.5l.8-12M10 11v5.5M14 11v5.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  edit: (
    <>
      <path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17Z" />
      <path d="m13.5 8.5 3 3" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  alert: (
    <>
      <path d="M12 4 2.8 19.5h18.4Z" />
      <path d="M12 10v4.5M12 17.2v.3" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 7.6v.3" />
    </>
  ),
  chevronRight: <path d="m9 5.5 6.5 6.5L9 18.5" />,
  chevronDown: <path d="m5.5 9 6.5 6.5L18.5 9" />,
  arrowRight: <path d="M4 12h15M13 6l6 6-6 6" />,
  external: (
    <>
      <path d="M13 5h6v6M19 5l-8 8" />
      <path d="M10 6H6.5A1.5 1.5 0 0 0 5 7.5v10A1.5 1.5 0 0 0 6.5 19h10a1.5 1.5 0 0 0 1.5-1.5V14" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 12a8 8 0 1 1-2.4-5.7L20 8.6" />
      <path d="M20 4v4.6h-4.6" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15h-.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M4 4l16 16M9.9 6c.7-.3 1.4-.5 2.1-.5 6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.7 3.6M6.3 7.8A16.6 16.6 0 0 0 2.5 12S6 18.5 12 18.5c1.2 0 2.3-.2 3.3-.6" />
      <path d="M10.2 10.2a2.8 2.8 0 0 0 3.6 3.6" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="m11 12 8.5-8.5M16 7l2.5 2.5M13.5 9.5 16 12" />
    </>
  ),
  code: <path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 4.5l-3 15" />,
  shield: (
    <>
      <path d="M12 3 4.5 6v6c0 4.4 3.2 7.6 7.5 9 4.3-1.4 7.5-4.6 7.5-9V6Z" />
      <path d="m8.7 12 2.3 2.3 4.3-4.6" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.6 2.5 4 5.6 4 9s-1.4 6.5-4 9c-2.6-2.5-4-5.6-4-9s1.4-6.5 4-9Z" />
    </>
  ),
  bolt: <path d="M13 3 5 13.5h6L10 21l8-10.5h-6Z" />,
  server: (
    <>
      <rect x="3.5" y="4" width="17" height="7" rx="2" />
      <rect x="3.5" y="13" width="17" height="7" rx="2" />
      <path d="M7 7.5h.2M7 16.5h.2M11 7.5h5M11 16.5h5" />
    </>
  ),
  history: (
    <>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.2" />
      <path d="M3.5 4.4v3.8h3.8M12 7.8V12l2.8 1.8" />
    </>
  ),
  folder: <path d="M3 7.2A1.7 1.7 0 0 1 4.7 5.5h4.1l2 2.2h8.5A1.7 1.7 0 0 1 21 9.4v8.4a1.7 1.7 0 0 1-1.7 1.7H4.7A1.7 1.7 0 0 1 3 17.8Z" />,
  lock: (
    <>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
      <path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7M12 14.5v2.2" />
    </>
  ),
};

export function Icon({ name, size = 16, className = '', strokeWidth = 1.8 }) {
  const path = PATHS[name];
  if (!path) return null;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
      style={{ flex: 'none' }}
    >
      {path}
    </svg>
  );
}

const BTN_CLASS = {
  primary: 'mcp-btn--primary',
  secondary: 'mcp-btn--secondary',
  ghost: 'mcp-btn--ghost',
  accent: 'mcp-btn--ghost mcp-btn--accent',
  danger: 'mcp-btn--danger',
  dangerGhost: 'mcp-btn--ghost mcp-btn--danger-ghost',
};

export function Btn({ variant = 'secondary', size, icon, iconSize = 14, children, block, className = '', ...rest }) {
  return (
    <button
      type="button"
      className={`mcp-btn ${BTN_CLASS[variant] || BTN_CLASS.secondary} ${size === 'sm' ? 'mcp-btn--sm' : ''} ${block ? 'mcp-btn--block' : ''} ${className}`}
      {...rest}
    >
      {icon ? <Icon name={icon} size={iconSize} /> : null}
      {children}
    </button>
  );
}

export function IconBtn({ icon, label, variant, size = 15, className = '', ...rest }) {
  return (
    <button
      type="button"
      className={`mcp-iconbtn ${variant === 'danger' ? 'mcp-iconbtn--danger' : ''} ${className}`}
      aria-label={label}
      title={label}
      {...rest}
    >
      <Icon name={icon} size={size} />
    </button>
  );
}

export function Switch({ checked, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked ? 'true' : 'false'}
      aria-label={label}
      title={label}
      disabled={disabled}
      className="mcp-switch"
      onClick={() => onChange(!checked)}
    />
  );
}

export function Chip({ selected, onClick, children, title, className = '' }) {
  return (
    <button type="button" className={`mcp-chip ${className}`} aria-pressed={selected ? 'true' : 'false'} onClick={onClick} title={title}>
      {children}
    </button>
  );
}

export function Tag({ children, accent, title }) {
  return (
    <span className={`mcp-chip mcp-chip--xs ${accent ? 'is-accent' : ''}`} title={title}>
      {children}
    </span>
  );
}

export function Badge({ tone = 'idle', children }) {
  return <span className={`mcp-badge is-${tone}`}>{children}</span>;
}

const MARKS = { modrinth: 'MR', curseforge: 'CF', github: 'GH', hangar: 'HG', webhook: '{}' };

export function PlatformMark({ platform }) {
  return (
    <span className="mcp-plat" aria-hidden="true">
      {MARKS[platform] || String(platform || '?').slice(0, 2).toUpperCase()}
    </span>
  );
}

export function Spinner() {
  return <span className="mcp-spinner" role="presentation" />;
}

export function Field({ label, hint, required, children, htmlFor }) {
  const autoId = React.useId();
  const controlId = htmlFor || autoId;
  const hintId = hint ? `${controlId}-hint` : undefined;
  let control = children;
  if (React.isValidElement(children)) {
    const extra = {};
    if (!children.props.id && !htmlFor && typeof children.type !== 'string') extra.id = controlId;
    if (!children.props['aria-describedby'] && hintId) extra['aria-describedby'] = hintId;
    if (!htmlFor && typeof label === 'string' && !children.props['aria-label'] && children.props.label === undefined) {
      extra['aria-label'] = label;
    }
    if (Object.keys(extra).length) control = React.cloneElement(children, extra);
  }
  return (
    <div className="mcp-field">
      {label ? (
        htmlFor ? (
          <label className="mcp-field__label" htmlFor={htmlFor}>
            {label}
            {required ? <span className="mcp-field__req">*</span> : null}
          </label>
        ) : (
          <span className="mcp-field__label">
            {label}
            {required ? <span className="mcp-field__req">*</span> : null}
          </span>
        )
      ) : null}
      {control}
      {hint ? (
        <div className="mcp-field__hint" id={hintId}>
          {hint}
        </div>
      ) : null}
    </div>
  );
}

export function Input({ mono, className = '', ...rest }) {
  return <input className={`mcp-input ${mono ? 'mcp-input--mono' : ''} ${className}`} {...rest} />;
}

export function Textarea({ mono, className = '', ...rest }) {
  return <textarea className={`mcp-textarea ${mono ? 'mcp-textarea--mono' : ''} ${className}`} {...rest} />;
}

export function Select({ options, className = '', ...rest }) {
  return (
    <select className={`mcp-select ${className}`} {...rest}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export function PasswordInput({ value, onChange, placeholder = '', label, autoComplete = 'off', ...rest }) {
  const [show, setShow] = React.useState(false);
  return (
    <div className="mcp-input-wrap">
      <input
        className="mcp-input mcp-input--mono"
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        autoComplete={autoComplete}
        spellCheck="false"
        {...rest}
      />
      <IconBtn
        icon={show ? 'eyeOff' : 'eye'}
        label={show ? t('common.hide') : t('common.show')}
        className="mcp-input-action"
        onClick={() => setShow((current) => !current)}
      />
    </div>
  );
}

export function TagInput({ values, onChange, placeholder = '', suggestions = [], addLabel = 'Add', ...rest }) {
  const [text, setText] = React.useState('');
  const commit = (raw) => {
    const value = String(raw || '').trim().replace(/,$/, '');
    if (!value) return;
    if (!values.includes(value)) onChange([...values, value]);
    setText('');
  };
  const remaining = suggestions.filter((item) => !values.includes(item));
  return (
    <div>
      <div className="mcp-taginput">
        {values.map((value) => (
          <span className="mcp-chip mcp-chip--xs mcp-chip--remove is-on" key={value}>
            {value}
            <button
              type="button"
              className="mcp-chip__x"
              aria-label={`${t('common.remove')} ${value}`}
              onClick={() => onChange(values.filter((item) => item !== value))}
            >
              <Icon name="close" size={11} />
            </button>
          </span>
        ))}
        <input
          type="text"
          value={text}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck="false"
          {...rest}
          onChange={(event) => setText(event.target.value)}
          onBlur={() => commit(text)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ',') {
              event.preventDefault();
              commit(text);
            } else if (event.key === 'Backspace' && !text && values.length) {
              event.preventDefault();
              onChange(values.slice(0, -1));
            }
          }}
        />
      </div>
      {remaining.length ? (
        <div className="mcp-chipset mcp-mt8">
          {remaining.slice(0, 5).map((item) => (
            <button type="button" className="mcp-chip" key={item} onClick={() => commit(item)} title={addLabel}>
              <Icon name="plus" size={11} />
              {item}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function Card({ title, icon, subtitle, actions, children, className = '', plain, flush }) {
  return (
    <section className={`mcp-card ${plain ? 'mcp-card--plain' : ''} ${className}`}>
      {title ? (
        <div className="mcp-card__head">
          <div style={{ minWidth: 0 }}>
            <h3 className="mcp-card__title">
              {icon ? <Icon name={icon} size={15} /> : null}
              {title}
            </h3>
            {subtitle ? <p className="mcp-card__sub">{subtitle}</p> : null}
          </div>
          {actions ? <div className="mcp-row mcp-row--nowrap">{actions}</div> : null}
        </div>
      ) : null}
      <div className={flush ? 'mcp-card__body mcp-card__body--flush' : 'mcp-card__body'}>{children}</div>
    </section>
  );
}

export function Empty({ icon = 'info', title, text, action }) {
  return (
    <div className="mcp-empty">
      <div className="mcp-empty__icon">
        <Icon name={icon} size={18} />
      </div>
      <div className="mcp-empty__title">{title}</div>
      {text ? <div className="mcp-empty__text">{text}</div> : null}
      {action ? <div className="mcp-mt8">{action}</div> : null}
    </div>
  );
}

export function Modal({ title, subtitle, onClose, children, footer, wide }) {
  const panelRef = React.useRef(null);
  React.useEffect(() => {
    const previous = document.activeElement;
    const panel = panelRef.current;
    panel?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose?.();
        return;
      }
      if (event.key === 'Tab' && panel) {
        const focusable = panel.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      if (previous && typeof previous.focus === 'function') previous.focus();
    };
  }, []);
  return (
    <div
      className="mcp-modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        className={`mcp-modal ${wide ? 'mcp-modal--wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={panelRef}
      >
        <div className="mcp-modal__head">
          <div style={{ minWidth: 0 }}>
            <h2 className="mcp-modal__title">{title}</h2>
            {subtitle ? <p className="mcp-modal__sub">{subtitle}</p> : null}
          </div>
          <IconBtn icon="close" label={t('common.close')} onClick={onClose} />
        </div>
        <div className="mcp-modal__body">{children}</div>
        {footer ? <div className="mcp-modal__foot">{footer}</div> : null}
      </div>
    </div>
  );
}

const STATUS_TONE = {
  success: 'success',
  partial: 'warn',
  'dry-run': 'info',
  running: 'info',
  failed: 'error',
  skipped: 'idle',
};

export function StatusBadge({ status, label }) {
  return <Badge tone={STATUS_TONE[status] || 'idle'}>{label}</Badge>;
}
