// Контроллер Светлой и Тёмной темы (Modern Web Guidance compliant)
// Синхронизирует <meta name="color-scheme">, data-theme, обои рабочего стола и палитру всех <canvas>.

import { WALLPAPER_DARK_DATA_URI, WALLPAPER_LIGHT_DATA_URI } from './wallpaper.js';

const THEME_KEY = 'byteos_theme';

class ThemeController {
  constructor() {
    this.listeners = new Set();
    this.mode = 'light'; // по умолчанию — светлая тема, как попросил пользователь
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light' || saved === 'light dark') {
        this.mode = saved;
      }
    } catch {}

    this._mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    if (this._mq && this._mq.addEventListener) {
      this._mq.addEventListener('change', () => {
        if (this.mode === 'light dark') this._apply();
      });
    }
    window.addEventListener('storage', (e) => {
      if (e.key === THEME_KEY) {
        this.mode = e.newValue || 'light';
        this._apply();
      }
    });
    this._apply();
  }

  isDark() {
    if (this.mode === 'dark') return true;
    if (this.mode === 'light') return false;
    return Boolean(this._mq && this._mq.matches);
  }

  getWallpaperUri() {
    return this.isDark() ? WALLPAPER_DARK_DATA_URI : WALLPAPER_LIGHT_DATA_URI;
  }

  setMode(newMode) {
    this.mode = newMode;
    try {
      localStorage.setItem(THEME_KEY, newMode);
    } catch {}
    this._apply();
  }

  toggle() {
    this.setMode(this.isDark() ? 'light' : 'dark');
    return this.isDark();
  }

  _apply() {
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute('content', this.mode);
    document.documentElement.dataset.theme = this.isDark() ? 'dark' : 'light';
    for (const fn of this.listeners) {
      try {
        fn(this.isDark());
      } catch {}
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  // Единая контрастная палитра для всех Canvas-диаграмм в светлой и тёмной темах
  getCanvasPalette() {
    if (this.isDark()) {
      return {
        bg: '#090f16',
        nodeBg: '#131d29',
        nodeActiveBg: '#123138',
        nodeErrBg: '#4c1421',
        border: 'rgba(214, 230, 245, 0.24)',
        line: 'rgba(158, 178, 199, 0.26)',
        text: '#edf4fb',
        muted: '#94abc2',
        dim: '#73889e',
        accent: '#2dd4bf',
        sky: '#38bdf8',
        amber: '#f59e0b',
        ok: '#22c55e',
        err: '#fb7185',
        pillInk: '#061116',
      };
    }
    return {
      bg: '#f5f8fc',
      nodeBg: '#ffffff',
      nodeActiveBg: '#e6f7f5',
      nodeErrBg: '#fff1f2',
      border: 'rgba(15, 23, 42, 0.18)',
      line: 'rgba(51, 65, 85, 0.25)',
      text: '#0f172a',
      muted: '#475569',
      dim: '#64748b',
      accent: '#0d9488',
      sky: '#0284c7',
      amber: '#d97706',
      ok: '#16a34a',
      err: '#e11d48',
      pillInk: '#ffffff',
    };
  }
}

export const theme = new ThemeController();
