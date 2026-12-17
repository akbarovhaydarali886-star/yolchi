import { useCallback, useEffect, useState } from 'react';

const KEY = 'yolchi.theme';
const META = { light: '#5a2a1b', dark: '#150e0a' };

const current = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

function apply(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META[theme]);
}

/** Kunduzgi/tungi rejim. Tanlov localStorage'da saqlanadi; tanlanmagan bo'lsa tizim sozlamasiga ergashadi. */
export function useTheme() {
  const [theme, setTheme] = useState(current);

  useEffect(() => {
    apply(theme);
  }, [theme]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const follow = (e) => {
      if (!localStorage.getItem(KEY)) setTheme(e.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', follow);
    return () => mq.removeEventListener('change', follow);
  }, []);

  const toggle = useCallback(() => {
    setTheme((t) => {
      const next = t === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(KEY, next);
      } catch {
        /* xususiy rejimda saqlab bo'lmasligi mumkin */
      }
      return next;
    });
  }, []);

  return { theme, toggle };
}
