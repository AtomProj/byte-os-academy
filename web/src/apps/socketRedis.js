// Приложение 4: Реалтайм-Студия (SocketRedis.exe)
// 1) Живая гонка на Canvas: HTTP Polling (опрос каждую секунду) vs WebSocket (постоянный канал)
// 2) Чат Игрока А (Worker #1) <-> Redis Pub/Sub <-> Игрока Б (Worker #2)
// 3) Инспектор Redis RAM с живыми таймерами TTL (5-минутные коды входа и Rate Limit)

import { sound } from '../core/sound.js';
import { osState } from '../core/state.js';

export function mountSocketRedis(container) {
  let raceRunning = false;
  let rafId = null;
  let pollTicks = 0;
  let pollCount = 0;
  let wsFrames = 1; // 1 handshake
  const pollPulses = [];
  const wsPulses = [];

  const redisKeys = [
    { key: 'online:user:42', val: 'room:synapse-7 (Alex)', ttl: 120 },
    { key: 'ratelimit:ip:185.4.12.9', val: '3 / 60 req/min', ttl: 48 },
    { key: 'queue:ai_music', val: '0 jobs waiting', ttl: null },
  ];

  container.innerHTML = `
    <p class="app-lead">
      Посмотри глазами, почему для живых чатов <em>NeuroMorph</em> и боёв <em>Synapse Wars</em> обычный HTTP задыхается, а <strong>WebSocket + Redis</strong> доставляют события за 12 миллисекунд!
    </p>

    <div class="panel" style="margin-bottom:12px">
      <h3 class="panel-title">
        <span>🏁 Живая гонка: HTTP Polling vs WebSocket (wss://)</span>
        <div style="display:flex;gap:8px;align-items:center">
          <span class="badge badge-warn" id="sr-poll-stat">Polling: 0 лишних запросов</span>
          <span class="badge badge-ok" id="sr-ws-stat">WebSocket: 1 канал</span>
          <button type="button" class="btn btn-sm btn-primary" id="sr-race-btn">▶ Запустить гонку</button>
        </div>
      </h3>
      <canvas id="sr-canvas" class="canvas-frame" width="880" height="150"></canvas>
    </div>

    <div class="app-grid-2">
      <div class="panel">
        <h3 class="panel-title">
          <span>📻 Чат через Redis Pub/Sub (2 разных воркера)</span>
        </h3>
        <div style="font-size:12px;color:var(--text-muted)">
          Игрок А подключён к <code>FastAPI Worker #1</code>, а Игрок Б — к <code>Worker #2</code>. Их связывает общая рация <strong>Redis Pub/Sub</strong>:
        </div>
        <div class="field-row">
          <div class="field">
            <label for="sr-chat-input">Сообщение от Игрока А (Worker #1):</label>
            <input id="sr-chat-input" class="input" value="Залп из Нейро-Базуки в портал A!" />
          </div>
          <button type="button" class="btn btn-primary" id="sr-chat-send">Отправить по WS</button>
        </div>
        <pre class="code-box" id="sr-chat-log" style="min-height:130px">[Окно Игрока Б · Worker #2] WebSocket подключён (wss://neuromorphia.ru/ws)</pre>
      </div>

      <div class="panel">
        <h3 class="panel-title">
          <span>📌 Доска стикеров Redis (в оперативной памяти RAM)</span>
          <button type="button" class="btn btn-sm btn-amber" id="sr-add-otp">+ Код входа (TTL 15с)</button>
        </h3>
        <div style="overflow-x:auto">
          <table class="data-table">
            <thead>
              <tr>
                <th scope="col">Ключ Redis</th>
                <th scope="col">Значение</th>
                <th scope="col">Таймер TTL</th>
              </tr>
            </thead>
            <tbody id="sr-redis-tbody"></tbody>
          </table>
        </div>
        <div class="callout" style="font-size:12px">
          Когда таймер <code>TTL</code> доходит до <strong>0с</strong>, Redis сам удаляет одноразовый код — не нужно засорять PostgreSQL!
        </div>
      </div>
    </div>
  `;

  const canvas = container.querySelector('#sr-canvas');
  const ctx = canvas.getContext('2d');
  const raceBtn = container.querySelector('#sr-race-btn');
  const pollStat = container.querySelector('#sr-poll-stat');
  const wsStat = container.querySelector('#sr-ws-stat');
  const chatInput = container.querySelector('#sr-chat-input');
  const chatLog = container.querySelector('#sr-chat-log');
  const redisTbody = container.querySelector('#sr-redis-tbody');

  function renderRedis() {
    redisTbody.innerHTML = '';
    for (const item of redisKeys) {
      const tr = document.createElement('tr');
      const ttlHtml =
        item.ttl === null
          ? '<span class="badge">∞</span>'
          : `<span class="badge ${item.ttl <= 5 ? 'badge-err' : 'badge-warn'}">${item.ttl} сек</span>`;
      tr.innerHTML = `
        <td style="font-family:var(--font-mono);color:var(--accent)">${item.key}</td>
        <td style="font-family:var(--font-mono)">${item.val}</td>
        <td>${ttlHtml}</td>
      `;
      redisTbody.appendChild(tr);
    }
  }

  const ttlTimer = setInterval(() => {
    let changed = false;
    for (let i = redisKeys.length - 1; i >= 0; i--) {
      if (redisKeys[i].ttl !== null) {
        redisKeys[i].ttl -= 1;
        changed = true;
        if (redisKeys[i].ttl <= 0) {
          redisKeys.splice(i, 1);
        }
      }
    }
    if (changed) renderRedis();
  }, 1000);

  container.querySelector('#sr-add-otp').addEventListener('click', () => {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    sound.click();
    redisKeys.unshift({
      key: `otp:alex@mail.ru`,
      val: `code=${code}`,
      ttl: 15,
    });
    renderRedis();
  });

  function drawRace() {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#090f16';
    ctx.fillRect(0, 0, w, h);

    // Верхняя дорожка: HTTP Polling
    const y1 = 44;
    const y2 = 108;
    const xL = 135;
    const xR = w - 135;

    // Узлы слева и справа
    [
      [y1, 'HTTP Polling', 'Сервер (устал)', '#f59e0b'],
      [y2, 'WebSocket', 'Сервер (спокоен)', '#2dd4bf'],
    ].forEach(([y, leftTxt, rightTxt, col]) => {
      ctx.strokeStyle = y === y2 ? 'rgba(45, 212, 191, 0.45)' : 'rgba(245, 158, 11, 0.22)';
      ctx.lineWidth = y === y2 ? 6 : 2;
      ctx.setLineDash(y === y1 ? [6, 6] : []);
      ctx.beginPath();
      ctx.moveTo(xL, y);
      ctx.lineTo(xR, y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#15202d';
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(14, y - 20, 116, 40, 8);
      ctx.roundRect(w - 130, y - 20, 116, 40, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#edf4fb';
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(leftTxt, 72, y + 4);
      ctx.fillText(rightTxt, w - 72, y + 4);
    });

    // Импульсы Polling
    for (const p of pollPulses) {
      const x = xL + p.t * (xR - xL);
      ctx.fillStyle = p.dir > 0 ? '#f59e0b' : '#94a3b8';
      ctx.beginPath();
      ctx.arc(x, y1, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '10px Consolas, monospace';
      ctx.fillStyle = '#fde68a';
      ctx.fillText(p.dir > 0 ? 'Есть новое?' : 'Пусто (200)', x, y1 - 12);
    }

    // Импульсы WebSocket
    for (const p of wsPulses) {
      const x = xL + p.t * (xR - xL);
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.roundRect(x - 36, y2 - 11, 72, 22, 6);
      ctx.fill();
      ctx.fillStyle = '#041711';
      ctx.font = '700 10.5px Consolas, monospace';
      ctx.fillText('PUSH 12ms', x, y2 + 4);
    }
  }

  function tickRace() {
    if (!raceRunning) return;
    pollTicks += 1;
    if (pollTicks % 32 === 0) {
      pollCount += 1;
      pollPulses.push({ t: 0, dir: 1 });
      pollStat.textContent = `Polling: ${pollCount} пустых GET-запросов`;
    }
    if (pollTicks % 140 === 0) {
      wsFrames += 1;
      wsPulses.push({ t: 1, dir: -1 });
      wsStat.textContent = `WebSocket: 1 канал · ${wsFrames} мгнов. кадров`;
    }

    for (let i = pollPulses.length - 1; i >= 0; i--) {
      pollPulses[i].t += pollPulses[i].dir * 0.025;
      if (pollPulses[i].t >= 1) pollPulses[i].dir = -1;
      else if (pollPulses[i].t <= 0) pollPulses.splice(i, 1);
    }
    for (let i = wsPulses.length - 1; i >= 0; i--) {
      wsPulses[i].t += wsPulses[i].dir * 0.04;
      if (wsPulses[i].t <= 0) wsPulses.splice(i, 1);
    }

    drawRace();
    rafId = requestAnimationFrame(tickRace);
  }

  raceBtn.addEventListener('click', () => {
    raceRunning = !raceRunning;
    sound.click();
    raceBtn.textContent = raceRunning ? '⏸ Пауза' : '▶ Запустить гонку';
    if (raceRunning) {
      osState.setMissionFlag('wsRaceRan');
      wsPulses.push({ t: 1, dir: -1 });
      tickRace();
    }
  });

  container.querySelector('#sr-chat-send').addEventListener('click', () => {
    const msg = chatInput.value.trim();
    if (!msg) return;
    sound.packetSend();
    osState.bumpPacket(7);
    osState.setMissionFlag('redisChatSent');
    wsFrames += 1;
    wsPulses.push({ t: 1, dir: -1 });
    wsStat.textContent = `WebSocket: 1 канал · ${wsFrames} кадров`;
    drawRace();

    const t = new Date().toLocaleTimeString('ru-RU');
    chatLog.textContent =
      `[${t}] Игрок А ─WS→ Worker #1\n` +
      `[${t}] Worker #1 ─PUBLISH room:main→ Redis Pub/Sub\n` +
      `[${t}] Redis ─PUSH (9 ms)→ Worker #2 ─WS→ Игрок Б: «${msg}»\n\n` +
      chatLog.textContent;
  });

  drawRace();
  renderRedis();

  return () => {
    raceRunning = false;
    if (rafId) cancelAnimationFrame(rafId);
    clearInterval(ttlTimer);
  };
}
