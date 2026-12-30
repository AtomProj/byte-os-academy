// ByteOS // WinLab Academy — Главная точка входа эмулятора Windows
import './styles/os.css';

import { WALLPAPER_DATA_URI } from './core/wallpaper.js';
import { sound } from './core/sound.js';
import { osState } from './core/state.js';
import { WindowManager } from './core/windowManager.js';
import { MISSIONS } from './data/missions.js';

import { mountBitAtom } from './apps/bitAtom.js';
import { mountBrowserDevtools } from './apps/browserDevtools.js';
import { mountNetPacket } from './apps/netPacket.js';
import { mountSocketRedis } from './apps/socketRedis.js';
import { mountPostgresRag } from './apps/postgresRag.js';
import { mountAgentMcp } from './apps/agentMcp.js';
import { mountDockerShip } from './apps/dockerShip.js';
import { mountSecVault } from './apps/secVault.js';
import { mountScaleOps } from './apps/scaleOps.js';
import { mountTerminalApp } from './apps/terminalApp.js';

const APPS = [
  {
    id: 'bitAtom',
    title: 'Атом-Лаборатория',
    shortTitle: 'Байт и RAM',
    exe: 'BitAtom.exe',
    icon: '⚡',
    sub: 'Биты, байты UTF-8, RAM vs SSD, CPU',
    width: 900,
    height: 610,
    mount: mountBitAtom,
  },
  {
    id: 'netPacket',
    title: 'Сетевой Осциллограф',
    shortTitle: 'HTTP / API',
    exe: 'NetPacket.exe',
    icon: '📡',
    sub: 'HTTP, API, статусы и 4-уровневый X-Ray',
    width: 960,
    height: 650,
    mount: mountNetPacket,
  },
  {
    id: 'browserDevtools',
    title: 'Браузер + DevTools',
    shortTitle: 'Браузер F12',
    exe: 'CyberChrome.exe',
    icon: '🌐',
    sub: 'fetch(), CORS и F12-утечка ключей',
    width: 950,
    height: 640,
    mount: mountBrowserDevtools,
  },
  {
    id: 'postgresRag',
    title: 'База Данных + RAG',
    shortTitle: 'Postgres & RAG',
    exe: 'PostgresRAG.exe',
    icon: '🗄️',
    sub: 'PostgreSQL, Foreign Key, Транзакции, pgvector',
    width: 980,
    height: 660,
    mount: mountPostgresRag,
  },
  {
    id: 'secVault',
    title: 'Кибер-Щит',
    shortTitle: 'Безопасность',
    exe: 'SecVault.exe',
    icon: '🛡️',
    sub: 'Хэши SHA-256, JWT, SQLi, XSS, Rate Limit',
    width: 960,
    height: 650,
    mount: mountSecVault,
  },
  {
    id: 'socketRedis',
    title: 'Реалтайм-Студия',
    shortTitle: 'WS & Redis',
    exe: 'SocketRedis.exe',
    icon: '📻',
    sub: 'WebSocket vs Polling, Redis Pub/Sub и TTL',
    width: 960,
    height: 640,
    mount: mountSocketRedis,
  },
  {
    id: 'agentMcp',
    title: 'Агентная Лаборатория MCP',
    shortTitle: 'ИИ & MCP',
    exe: 'AgentMCP.exe',
    icon: '🤖',
    sub: 'ReAct, JSON-RPC MCP, контекст и квоты Opus',
    width: 960,
    height: 640,
    mount: mountAgentMcp,
  },
  {
    id: 'dockerShip',
    title: 'Докер-Порт',
    shortTitle: 'Docker & Caddy',
    exe: 'DockerShip.exe',
    icon: '🐳',
    sub: 'Dockerfile, docker-compose, приватная сеть',
    width: 960,
    height: 640,
    mount: mountDockerShip,
  },
  {
    id: 'scaleOps',
    title: 'Масштабирование & Облако',
    shortTitle: 'Масштаб 100K',
    exe: 'ScaleOps.exe',
    icon: '📈',
    sub: 'От 10 до 100 000 онлайн + бюджет VPS в ₽',
    width: 960,
    height: 650,
    mount: mountScaleOps,
  },
  {
    id: 'terminalApp',
    title: 'Терминал Хакера',
    shortTitle: 'Терминал',
    exe: 'Terminal.exe',
    icon: '💻',
    sub: 'Живой CLI: nslookup, curl, psql, docker, mcp',
    width: 820,
    height: 540,
    mount: mountTerminalApp,
  },
];

const APP_BY_ID = Object.fromEntries(APPS.map((a) => [a.id, a]));

function initOS() {
  const root = document.getElementById('os-root');
  root.innerHTML = `
    <div class="boot-overlay" id="boot-overlay" aria-hidden="true">
      <div class="boot-logo"><span></span><span></span><span></span><span></span></div>
      <div style="font-size:16px;font-weight:700;letter-spacing:0.04em">ByteOS // WinLab Academy</div>
      <div style="font-size:12px;color:var(--text-muted);font-family:var(--font-mono)">Загрузка кремниевого ядра и лабораторий...</div>
      <div class="boot-bar"><div class="boot-bar-fill" id="boot-bar-fill"></div></div>
    </div>

    <div class="os-shell" id="os-shell">
      <main class="os-desktop" id="os-desktop">
        <h1 class="visually-hidden" style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)">
          ByteOS WinLab Academy — интерактивный рабочий стол Windows для изучения веб-технологий и ИИ-агентов
        </h1>

        <nav class="desktop-icons" id="desktop-icons" aria-label="Ярлыки приложений рабочего стола"></nav>

        <aside class="mentor-widget" id="mentor-widget" aria-label="Наставник SunAi — кампания миссий">
          <div class="mentor-head">
            <div class="mentor-title-wrap">
              <span aria-hidden="true">🧭</span>
              <h2 class="mentor-title">Наставник SunAi</h2>
              <span class="mentor-badge" id="mw-progress-pill">0 / 10</span>
            </div>
            <button type="button" class="btn btn-sm" id="mw-toggle-btn" aria-expanded="true" aria-label="Свернуть или развернуть панель миссий">Свернуть</button>
          </div>
          <div class="mentor-body" id="mw-body">
            <div>
              <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px">
                <span id="mw-rank-label" style="color:var(--accent);font-weight:600">01 · Искра Кремния</span>
                <span id="mw-xp-label" style="font-family:var(--font-mono);color:var(--amber)">0 XP</span>
              </div>
              <div class="mentor-progress-track">
                <div class="mentor-progress-fill" id="mw-progress-fill" style="width:0%"></div>
              </div>
            </div>

            <div class="mentor-mission-card" id="mw-mission-card"></div>

            <div class="mentor-actions">
              <button type="button" class="btn btn-primary btn-sm" id="mw-open-target">▶ Открыть лабораторию</button>
              <button type="button" class="btn btn-sm" id="mw-open-map">🗺️ Все 10 миссий</button>
            </div>
          </div>
        </aside>

        <div class="windows-layer" id="windows-layer"></div>
      </main>

      <!-- Меню Пуск -->
      <section class="start-menu" id="start-menu" hidden aria-label="Меню Пуск ByteOS">
        <div class="start-menu-header">
          <div>
            <div style="font-weight:700;font-size:15px">ByteOS // WinLab Academy</div>
            <div style="font-size:12px;color:var(--text-muted)">От 1 бита до 100 000 пользователей и ИИ-агентов</div>
          </div>
          <span class="badge badge-accent" id="sm-engine-badge">Web Engine</span>
        </div>
        <div class="start-menu-grid" id="start-menu-grid"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;padding-top:8px;border-top:1px solid var(--border-subtle);font-size:12px;color:var(--text-muted)">
          <span>Все 10 модулей работают 100% офлайн</span>
          <button type="button" class="btn btn-sm" id="sm-open-map">🗺️ Кампания</button>
        </div>
      </section>

      <!-- Панель задач (Windows Taskbar) -->
      <footer class="os-taskbar" aria-label="Панель задач Windows">
        <div class="taskbar-left">
          <button type="button" class="start-btn" id="start-btn" aria-expanded="false" aria-controls="start-menu">
            <span class="win-logo-grid" aria-hidden="true"><span></span><span></span><span></span><span></span></span>
            <span>Пуск</span>
          </button>
        </div>

        <div class="taskbar-center" id="taskbar-windows" role="group" aria-label="Открытые окна"></div>

        <div class="taskbar-right">
          <span class="tb-pill tb-hide-sm" id="tb-bus" title="Состояние виртуальной шины ОС">CPU 12% · PKT 0</span>
          <button type="button" class="tb-pill tb-pill-btn" id="tb-rank-btn" title="Открыть карту 10 миссий">🏆 0 XP</button>
          <button type="button" class="tb-pill tb-pill-btn" id="tb-sound-btn" aria-pressed="true" title="Включить или выключить звук">🔊</button>
          <div class="tb-clock" aria-label="Часы системы">
            <div id="tb-time">--:--</div>
            <div class="tb-clock-date" id="tb-date">--.--.----</div>
          </div>
        </div>
      </footer>
    </div>

    <div class="toast-stack" id="toast-stack" aria-live="polite"></div>

    <!-- Нативное модальное окно <dialog> карты всех 10 миссий (Modern Web Guidance) -->
    <dialog class="os-dialog" id="campaign-dialog" aria-labelledby="camp-dialog-title">
      <div class="dialog-head">
        <h1 id="camp-dialog-title">🗺️ Кампания хакера: От байтика до облака (10 миссий)</h1>
        <form method="dialog">
          <button class="btn btn-sm" value="close" autofocus>Закрыть</button>
        </form>
      </div>
      <div class="dialog-body" id="camp-dialog-body"></div>
      <div class="dialog-foot">
        <button type="button" class="btn btn-danger btn-sm" id="camp-reset-btn">Сбросить прогресс</button>
        <form method="dialog">
          <button class="btn btn-primary btn-sm" value="ok">Продолжить обучение</button>
        </form>
      </div>
    </dialog>
  `;

  // Устанавливаем сгенерированные обои рабочего стола
  const osShell = document.getElementById('os-shell');
  osShell.style.backgroundImage = `url("${WALLPAPER_DATA_URI}")`;

  const desktopIcons = document.getElementById('desktop-icons');
  const windowsLayer = document.getElementById('windows-layer');
  const taskbarWindows = document.getElementById('taskbar-windows');
  const startBtn = document.getElementById('start-btn');
  const startMenu = document.getElementById('start-menu');
  const startMenuGrid = document.getElementById('start-menu-grid');
  const campaignDialog = document.getElementById('campaign-dialog');
  const campaignBody = document.getElementById('camp-dialog-body');
  const toastStack = document.getElementById('toast-stack');

  const wm = new WindowManager(windowsLayer, (eventType, payload) => {
    if (eventType === 'open-request' && APP_BY_ID[payload]) {
      wm.openApp(APP_BY_ID[payload]);
      return;
    }
    renderTaskbarWindows();
  });

  function launchApp(appId) {
    const def = APP_BY_ID[appId];
    if (!def) return;
    closeStartMenu();
    wm.openApp(def);
  }

  function closeStartMenu() {
    startMenu.hidden = true;
    startBtn.setAttribute('aria-expanded', 'false');
  }

  function toggleStartMenu() {
    sound.click();
    const opening = startMenu.hidden;
    startMenu.hidden = !opening;
    startBtn.setAttribute('aria-expanded', String(opening));
  }

  startBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleStartMenu();
  });

  document.addEventListener('click', (e) => {
    if (!startMenu.hidden && !startMenu.contains(e.target) && e.target !== startBtn) {
      closeStartMenu();
    }
  });

  // Рисуем иконки рабочего стола и меню Пуск
  function renderDesktopAndStart() {
    const nextM = osState.getNextMission();
    desktopIcons.innerHTML = '';
    startMenuGrid.innerHTML = '';

    for (const app of APPS) {
      const isTarget = nextM && nextM.appId === app.id;

      const iconBtn = document.createElement('button');
      iconBtn.type = 'button';
      iconBtn.className = `desktop-icon ${isTarget ? 'is-mission-target' : ''}`;
      iconBtn.innerHTML = `
        <span class="desktop-icon-glyph" aria-hidden="true">${app.icon}</span>
        <span class="desktop-icon-label">${app.shortTitle}</span>
      `;
      iconBtn.addEventListener('click', () => launchApp(app.id));
      desktopIcons.appendChild(iconBtn);

      const startItem = document.createElement('button');
      startItem.type = 'button';
      startItem.className = 'start-app-item';
      startItem.innerHTML = `
        <span class="start-app-icon" aria-hidden="true">${app.icon}</span>
        <div>
          <div class="start-app-title">${app.title}</div>
          <div class="start-app-sub">${app.sub}</div>
        </div>
      `;
      startItem.addEventListener('click', () => launchApp(app.id));
      startMenuGrid.appendChild(startItem);
    }
  }

  function renderTaskbarWindows() {
    taskbarWindows.innerHTML = '';
    for (const win of wm.getOpenList()) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `tb-win-btn ${win.active ? 'is-active' : ''}`;
      btn.innerHTML = `<span aria-hidden="true">${win.icon}</span><span>${win.title}</span>`;
      btn.addEventListener('click', () => wm.toggleFromTaskbar(win.id));
      taskbarWindows.appendChild(btn);
    }
  }

  function renderMentorWidget() {
    const done = osState.completedMissions.size;
    const total = MISSIONS.length;
    const rank = osState.getRank();
    const next = osState.getNextMission();

    document.getElementById('mw-progress-pill').textContent = `${done} / ${total}`;
    document.getElementById('mw-rank-label').textContent = rank.title;
    document.getElementById('mw-xp-label').textContent = `${osState.xp} XP`;
    document.getElementById('mw-progress-fill').style.width = `${(done / total) * 100}%`;
    document.getElementById('tb-rank-btn').textContent = `🏆 ${osState.xp} XP · ${rank.short}`;

    const card = document.getElementById('mw-mission-card');
    const openBtn = document.getElementById('mw-open-target');

    if (next) {
      card.innerHTML = `
        <div class="mentor-step-label">Миссия ${next.step} из ${total} · +${next.xp} XP</div>
        <div class="mentor-mission-name">${next.title}</div>
        <p class="mentor-mission-goal">${next.goal}</p>
        <div style="font-size:11.5px;color:var(--text-dim)">💡 ${next.hint}</div>
      `;
      openBtn.hidden = false;
      openBtn.dataset.targetApp = next.appId;
    } else {
      card.innerHTML = `
        <div class="mentor-step-label" style="color:var(--ok)">🏆 ВСЕ 10 МИССИЙ ПРОЙДЕНЫ!</div>
        <div class="mentor-mission-name">Ты прошёл путь от 1 бита до 100 000 пользователей!</div>
        <p class="mentor-mission-goal">Ты готов осознанно собирать и защищать свою экосистему Neuromorphia на реальном VPS.</p>
      `;
      openBtn.hidden = true;
    }
    renderDesktopAndStart();
  }

  function openCampaignModal() {
    closeStartMenu();
    sound.click();
    campaignBody.innerHTML = '';
    for (const m of MISSIONS) {
      const isDone = osState.completedMissions.has(m.id);
      const item = document.createElement('div');
      item.className = 'panel';
      item.style.padding = '11px 13px';
      item.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <div>
            <span class="badge ${isDone ? 'badge-ok' : 'badge-warn'}">${isDone ? '✅ Выполнено' : `Шаг ${m.step}`}</span>
            <strong style="margin-left:6px">${m.title}</strong>
          </div>
          <div style="display:flex;align-items:center;gap:8px">
            <span style="font-family:var(--font-mono);font-size:12px;color:var(--amber)">+${m.xp} XP</span>
            <button type="button" class="btn btn-sm btn-primary" data-launch="${m.appId}">Открыть</button>
          </div>
        </div>
        <div style="font-size:12.5px;color:var(--text-muted)">${m.goal}</div>
        <div style="font-size:12px;color:var(--text-dim)"><strong>Суть:</strong> ${m.lesson}</div>
      `;
      item.querySelector('[data-launch]').addEventListener('click', () => {
        campaignDialog.close();
        launchApp(m.appId);
      });
      campaignBody.appendChild(item);
    }
    campaignDialog.showModal();
  }

  function showToast(title, text) {
    const el = document.createElement('div');
    el.className = 'os-toast';
    el.innerHTML = `
      <div style="font-weight:700;font-size:13px;color:var(--accent)">${title}</div>
      <div style="font-size:12.5px;color:var(--text-main)">${text}</div>
    `;
    toastStack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 5200);
  }

  // Обработчики виджета Наставника и панели задач
  const mentorWidget = document.getElementById('mentor-widget');
  const mwToggleBtn = document.getElementById('mw-toggle-btn');
  mwToggleBtn.addEventListener('click', () => {
    sound.click();
    const collapsed = mentorWidget.classList.toggle('is-collapsed');
    mwToggleBtn.textContent = collapsed ? 'Развернуть' : 'Свернуть';
    mwToggleBtn.setAttribute('aria-expanded', String(!collapsed));
  });

  document.getElementById('mw-open-target').addEventListener('click', (e) => {
    const appId = e.currentTarget.dataset.targetApp;
    if (appId) launchApp(appId);
  });
  document.getElementById('mw-open-map').addEventListener('click', openCampaignModal);
  document.getElementById('sm-open-map').addEventListener('click', openCampaignModal);
  document.getElementById('tb-rank-btn').addEventListener('click', openCampaignModal);

  document.getElementById('camp-reset-btn').addEventListener('click', () => {
    osState.resetProgress();
    campaignDialog.close();
    showToast('Прогресс сброшен', 'Можно пройти все 10 миссий с нуля!');
  });

  const soundBtn = document.getElementById('tb-sound-btn');
  soundBtn.textContent = sound.enabled ? '🔊' : '🔇';
  soundBtn.setAttribute('aria-pressed', String(sound.enabled));
  soundBtn.addEventListener('click', () => {
    const on = sound.toggle();
    soundBtn.textContent = on ? '🔊' : '🔇';
    soundBtn.setAttribute('aria-pressed', String(on));
  });

  // Подписки на события ядра ОС
  osState.subscribe((topic, payload) => {
    if (topic === 'mission-update') renderMentorWidget();
    if (topic === 'mission-completed' && payload) {
      showToast(`🏆 Миссия ${payload.step} выполнена (+${payload.xp} XP)!`, `${payload.title} — ${payload.lesson}`);
    }
    if (topic === 'metrics') {
      document.getElementById('tb-bus').textContent = `CPU ${osState.metrics.cpuLoad}% · PKT ${osState.metrics.packetsSent}`;
    }
    if (topic === 'native-ready') {
      document.getElementById('sm-engine-badge').textContent = `Windows .exe :${osState.nativePort}`;
      showToast('⚡ Нативный режим Windows активен', `Встроенный Go-сервер запущен на 127.0.0.1:${osState.nativePort}`);
    }
  });

  // Живые часы на панели задач
  function updateClock() {
    const now = new Date();
    document.getElementById('tb-time').textContent = now.toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    });
    document.getElementById('tb-date').textContent = now.toLocaleDateString('ru-RU');
  }
  updateClock();
  setInterval(updateClock, 15000);

  renderMentorWidget();

  // Плавная быстрая загрузка ОС и авто-открытие первой лаборатории
  const bootBar = document.getElementById('boot-bar-fill');
  const bootOverlay = document.getElementById('boot-overlay');
  requestAnimationFrame(() => {
    bootBar.style.width = '100%';
  });
  setTimeout(() => {
    bootOverlay.classList.add('is-hidden');
    setTimeout(() => bootOverlay.remove(), 380);
    // Сразу открываем первую актуальную лабораторию, чтобы рабочий стол жил с первой секунды!
    const next = osState.getNextMission();
    launchApp(next ? next.appId : 'bitAtom');
  }, 560);
}

initOS();
