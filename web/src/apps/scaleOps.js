// Приложение 9: Масштабирование & Облако (ScaleOps.exe)
// Ползунок нагрузки: 10 -> 100 000 одновременных пользователей + живая Canvas-симуляция трафика
// + 4 реальных архитектурных апгрейда + расчёт стоимости на российских VPS в ₽/мес!

import { sound } from '../core/sound.js';
import { osState } from '../core/state.js';

const LOAD_STEPS = [10, 200, 1000, 10000, 100000];

export function mountScaleOps(container) {
  let loadIdx = 0;
  const upgrades = {
    redisQueue: false,
    loadBalancer: false,
    s3Cdn: false,
    readReplicas: false,
  };
  let rafId = null;
  const particles = [];

  container.innerHTML = `
    <p class="app-lead">
      Покрути ползунок онлайна от <strong>10 друзей</strong> до <strong>100 000 игроков</strong> — смотри, какое звено архитектуры начинает «краснеть» первым, и включай инженерные апгрейды!
    </p>

    <div class="panel" style="margin-bottom:12px">
      <div class="field-row" style="align-items:center">
        <div class="field" style="flex:2">
          <label for="sc-slider">Одновременно онлайн на <code>neuromorphia.ru</code>: <strong id="sc-users-lbl" style="color:var(--accent);font-size:15px">10 пользователей</strong></label>
          <input id="sc-slider" type="range" min="0" max="4" step="1" value="0" />
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <span class="badge badge-ok" id="sc-lat-badge">Задержка: 28 ms</span>
          <span class="badge badge-ok" id="sc-err-badge">Ошибки: 0%</span>
          <span class="badge badge-warn" id="sc-cost-badge">Бюджет: ~1 500 ₽/мес</span>
        </div>
      </div>
      <canvas id="sc-canvas" class="canvas-frame" width="880" height="175"></canvas>
    </div>

    <div class="app-grid-2">
      <div class="panel">
        <h3 class="panel-title"><span>🛠️ Инженерные апгрейды архитектуры</span></h3>
        <label style="display:flex;gap:8px;align-items:flex-start;cursor:pointer;font-size:13px">
          <input type="checkbox" data-upg="redisQueue" />
          <span><strong>1. Redis + Фоновые ИИ-воркеры</strong> (+1 000 ₽/мес)<br><span style="color:var(--text-muted);font-size:12px">Выносит долгую генерацию музыки и LLM из FastAPI, чтобы сайт не зависал на 15 сек.</span></span>
        </label>
        <label style="display:flex;gap:8px;align-items:flex-start;cursor:pointer;font-size:13px">
          <input type="checkbox" data-upg="loadBalancer" />
          <span><strong>2. Балансировщик + 4× копии FastAPI/Node</strong> (+5 500 ₽/мес)<br><span style="color:var(--text-muted);font-size:12px">Горизонтальное масштабирование: делит тысячи HTTP/WS запросов между 4 серверами.</span></span>
        </label>
        <label style="display:flex;gap:8px;align-items:flex-start;cursor:pointer;font-size:13px">
          <input type="checkbox" data-upg="s3Cdn" />
          <span><strong>3. S3-хранилище + CDN для музыки и ассетов</strong> (+2 500 ₽/мес)<br><span style="color:var(--text-muted);font-size:12px">Тяжёлые MP3 и JS раздаются напрямую из S3/CDN, снимая 70% трафика с бэкенда.</span></span>
        </label>
        <label style="display:flex;gap:8px;align-items:flex-start;cursor:pointer;font-size:13px">
          <input type="checkbox" data-upg="readReplicas" />
          <span><strong>4. PostgreSQL Read Replicas + PgBouncer</strong> (+9 000 ₽/мес)<br><span style="color:var(--text-muted);font-size:12px">Запись идёт в Master БД, а десятки тысяч чтений — в копии-реплики.</span></span>
        </label>
      </div>

      <div class="panel">
        <h3 class="panel-title"><span>🩺 Диагноз архитектора</span></h3>
        <div class="callout callout-ok" id="sc-diagnosis">
          На 10 пользователях один скромный российский VPS (2–4 vCPU, 4–8 GB RAM) справляется с огромным запасом!
        </div>
        <pre class="code-box" id="sc-metrics-box"></pre>
      </div>
    </div>
  `;

  const slider = container.querySelector('#sc-slider');
  const usersLbl = container.querySelector('#sc-users-lbl');
  const latBadge = container.querySelector('#sc-lat-badge');
  const errBadge = container.querySelector('#sc-err-badge');
  const costBadge = container.querySelector('#sc-cost-badge');
  const diagEl = container.querySelector('#sc-diagnosis');
  const metricsBox = container.querySelector('#sc-metrics-box');
  const canvas = container.querySelector('#sc-canvas');
  const ctx = canvas.getContext('2d');

  function calcMetrics() {
    const users = LOAD_STEPS[loadIdx];
    let cost = 1500;
    if (upgrades.redisQueue) cost += 1000;
    if (upgrades.loadBalancer) cost += 5500;
    if (upgrades.s3Cdn) cost += 2500;
    if (upgrades.readReplicas) cost += 9000;

    let latency = 24;
    let errors = 0;
    const bottlenecks = [];

    if (users >= 1000 && !upgrades.redisQueue) {
      latency += 4200;
      errors += 18;
      bottlenecks.push('ИИ-запросы и музыка блокируют главный поток FastAPI — включи Redis + Фоновые воркеры!');
    }
    if (users >= 10000 && !upgrades.loadBalancer) {
      latency += 2800;
      errors += 34;
      bottlenecks.push('Один сервер захлебнулся по CPU — нужен Балансировщик + горизонтальные реплики!');
    }
    if (users >= 10000 && !upgrades.s3Cdn) {
      latency += 1100;
      errors += 12;
      bottlenecks.push('Отдача MP3/картинок забила канал VPS — вынеси медиа в S3 + CDN!');
    }
    if (users >= 100000 && !upgrades.readReplicas) {
      latency += 3500;
      errors += 41;
      bottlenecks.push('Единственный PostgreSQL перегружен чтениями — добавь Read Replicas + Connection Pooler!');
    }

    if (bottlenecks.length === 0) {
      latency = users <= 200 ? 28 : users <= 1000 ? 45 : users <= 10000 ? 68 : 92;
    }

    return { users, cost, latency, errors: Math.min(99, errors), bottlenecks };
  }

  function updateUI() {
    const m = calcMetrics();
    usersLbl.textContent = `${m.users.toLocaleString('ru-RU')} пользователей`;

    latBadge.textContent = `Задержка: ${m.latency >= 1000 ? (m.latency / 1000).toFixed(1) + ' сек' : m.latency + ' ms'}`;
    latBadge.className = `badge ${m.latency <= 150 ? 'badge-ok' : m.latency <= 1000 ? 'badge-warn' : 'badge-err'}`;

    errBadge.textContent = `Ошибки 503: ${m.errors}%`;
    errBadge.className = `badge ${m.errors === 0 ? 'badge-ok' : 'badge-err'}`;

    costBadge.textContent = `VPS в РФ: ~${m.cost.toLocaleString('ru-RU')} ₽/мес`;

    if (m.bottlenecks.length === 0) {
      diagEl.className = 'callout callout-ok';
      diagEl.innerHTML =
        m.users === 100000
          ? '<strong>🏆 Блестяще!</strong> Твоя архитектура держит шторм из <strong>100 000 онлайн</strong> с задержкой 92 ms и 0% ошибок!'
          : `<strong>✅ Система стабильна!</strong> На ${m.users.toLocaleString('ru-RU')} юзерах узких мест нет. Попробуй поднять ползунок ещё выше!`;
      if (m.users === 100000) {
        osState.completeMission('m10_scale_cloud');
      }
    } else {
      diagEl.className = 'callout callout-err';
      diagEl.innerHTML = `<strong>🔥 Узкое место!</strong><br>• ${m.bottlenecks.join('<br>• ')}`;
    }

    metricsBox.textContent =
      `Активных узлов:  1 Caddy/LB + ${upgrades.loadBalancer ? '4× FastAPI + 2× Node' : '1× FastAPI + 1× Node'}\n` +
      `Медиа/Музыка:    ${upgrades.s3Cdn ? 'S3 Object Storage + CDN' : 'Локальный диск VPS'}\n` +
      `Фоновые задачи:  ${upgrades.redisQueue ? 'Redis Queue + Async AI Workers' : 'Синхронно (блокирует сайт!)'}\n` +
      `База данных:     ${upgrades.readReplicas ? 'PostgreSQL Master + 2 Read Replicas' : '1× PostgreSQL 16 + pgvector'}`;
  }

  slider.addEventListener('input', () => {
    loadIdx = Number(slider.value);
    sound.click();
    updateUI();
  });

  container.querySelectorAll('[data-upg]').forEach((cb) => {
    cb.addEventListener('change', () => {
      upgrades[cb.dataset.upg] = cb.checked;
      sound.bitFlip(cb.checked);
      updateUI();
    });
  });

  function animate() {
    const m = calcMetrics();
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#090f16';
    ctx.fillRect(0, 0, w, h);

    // Спавним частицы трафика пропорционально нагрузке
    const spawnChance = [0.06, 0.14, 0.28, 0.52, 0.85][loadIdx];
    if (Math.random() < spawnChance && particles.length < 75) {
      particles.push({
        x: 68,
        y: 35 + Math.random() * (h - 70),
        vx: 2.8 + Math.random() * 2.2,
        failed: Math.random() * 100 < m.errors,
      });
    }

    // Блоки архитектуры
    const nodes = [
      { x: 38, y: 88, label: `${m.users >= 1000 ? (m.users / 1000) + 'K' : m.users}`, sub: 'Юзеры', col: '#38bdf8' },
      { x: 230, y: 88, label: upgrades.loadBalancer ? 'LB + Caddy' : 'Caddy :443', sub: upgrades.s3Cdn ? '+ S3 CDN' : 'Proxy', col: '#2dd4bf' },
      { x: 455, y: 58, label: upgrades.loadBalancer ? '4× API Nodes' : '1× FastAPI', sub: 'Бэкенд', col: m.errors > 20 && !upgrades.loadBalancer ? '#fb7185' : '#22c55e' },
      { x: 455, y: 126, label: upgrades.redisQueue ? 'Redis + AI' : 'ИИ в потоке', sub: upgrades.redisQueue ? 'Очередь' : 'Тормоз!', col: m.users >= 1000 && !upgrades.redisQueue ? '#fb7185' : '#f59e0b' },
      { x: 720, y: 88, label: upgrades.readReplicas ? 'PG Master+2R' : '1× Postgres', sub: 'pgvector', col: m.users >= 100000 && !upgrades.readReplicas ? '#fb7185' : '#2dd4bf' },
    ];

    // Связи
    ctx.strokeStyle = 'rgba(158, 178, 199, 0.22)';
    ctx.lineWidth = 2;
    [
      [0, 1], [1, 2], [1, 3], [2, 4], [3, 4],
    ].forEach(([a, b]) => {
      ctx.beginPath();
      ctx.moveTo(nodes[a].x + 50, nodes[a].y);
      ctx.lineTo(nodes[b].x - 50, nodes[b].y);
      ctx.stroke();
    });

    // Частицы
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      if (p.failed && p.x > 420) {
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        if (p.x > 490) particles.splice(i, 1);
      } else {
        ctx.fillStyle = '#2dd4bf';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        if (p.x > 730) particles.splice(i, 1);
      }
    }

    // Рисуем блоки поверх частиц
    for (const n of nodes) {
      ctx.fillStyle = '#131d29';
      ctx.strokeStyle = n.col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(n.x - 56, n.y - 24, 112, 48, 9);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#edf4fb';
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(n.label, n.x, n.y - 2);
      ctx.fillStyle = '#9eb2c7';
      ctx.font = '10.5px Consolas, monospace';
      ctx.fillText(n.sub, n.x, n.y + 14);
    }

    rafId = requestAnimationFrame(animate);
  }

  updateUI();
  rafId = requestAnimationFrame(animate);
  return () => {
    if (rafId) cancelAnimationFrame(rafId);
  };
}
