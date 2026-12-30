// Приложение 7: Докер-Порт (DockerShip.exe)
// Наглядно показывает:
// 1) Как собирается Docker Image по слоям из Dockerfile
// 2) Как docker-compose поднимает весь стек Neuromorphia в изолированных контейнерах
// 3) Как Caddy (:443) маршрутизирует / -> NeuroMorph и /games/synapse-wars -> Node.js
// 4) Почему хакер из интернета НЕ может достучаться до PostgreSQL :5432 внутри приватной сети!

import { sound } from '../core/sound.js';
import { osState } from '../core/state.js';

const CONTAINERS = [
  { name: 'caddy', image: 'caddy:2-alpine', port: ':443 (ОТКРЫТ)', zone: 'public', role: 'Reverse Proxy + HTTPS Let’s Encrypt' },
  { name: 'fastapi', image: 'neuromorph-api:v1', port: ':8000 (внутр.)', zone: 'private', role: 'Python 3.12 · Портал, Чат, RAG, Auth' },
  { name: 'synapse-wars', image: 'synapse-wars:v2.1', port: ':8080 (внутр.)', zone: 'private', role: 'Node.js 22 · Worms-артиллерия' },
  { name: 'postgres', image: 'pgvector/pgvector:pg16', port: ':5432 (СКРЫТ)', zone: 'private', role: 'Единая БД + векторы (Volume на SSD)' },
  { name: 'redis', image: 'redis:7-alpine', port: ':6379 (СКРЫТ)', zone: 'private', role: 'Pub/Sub чатов, TTL-коды, очередь ИИ' },
  { name: 'ai-worker', image: 'neuromorph-worker:v1', port: 'без порта', zone: 'private', role: 'Фоновая генерация музыки и LLM' },
];

export function mountDockerShip(container) {
  let builtLayers = 0;

  container.innerHTML = `
    <p class="app-lead">
      <strong>Docker</strong> упаковывает каждую программу со всеми её версиями библиотек в отдельный контейнер, а <strong>docker-compose</strong> связывает их в единую закрытую сеть на твоём российском VPS.
    </p>

    <div class="app-grid-2" style="margin-bottom:12px">
      <div class="panel">
        <h3 class="panel-title">
          <span>🧱 1. Сборка образа (<code>Dockerfile</code>)</span>
          <span class="badge badge-accent" id="dk-layer-badge">0 / 4 слоёв</span>
        </h3>
        <pre class="code-box" id="dk-dockerfile">  1. FROM python:3.12-slim          # чистый Linux + Python 3.12
  2. COPY pyproject.toml .          # копируем список пакетов
  3. RUN pip install .              # ставим FastAPI, SQLAlchemy (кэш!)
  4. COPY backend/ ./backend/       # кладём наш код в образ</pre>
        <div class="field-row">
          <button type="button" class="btn btn-primary btn-sm" id="dk-build-btn">🔨 Собрать Image (docker build)</button>
          <button type="button" class="btn btn-amber btn-sm" id="dk-up-btn">🐳 Запустить docker-compose up</button>
        </div>
      </div>

      <div class="panel">
        <h3 class="panel-title">
          <span>🛡️ 2. Проверка маршрутов и фаервола VPS</span>
        </h3>
        <div style="display:grid;gap:8px">
          <button type="button" class="btn btn-sm" id="dk-test-portal">🌐 HTTPS: neuromorphia.ru/api/players → FastAPI</button>
          <button type="button" class="btn btn-sm" id="dk-test-worms">💣 HTTPS: neuromorphia.ru/games/synapse-wars → Node.js</button>
          <button type="button" class="btn btn-danger btn-sm" id="dk-test-hack">☠️ Атака из интернета напрямую на Postgres :5432</button>
        </div>
        <pre class="code-box" id="dk-net-log" style="min-height:92px">Сначала запусти стек кнопкой «🐳 Запустить docker-compose up», а затем проверь маршрутизацию и защиту БД!</pre>
      </div>
    </div>

    <div class="panel">
      <h3 class="panel-title">
        <span>🚢 Контейнеры на VPS (приватная сеть <code>neuromorphia_net</code>)</span>
        <span class="badge" id="dk-fleet-badge">Остановлено</span>
      </h3>
      <div class="app-grid-3" id="dk-grid"></div>
    </div>
  `;

  const layerBadge = container.querySelector('#dk-layer-badge');
  const dockerfileBox = container.querySelector('#dk-dockerfile');
  const fleetBadge = container.querySelector('#dk-fleet-badge');
  const grid = container.querySelector('#dk-grid');
  const netLog = container.querySelector('#dk-net-log');

  const lines = [
    'FROM python:3.12-slim          # чистый Linux + Python 3.12',
    'COPY pyproject.toml .          # копируем список пакетов',
    'RUN pip install .              # ставим FastAPI, SQLAlchemy (кэш!)',
    'COPY backend/ ./backend/       # кладём наш код в образ',
  ];

  function renderDockerfile() {
    layerBadge.textContent = `${builtLayers} / 4 слоёв`;
    dockerfileBox.textContent = lines
      .map((l, i) => `${i < builtLayers ? '✅' : '⬜'} ${i + 1}. ${l}`)
      .join('\n');
  }

  function renderFleet() {
    fleetBadge.className = `badge ${osState.dockerRunning ? 'badge-ok' : 'badge-warn'}`;
    fleetBadge.textContent = osState.dockerRunning ? '🟢 6 / 6 контейнеров UP' : 'Остановлено';
    grid.innerHTML = '';

    for (const c of CONTAINERS) {
      const card = document.createElement('div');
      card.className = 'panel';
      card.style.padding = '10px 12px';
      const statusCls = osState.dockerRunning ? 'badge-ok' : '';
      const zoneTag =
        c.zone === 'public'
          ? '<span class="badge badge-warn">🌍 Публичный вход</span>'
          : '<span class="badge badge-accent">🔒 Приватная сеть</span>';
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
          <strong style="font-family:var(--font-mono)">${c.name}</strong>
          <span class="badge ${statusCls}">${osState.dockerRunning ? 'UP' : 'STOP'}</span>
        </div>
        <div style="font-family:var(--font-mono);font-size:11px;color:var(--text-dim)">${c.image} · ${c.port}</div>
        <div style="font-size:12px;color:var(--text-muted)">${c.role}</div>
        <div>${zoneTag}</div>
      `;
      grid.appendChild(card);
    }
  }

  container.querySelector('#dk-build-btn').addEventListener('click', () => {
    sound.click();
    builtLayers = 0;
    renderDockerfile();
    const t = setInterval(() => {
      builtLayers += 1;
      sound.bitFlip(true);
      renderDockerfile();
      if (builtLayers >= 4) {
        clearInterval(t);
        sound.success();
      }
    }, 240);
  });

  container.querySelector('#dk-up-btn').addEventListener('click', () => {
    builtLayers = 4;
    osState.dockerRunning = true;
    osState.setMissionFlag('dockerStarted');
    osState.emit('docker-change');
    sound.success();
    renderDockerfile();
    renderFleet();
    netLog.textContent =
      `🐳 docker compose up -d\n` +
      `✔ Создана внутренняя сеть neuromorphia_net\n` +
      `✔ Подняты 6 контейнеров. Снаружи доступен ТОЛЬКО Caddy :443!`;
  });

  function requireRunning() {
    if (!osState.dockerRunning) {
      sound.error();
      netLog.textContent = '⚠️ Контейнеры ещё остановлены! Нажми «🐳 Запустить docker-compose up».';
      return false;
    }
    return true;
  }

  container.querySelector('#dk-test-portal').addEventListener('click', () => {
    if (!requireRunning()) return;
    sound.success();
    osState.bumpPacket(8);
    netLog.textContent =
      `1) Браузер ─HTTPS :443→ Caddy (расшифровал TLS Let's Encrypt)\n` +
      `2) Caddy увидел путь /api/* ─внутр. сеть→ fastapi:8000\n` +
      `3) fastapi:8000 ─внутр. сеть→ postgres:5432 (SELECT * FROM users)\n` +
      `✅ 200 OK — оба сервиса работали внутри приватной сети, база не светилась в интернете!`;
  });

  container.querySelector('#dk-test-worms').addEventListener('click', () => {
    if (!requireRunning()) return;
    sound.success();
    osState.bumpPacket(8);
    netLog.textContent =
      `1) Браузер ─HTTPS :443→ Caddy\n` +
      `2) Caddy увидел путь /games/synapse-wars ─→ synapse-wars:8080 (Node.js с BASE_PATH)\n` +
      `3) Общая HttpOnly-кука от neuromorphia.ru подошла сразу без повторного входа!\n` +
      `✅ 200 OK — Python-портал и Node.js-Worms живут на одном домене!`;
  });

  container.querySelector('#dk-test-hack').addEventListener('click', () => {
    if (!requireRunning()) return;
    sound.success();
    osState.setMissionFlag('firewallTested');
    netLog.textContent =
      `☠️ Хакер пытается подключиться: psql -h 185.x.x.x -p 5432 -U postgres\n` +
      `🛡️ ФАЕРВОЛ VPS (UFW) + DOCKER NETWORK: CONNECTION REFUSED / DROP!\n` +
      `✅ Порт 5432 НЕ проброшен наружу (нет ports: "5432:5432" в prod compose).\n` +
      `   Достучаться до PostgreSQL могут ТОЛЬКО контейнеры fastapi и synapse-wars внутри Docker!`;
  });

  renderDockerfile();
  renderFleet();
}
