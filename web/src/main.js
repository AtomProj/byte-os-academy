// ByteOS // WinLab Academy v2.0 — Главная точка входа эмулятора Windows
// 15 приложений (13 полноценных 4-этапных лабораторий + Энциклопедия + Терминал),
// Светлая тема Daylight Mica по умолчанию + мгновенное переключение на Тёмную тему.

import './styles/os.css';

import { sound } from './core/sound.js';
import { osState } from './core/state.js';
import { theme } from './core/theme.js';
import { mountGuidedLab } from './core/labGuide.js';
import { WindowManager } from './core/windowManager.js';
import { MISSIONS } from './data/missions.js';
import { LAB_GUIDES } from './data/labGuides.js';
import { GLOSSARY } from './data/glossary.js';

import { mountBitAtom } from './apps/bitAtom.js';
import { mountNetCore } from './apps/netCore.js';
import { mountNetPacket } from './apps/netPacket.js';
import { mountBrowserDevtools } from './apps/browserDevtools.js';
import { mountPostgresRag } from './apps/postgresRag.js';
import { mountSecVault } from './apps/secVault.js';
import { mountSocketRedis } from './apps/socketRedis.js';
import { mountCryptoChain } from './apps/cryptoChain.js';
import { mountAgentMcp } from './apps/agentMcp.js';
import { mountGitFlow } from './apps/gitFlow.js';
import { mountDockerShip } from './apps/dockerShip.js';
import { mountLinuxVps } from './apps/linuxVps.js';
import { mountScaleOps } from './apps/scaleOps.js';
import { mountEncyclopedia } from './apps/encyclopedia.js';
import { mountTerminalApp } from './apps/terminalApp.js';

function guided(id, rawMount) {
  return (bodyEl, ctxApi) => mountGuidedLab(bodyEl, LAB_GUIDES[id], rawMount, ctxApi);
}

const APPS = [
  {
    id: 'bitAtom',
    title: '1. Атом-Лаборатория (Бит, RAM, CPU)',
    shortTitle: '1. Байт и RAM',
    exe: 'BitAtom.exe',
    icon: '⚡',
    sub: 'Биты 0/1, UTF-8, RAM vs SSD, такты CPU',
    width: 960,
    height: 700,
    mount: guided('bitAtom', mountBitAtom),
  },
  {
    id: 'netCore',
    title: '2. Фундамент Сети (DNS, TCP, TLS)',
    shortTitle: '2. DNS / TLS',
    exe: 'NetCore.exe',
    icon: '🌍',
    sub: 'DNS → IP, TCP Handshake, HTTPS шифрование',
    width: 960,
    height: 700,
    mount: guided('netCore', mountNetCore),
  },
  {
    id: 'netPacket',
    title: '3. Сетевой Осциллограф (HTTP & API)',
    shortTitle: '3. HTTP / API',
    exe: 'NetPacket.exe',
    icon: '📡',
    sub: 'REST API, FastAPI, Pydantic, 401/403, X-Ray',
    width: 980,
    height: 710,
    mount: guided('netPacket', mountNetPacket),
  },
  {
    id: 'browserDevtools',
    title: '4. Браузер, DOM, CORS и F12',
    shortTitle: '4. Браузер F12',
    exe: 'CyberChrome.exe',
    icon: '🌐',
    sub: 'DOM, SPA fetch(), CORS и защита ключей',
    width: 960,
    height: 700,
    mount: guided('browserDevtools', mountBrowserDevtools),
  },
  {
    id: 'postgresRag',
    title: '5. PostgreSQL, pgvector и RAG',
    shortTitle: '5. Postgres RAG',
    exe: 'PostgresRAG.exe',
    icon: '🗄️',
    sub: 'Foreign Key, ACID-транзакции, B-Tree, векторы',
    width: 980,
    height: 710,
    mount: guided('postgresRag', mountPostgresRag),
  },
  {
    id: 'secVault',
    title: '6. Кибер-Щит (Хэши, JWT, Атаки)',
    shortTitle: '6. Кибер-Щит',
    exe: 'SecVault.exe',
    icon: '🛡️',
    sub: 'SHA-256, HttpOnly JWT, SQLi, XSS, Rate Limit',
    width: 980,
    height: 710,
    mount: guided('secVault', mountSecVault),
  },
  {
    id: 'socketRedis',
    title: '7. Реалтайм: WebSocket, Redis и S3',
    shortTitle: '7. WS & Redis',
    exe: 'SocketRedis.exe',
    icon: '📻',
    sub: 'WebSocket vs Polling, Pub/Sub, TTL, очередь ИИ',
    width: 980,
    height: 720,
    mount: guided('socketRedis', mountSocketRedis),
  },
  {
    id: 'cryptoChain',
    title: '8. Криптография и NeuroChain',
    shortTitle: '8. NeuroChain',
    exe: 'CryptoChain.exe',
    icon: '⛓️',
    sub: 'Хэш-цепочка SHA-256, Ed25519, консенсус 3/3',
    width: 980,
    height: 700,
    mount: guided('cryptoChain', mountCryptoChain),
  },
  {
    id: 'agentMcp',
    title: '9. ИИ-Агенты, MCP и Квоты Opus',
    shortTitle: '9. ИИ & MCP',
    exe: 'AgentMCP.exe',
    icon: '🤖',
    sub: 'ReAct, JSON-RPC MCP, контекст и Orchestrator',
    width: 980,
    height: 710,
    mount: guided('agentMcp', mountAgentMcp),
  },
  {
    id: 'gitFlow',
    title: '10. Git, GitHub, Ветки и CI/CD',
    shortTitle: '10. Git & CI/CD',
    exe: 'GitFlow.exe',
    icon: '🌿',
    sub: '.gitignore, ветки, PR, робот GitHub Actions',
    width: 980,
    height: 700,
    mount: guided('gitFlow', mountGitFlow),
  },
  {
    id: 'dockerShip',
    title: '11. Docker-Порт и Caddy HTTPS',
    shortTitle: '11. Docker',
    exe: 'DockerShip.exe',
    icon: '🐳',
    sub: 'Dockerfile, docker-compose, приватная сеть',
    width: 980,
    height: 710,
    mount: guided('dockerShip', mountDockerShip),
  },
  {
    id: 'linuxVps',
    title: '12. Linux, VPS, UFW и Запуск в РФ',
    shortTitle: '12. Linux VPS',
    exe: 'LinuxVps.exe',
    icon: '🐧',
    sub: 'SSH-ключи, UFW, бэкапы pg_dump, РФ без VPN',
    width: 980,
    height: 710,
    mount: guided('linuxVps', mountLinuxVps),
  },
  {
    id: 'scaleOps',
    title: '13. Масштабирование: 10 → 100 000',
    shortTitle: '13. Масштаб',
    exe: 'ScaleOps.exe',
    icon: '📈',
    sub: 'Узкие места, LB, S3 CDN, Read Replicas и ₽',
    width: 980,
    height: 710,
    mount: guided('scaleOps', mountScaleOps),
  },
  {
    id: 'encyclopedia',
    title: `Словарь и Энциклопедия (${GLOSSARY.length} терминов)`,
    shortTitle: '📖 Словарь',
    exe: 'Encyclopedia.exe',
    icon: '📖',
    sub: 'Поиск по всем терминам, аналогиям и связям',
    width: 980,
    height: 700,
    mount: mountEncyclopedia,
  },
  {
    id: 'terminalApp',
    title: 'Терминал Хакера (CLI)',
    shortTitle: '💻 Терминал',
    exe: 'Terminal.exe',
    icon: '💻',
    sub: 'explain, nslookup, curl, psql, git, ufw, docker',
    width: 860,
    height: 580,
    mount: mountTerminalApp,
  },
];

const APP_BY_ID = Object.fromEntries(APPS.map((a) => [a.id, a]));

function initOS() {
  const root = document.getElementById('os-root');
  const totalM = MISSIONS.length;

  root.innerHTML = `
    <div class="boot-overlay" id="boot-overlay" aria-hidden="true">
      <div class="boot-logo"><span></span><span></span><span></span><span></span></div>
      <div style="font-size:17px;font-weight:800;letter-spacing:0.03em">ByteOS // WinLab Academy v2.0</div>
      <div style="font-size:12.5px;color:var(--text-muted);font-family:var(--font-mono)">Загрузка 13 структурированных лабораторий и Энциклопедии...</div>
      <div class="boot-bar"><div class="boot-bar-fill" id="boot-bar-fill"></div></div>
    </div>

    <div class="os-shell" id="os-shell">
      <main class="os-desktop" id="os-desktop">
        <h1 class="visually-hidden" style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)">
          ByteOS WinLab Academy v2.0 — интерактивный рабочий стол Windows для глубокого изучения веб-технологий и ИИ-агентов
        </h1>

        <nav class="desktop-icons" id="desktop-icons" aria-label="Ярлыки приложений рабочего стола"></nav>

        <aside class="mentor-widget" id="mentor-widget" aria-label="Наставник SunAi — кампания миссий">
          <div class="mentor-head">
            <div class="mentor-title-wrap">
              <span aria-hidden="true">🧭</span>
              <h2 class="mentor-title">Наставник SunAi</h2>
              <span class="mentor-badge" id="mw-progress-pill">0 / ${totalM}</span>
            </div>
            <button type="button" class="btn btn-sm" id="mw-toggle-btn" aria-expanded="true" aria-label="Свернуть или развернуть панель миссий">Свернуть</button>
          </div>
          <div class="mentor-body" id="mw-body">
            <div>
              <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px">
                <span id="mw-rank-label" style="color:var(--accent);font-weight:700">01 · Искра Кремния</span>
                <span id="mw-xp-label" style="font-family:var(--font-mono);color:var(--amber);font-weight:700">0 XP</span>
              </div>
              <div class="mentor-progress-track">
                <div class="mentor-progress-fill" id="mw-progress-fill" style="width:0%"></div>
              </div>
            </div>

            <div class="mentor-mission-card" id="mw-mission-card"></div>

            <div class="mentor-actions">
              <button type="button" class="btn btn-primary btn-sm" id="mw-open-target">▶ Открыть модуль</button>
              <button type="button" class="btn btn-sm" id="mw-open-map">🗺️ Все ${totalM} миссий</button>
              <button type="button" class="btn btn-sm" id="mw-open-dict">📖 Словарь</button>
            </div>
          </div>
        </aside>

        <div class="windows-layer" id="windows-layer"></div>
      </main>

      <!-- Меню Пуск -->
      <section class="start-menu" id="start-menu" hidden aria-label="Меню Пуск ByteOS">
        <div class="start-menu-header">
          <div>
            <div style="font-weight:800;font-size:15px">ByteOS // WinLab Academy v2.0</div>
            <div style="font-size:12px;color:var(--text-muted)">13 лабораторий (Хронология → Термины → Цепочка → Действие) + Словарь</div>
          </div>
          <span class="badge badge-accent" id="sm-engine-badge">Web Engine</span>
        </div>
        <div class="start-menu-grid" id="start-menu-grid"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;padding-top:8px;border-top:1px solid var(--border-subtle);font-size:12px;color:var(--text-muted)">
          <span>Все 15 приложений работают 100% офлайн</span>
          <button type="button" class="btn btn-sm" id="sm-open-map">🗺️ Кампания (${totalM})</button>
        </div>
      </section>

      <!-- Панель задач (Windows Taskbar) -->
      <footer class="os-taskbar" aria-label="Панель задач Windows">
        <div class="taskbar-left">
          <button type="button" class="start-btn" id="start-btn" aria-expanded="false" aria-controls="start-menu">
            <span class="win-logo-grid" aria-hidden="true"><span></span><span></span><span></span><span></span></span>
            <span>Пуск</span>
          </button>
          <button type="button" class="tb-pill tb-pill-btn" id="tb-dict-btn" title="Открыть полный словарь терминов">📖 Словарь</button>
        </div>

        <div class="taskbar-center" id="taskbar-windows" role="group" aria-label="Открытые окна"></div>

        <div class="taskbar-right">
          <span class="tb-pill tb-hide-sm" id="tb-bus" title="Состояние виртуальной шины ОС">CPU 12% · PKT 0</span>
          <button type="button" class="tb-pill tb-pill-btn" id="tb-rank-btn" title="Открыть карту всех миссий">🏆 0 XP</button>
          <button type="button" class="tb-pill tb-pill-btn" id="tb-theme-btn" aria-pressed="false" title="Переключить Светлую и Тёмную тему">☀️ Светлая</button>
          <button type="button" class="tb-pill tb-pill-btn" id="tb-sound-btn" aria-pressed="true" title="Включить или выключить звук">🔊</button>
          <div class="tb-clock" aria-label="Часы системы">
            <div id="tb-time">--:--</div>
            <div class="tb-clock-date" id="tb-date">--.--.----</div>
          </div>
        </div>
      </footer>
    </div>

    <div class="toast-stack" id="toast-stack" aria-live="polite"></div>

    <!-- Нативное модальное окно <dialog> карты всех 14 миссий -->
    <dialog class="os-dialog" id="campaign-dialog" aria-labelledby="camp-dialog-title">
      <div class="dialog-head">
        <h1 id="camp-dialog-title">🗺️ Кампания инженера: От 1 бита до облака и ИИ (${totalM} миссий)</h1>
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

  // Синхронизируем обои и кнопку темы (по умолчанию — Светлая Daylight Mica)
  const osShell = document.getElementById('os-shell');
  const themeBtn = document.getElementById('tb-theme-btn');

  function syncThemeUi() {
    const dark = theme.isDark();
    osShell.style.backgroundImage = `url("${theme.getWallpaperUri()}")`;
    themeBtn.textContent = dark ? '🌙 Тёмная' : '☀️ Светлая';
    themeBtn.setAttribute('aria-pressed', String(dark));
  }
  syncThemeUi();
  theme.subscribe(syncThemeUi);

  themeBtn.addEventListener('click', () => {
    sound.click();
    theme.toggle();
  });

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
        <div style="font-size:12px;color:var(--text-dim)">💡 ${next.hint}</div>
      `;
      openBtn.hidden = false;
      openBtn.dataset.targetApp = next.appId;
    } else {
      card.innerHTML = `
        <div class="mentor-step-label" style="color:var(--ok)">🏆 ВСЕ ${total} МИССИЙ ПРОЙДЕНЫ!</div>
        <div class="mentor-mission-name">Ты прошёл полный путь от 1 бита до 100 000 пользователей!</div>
        <p class="mentor-mission-goal">Ты полностью готов собирать, защищать и масштабировать экосистему Neuromorphia на своём VPS в РФ.</p>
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
            <span style="font-family:var(--font-mono);font-size:12px;color:var(--amber);font-weight:700">+${m.xp} XP</span>
            <button type="button" class="btn btn-sm btn-primary" data-launch="${m.appId}">Открыть</button>
          </div>
        </div>
        <div style="font-size:13px;color:var(--text-muted)">${m.goal}</div>
        <div style="font-size:12.5px;color:var(--text-dim)"><strong>Суть:</strong> ${m.lesson}</div>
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
      <div style="font-weight:700;font-size:13.5px;color:var(--accent)">${title}</div>
      <div style="font-size:12.5px;color:var(--text-main)">${text}</div>
    `;
    toastStack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 5200);
  }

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
  document.getElementById('mw-open-dict').addEventListener('click', () => launchApp('encyclopedia'));
  document.getElementById('tb-dict-btn').addEventListener('click', () => launchApp('encyclopedia'));
  document.getElementById('sm-open-map').addEventListener('click', openCampaignModal);
  document.getElementById('tb-rank-btn').addEventListener('click', openCampaignModal);

  document.getElementById('camp-reset-btn').addEventListener('click', () => {
    osState.resetProgress();
    campaignDialog.close();
    showToast('Прогресс сброшен', `Можно пройти все ${MISSIONS.length} миссий с нуля!`);
  });

  const soundBtn = document.getElementById('tb-sound-btn');
  soundBtn.textContent = sound.enabled ? '🔊' : '🔇';
  soundBtn.setAttribute('aria-pressed', String(sound.enabled));
  soundBtn.addEventListener('click', () => {
    const on = sound.toggle();
    soundBtn.textContent = on ? '🔊' : '🔇';
    soundBtn.setAttribute('aria-pressed', String(on));
  });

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

  const bootBar = document.getElementById('boot-bar-fill');
  const bootOverlay = document.getElementById('boot-overlay');
  requestAnimationFrame(() => {
    bootBar.style.width = '100%';
  });
  setTimeout(() => {
    bootOverlay.classList.add('is-hidden');
    setTimeout(() => bootOverlay.remove(), 380);
    const next = osState.getNextMission();
    launchApp(next ? next.appId : 'bitAtom');
  }, 540);
}

initOS();
