import * as React from 'react';
import { App } from './app.jsx';
import { getLocale, setLocale } from './i18n.js';

export const inject = ['slots', 'locale'];

function SectionIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true" focusable="false">
      <path d="M18 25.5V8.5" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M11.75 14.5 18 8.25l6.25 6.25" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7 21.5v7h22v-7" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" opacity="0.6" />
    </svg>
  );
}

export function apply(ctx) {
  // `locale` is optional for the section itself: a host without it simply
  // falls back to the default dictionary instead of failing to register.
  let locale;
  try {
    locale = typeof ctx.get === 'function' ? ctx.get('locale') : ctx.locale;
  } catch {
    locale = undefined;
  }
  const syncLocale = () => {
    try {
      setLocale(locale?.getLocale?.()?.active);
    } catch {
      // keep the previous dictionary
    }
  };
  syncLocale();

  function MCPublishSettings() {
    const [, force] = React.useState(0);
    React.useEffect(() => {
      if (!locale?.subscribe) return undefined;
      return locale.subscribe(() => {
        syncLocale();
        force((value) => value + 1);
      });
    }, []);
    syncLocale();
    return <App />;
  }

  ctx.slots.inject('settings.section', () =>
    ctx.slots.register(
      {
        name: 'settings.section',
        id: 'mcpublish-studio',
        order: 36,
        label: () => {
          syncLocale();
          return getLocale() === 'zh-CN' ? 'MCPublish 发布台' : 'MCPublish Studio';
        },
      },
      MCPublishSettings,
    ),
  );

  ctx.slots.inject('settings.section.icon', () =>
    ctx.slots.register(
      {
        name: 'settings.section.icon',
        id: 'mcpublish-studio',
      },
      SectionIcon,
    ),
  );
}
