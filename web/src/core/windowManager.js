// Настоящий оконный менеджер Windows-подобной ОС:
// перетаскивание (drag), изменение размера (resize), фокус (z-index),
// сворачивание, разворачивание во весь экран и синхронизация с панелью задач.

import { sound } from './sound.js';

export class WindowManager {
  constructor(desktopLayer, onWindowsChange) {
    this.desktopLayer = desktopLayer;
    this.onWindowsChange = onWindowsChange;
    this.windows = new Map(); // appId -> record
    this.zCounter = 20;
    this.activeAppId = null;
    this.cascadeIndex = 0;
  }

  openApp(appDef) {
    const existing = this.windows.get(appDef.id);
    if (existing) {
      if (existing.minimized) {
        existing.minimized = false;
        existing.el.hidden = false;
      }
      this.focusWindow(appDef.id);
      return existing;
    }

    sound.openWindow();

    const rect = this.desktopLayer.getBoundingClientRect();
    const isNarrow = rect.width < 880;
    const hasUltraWide = rect.width >= 1360;
    const hasWideDesktop = rect.width >= 1180;

    // Оставляем место слева для 2 столбцов ярлыков (246px) и справа для Наставника SunAi (342px)
    const leftSafe = hasUltraWide ? 248 : hasWideDesktop ? 136 : 16;
    const rightReserve = hasWideDesktop ? 344 : 16;
    const maxSafeW = Math.max(520, rect.width - leftSafe - rightReserve);

    const defaultW = isNarrow
      ? rect.width - 16
      : Math.min(appDef.width || 940, maxSafeW);
    const defaultH = Math.min(appDef.height || 700, Math.max(420, rect.height - 24));

    const offset = (this.cascadeIndex % 4) * 14;
    this.cascadeIndex += 1;

    const maxStartX = Math.max(leftSafe, rect.width - rightReserve - defaultW);
    const startX = isNarrow ? 8 : Math.min(maxStartX, leftSafe + offset);
    const startY = isNarrow
      ? 8
      : Math.max(10, Math.min(rect.height - defaultH - 10, 12 + offset));

    const winEl = document.createElement('section');
    winEl.className = 'os-window';
    winEl.dataset.appId = appDef.id;
    winEl.setAttribute('role', 'region');
    winEl.setAttribute('aria-label', appDef.title);
    winEl.style.left = `${startX}px`;
    winEl.style.top = `${startY}px`;
    winEl.style.width = `${defaultW}px`;
    winEl.style.height = `${defaultH}px`;

    // Шапка окна (Windows-стиль)
    const titlebar = document.createElement('header');
    titlebar.className = 'win-titlebar';

    const titleLeft = document.createElement('div');
    titleLeft.className = 'win-title-left';
    titleLeft.innerHTML = `
      <span class="win-icon" aria-hidden="true">${appDef.icon}</span>
      <span class="win-title-text">${appDef.title}</span>
      <span class="win-exe-tag">${appDef.exe}</span>
    `;

    const controls = document.createElement('div');
    controls.className = 'win-controls';
    controls.innerHTML = `
      <button type="button" class="win-ctrl-btn" data-act="min" aria-label="Свернуть окно ${appDef.title}" title="Свернуть">&#8211;</button>
      <button type="button" class="win-ctrl-btn" data-act="max" aria-label="Развернуть окно ${appDef.title}" title="Развернуть">&#9633;</button>
      <button type="button" class="win-ctrl-btn win-ctrl-close" data-act="close" aria-label="Закрыть окно ${appDef.title}" title="Закрыть">&#10005;</button>
    `;

    titlebar.append(titleLeft, controls);

    const bodyEl = document.createElement('div');
    bodyEl.className = 'win-body';

    const resizeHandle = document.createElement('div');
    resizeHandle.className = 'win-resize-handle';
    resizeHandle.setAttribute('aria-hidden', 'true');

    winEl.append(titlebar, bodyEl, resizeHandle);
    this.desktopLayer.appendChild(winEl);

    const record = {
      id: appDef.id,
      appDef,
      el: winEl,
      bodyEl,
      minimized: false,
      maximized: isNarrow,
      restoreRect: null,
      cleanup: null,
    };

    if (isNarrow) {
      winEl.classList.add('is-maximized');
    }

    this.windows.set(appDef.id, record);

    // Монтируем интерактивное содержимое приложения
    try {
      const cleanup = appDef.mount(bodyEl, {
        openAppById: (targetId) => this.onWindowsChange('open-request', targetId),
      });
      if (typeof cleanup === 'function') record.cleanup = cleanup;
    } catch (err) {
      bodyEl.innerHTML = `<div class="callout callout-err">Ошибка запуска модуля: ${String(err)}</div>`;
      console.error(err);
    }

    // Фокус по клику в любую точку окна
    winEl.addEventListener('pointerdown', () => this.focusWindow(appDef.id));

    // Кнопки управления окном
    controls.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-act]');
      if (!btn) return;
      e.stopPropagation();
      const act = btn.dataset.act;
      if (act === 'min') this.minimizeWindow(appDef.id);
      if (act === 'max') this.toggleMaximize(appDef.id);
      if (act === 'close') this.closeWindow(appDef.id);
    });

    // Двойной клик по шапке -> развернуть/восстановить
    titlebar.addEventListener('dblclick', (e) => {
      if (e.target.closest('button')) return;
      this.toggleMaximize(appDef.id);
    });

    // Перетаскивание (Drag) за шапку
    this._bindDrag(titlebar, record);
    // Изменение размера (Resize) за правый нижний угол
    this._bindResize(resizeHandle, record);

    this.focusWindow(appDef.id);
    this.onWindowsChange('update');
    return record;
  }

  _bindDrag(titlebar, record) {
    let dragging = false;
    let offsetX = 0;
    let offsetY = 0;

    titlebar.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('button')) return;
      if (record.maximized) return;
      dragging = true;
      const winRect = record.el.getBoundingClientRect();
      offsetX = e.clientX - winRect.left;
      offsetY = e.clientY - winRect.top;
      titlebar.setPointerCapture(e.pointerId);
    });

    titlebar.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const parentRect = this.desktopLayer.getBoundingClientRect();
      const x = Math.max(
        -record.el.offsetWidth + 120,
        Math.min(parentRect.width - 120, e.clientX - parentRect.left - offsetX)
      );
      const y = Math.max(0, Math.min(parentRect.height - 44, e.clientY - parentRect.top - offsetY));
      record.el.style.left = `${x}px`;
      record.el.style.top = `${y}px`;
    });

    const stop = () => {
      dragging = false;
    };
    titlebar.addEventListener('pointerup', stop);
    titlebar.addEventListener('pointercancel', stop);
  }

  _bindResize(handle, record) {
    let resizing = false;
    let startX = 0;
    let startY = 0;
    let startW = 0;
    let startH = 0;

    handle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || record.maximized) return;
      resizing = true;
      startX = e.clientX;
      startY = e.clientY;
      startW = record.el.offsetWidth;
      startH = record.el.offsetHeight;
      handle.setPointerCapture(e.pointerId);
      e.stopPropagation();
    });

    handle.addEventListener('pointermove', (e) => {
      if (!resizing) return;
      const parentRect = this.desktopLayer.getBoundingClientRect();
      const newW = Math.max(460, Math.min(parentRect.width - 16, startW + (e.clientX - startX)));
      const newH = Math.max(360, Math.min(parentRect.height - 16, startH + (e.clientY - startY)));
      record.el.style.width = `${newW}px`;
      record.el.style.height = `${newH}px`;
    });

    const stop = () => {
      resizing = false;
    };
    handle.addEventListener('pointerup', stop);
    handle.addEventListener('pointercancel', stop);
  }

  focusWindow(appId) {
    const rec = this.windows.get(appId);
    if (!rec) return;
    this.zCounter += 1;
    rec.el.style.zIndex = String(this.zCounter);
    this.activeAppId = appId;
    for (const [id, r] of this.windows) {
      r.el.classList.toggle('is-active', id === appId);
    }
    this.onWindowsChange('update');
  }

  minimizeWindow(appId) {
    const rec = this.windows.get(appId);
    if (!rec) return;
    sound.click();
    rec.minimized = true;
    rec.el.hidden = true;
    if (this.activeAppId === appId) {
      this.activeAppId = null;
      this._focusTopVisible();
    }
    this.onWindowsChange('update');
  }

  toggleFromTaskbar(appId) {
    const rec = this.windows.get(appId);
    if (!rec) return;
    if (rec.minimized) {
      rec.minimized = false;
      rec.el.hidden = false;
      this.focusWindow(appId);
    } else if (this.activeAppId === appId) {
      this.minimizeWindow(appId);
    } else {
      this.focusWindow(appId);
    }
  }

  toggleMaximize(appId) {
    const rec = this.windows.get(appId);
    if (!rec) return;
    sound.click();
    if (!rec.maximized) {
      rec.restoreRect = {
        left: rec.el.style.left,
        top: rec.el.style.top,
        width: rec.el.style.width,
        height: rec.el.style.height,
      };
      rec.maximized = true;
      rec.el.classList.add('is-maximized');
    } else {
      rec.maximized = false;
      rec.el.classList.remove('is-maximized');
      if (rec.restoreRect) {
        rec.el.style.left = rec.restoreRect.left;
        rec.el.style.top = rec.restoreRect.top;
        rec.el.style.width = rec.restoreRect.width;
        rec.el.style.height = rec.restoreRect.height;
      }
    }
    this.focusWindow(appId);
  }

  closeWindow(appId) {
    const rec = this.windows.get(appId);
    if (!rec) return;
    sound.click();
    if (rec.cleanup) {
      try {
        rec.cleanup();
      } catch {}
    }
    rec.el.remove();
    this.windows.delete(appId);
    if (this.activeAppId === appId) {
      this.activeAppId = null;
      this._focusTopVisible();
    }
    this.onWindowsChange('update');
  }

  _focusTopVisible() {
    let best = null;
    let bestZ = -1;
    for (const rec of this.windows.values()) {
      if (rec.minimized) continue;
      const z = Number(rec.el.style.zIndex || 0);
      if (z > bestZ) {
        bestZ = z;
        best = rec;
      }
    }
    if (best) this.focusWindow(best.id);
  }

  getOpenList() {
    return Array.from(this.windows.values()).map((r) => ({
      id: r.id,
      title: r.appDef.shortTitle || r.appDef.title,
      icon: r.appDef.icon,
      minimized: r.minimized,
      active: r.id === this.activeAppId && !r.minimized,
    }));
  }
}
