// Приложение: Реалтайм-Студия (SocketRedis.exe)
// 1) Живая гонка на Canvas: HTTP Polling (опрос каждую секунду) vs WebSocket (постоянный канал)
// 2) Чат Игрока А (Worker #1) <-> Redis Pub/Sub <-> Игрока Б (Worker #2)
// 3) Инспектор Redis RAM с живыми таймерами TTL (одноразовые коды входа и Rate Limit)
// 4) Фоновая очередь Redis -> AI-Воркер -> Облако S3 (генерация трека без зависания сайта!)

import { sound } from '../core/sound.js';
import { osState } from '../core/state.js';
import { theme } from '../core/theme.js';

export function mountSocketRedis(container) {
  let raceRunning = false;
  let rafId = null;
  let pollTicks = 0;
  let pollCount = 0;
  let wsFrames = 1;
  const pollPulses = [];
  const wsPulses = [];
  const jobTimers = [];
  let jobSeq = 100;

  const redisKeys = [
    { key: 'online:user:42', val: 'room:synapse-7 (Alex)', ttl: 120 },
    { key: 'ratelimit:ip:185.4.12.9', val: '3 / 60 req/min', ttl: 48 },
    { key: 'queue:ai_music', val: '0 задач в очереди', ttl: null },
  ];

  container.innerHTML = `
    <p class="app-lead">
      Посмотри глазами, почему для живых чатов <em>NeuroMorph</em> и боёв <em>Synapse Wars</em> обычный HTTP задыхается, а связка <strong>WebSocket + Redis + Фоновая очередь + S3</strong> держит всё мгновенным!
    </p>

    <div class="panel" style="margin-bottom:12px">
      <h3 class="panel-title">
        <span>🏁 1. Живая гонка: HTTP Polling vs WebSocket (wss://)</span>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <span class="badge badge-warn" id="sr-poll-stat">Polling: 0 лишних запросов</span>
          <span class="badge badge-ok" id="sr-ws-stat">WebSocket: 1 канал</span>
          <button type="button" class="btn btn-sm btn-primary" id="sr-race-btn">▶ Запустить гонку</button>
        </div>
      </h3>
      <canvas id="sr-canvas" class="canvas-frame" width="880" height="150"></canvas>
    </div>

    <div class="app-grid-2" style="margin-bottom:12px">
      <div class="panel">
        <h3 class="panel-title">
          <span>📻 2. Чат через Redis Pub/Sub (2 разных воркера)</span>
        </h3>
        <div style="font-size:12.5px;color:var(--text-muted)">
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
          <span>📌 3. Доска стикеров Redis (в оперативной памяти RAM)</span>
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
        <div class="callout" style="font-size:12.5px">
          Когда таймер <code>TTL</code> доходит до <strong>0с</strong>, Redis сам удаляет одноразовый код — не нужно засорять PostgreSQL!
        </div>
      </div>
    </div>

    <div class="panel">
      <h3 class="panel-title">
        <span>🎵 4. Асинхронная очередь Redis → AI-Воркер → Облако S3</span>
        <span class="badge badge-accent" id="sr-queue-badge">Очередь свободна</span>
      </h3>
      <div class="field-row" style="align-items:flex-end">
        <div class="field" style="flex:2">
          <label for="sr-track-prompt">Промпт для ИИ-музыки (генерация занимает ~25 сек, но сайт НЕ зависает!):</label>
          <input id="sr-track-prompt" class="input" value="Спокойный киберпанк-эмбиент для арены Synapse Wars" />
        </div>
        <button type="button" class="btn btn-primary" id="sr-enqueue-btn">🎵 Заказать AI-трек в очередь</button>
      </div>
      <div style="display:grid;gap:6px">
        <div style="display:flex;justify-content:space-between;font-size:12px">
          <span id="sr-worker-stage" style="color:var(--text-muted)">Воркер ждёт задачи из <code>queue:ai_music</code>...</span>
          <strong id="sr-worker-pct" style="font-family:var(--font-mono)">0%</strong>
        </div>
        <div class="mentor-progress-track" style="height:10px">
          <div id="sr-worker-bar" class="mentor-progress-fill" style="width:0%"></div>
        </div>
      </div>
      <pre class="code-box" id="sr-queue-log" style="min-height:84px">Нажми «🎵 Заказать AI-трек в очередь» — FastAPI мгновенно ответит 202 Accepted за 8 мс, а тяжёлую работу сделает фоновый воркер и сохранит MP3 в S3!</pre>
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
  const queueBadge = container.querySelector('#sr-queue-badge');
  const trackPrompt = container.querySelector('#sr-track-prompt');
  const workerStage = container.querySelector('#sr-worker-stage');
  const workerPct = container.querySelector('#sr-worker-pct');
  const workerBar = container.querySelector('#sr-worker-bar');
  const queueLog = container.querySelector('#sr-queue-log');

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

  // Асинхронная очередь Redis -> Worker -> S3
  let activeJobs = 0;
  function updateQueueRedisRow() {
    const qRow = redisKeys.find((k) => k.key === 'queue:ai_music');
    if (qRow) {
      qRow.val = activeJobs > 0 ? `${activeJobs} задач(и) в работе` : '0 задач в очереди';
      renderRedis();
    }
  }

  container.querySelector('#sr-enqueue-btn').addEventListener('click', () => {
    const prompt = trackPrompt.value.trim() || 'Эмбиент Neuromorphia';
    jobSeq += 1;
    const jobId = `track_${jobSeq}`;
    activeJobs += 1;
    updateQueueRedisRow();
    sound.packetSend();
    osState.bumpPacket(6);

    queueBadge.className = 'badge badge-warn';
    queueBadge.textContent = `В работе: ${jobId}`;
    workerStage.innerHTML = `1) FastAPI мгновенно вернул <code>202 Accepted</code> (8 мс) и положил <code>${jobId}</code> в Redis!`;
    workerPct.textContent = '15%';
    workerBar.style.width = '15%';
    queueLog.textContent =
      `[0.008с] POST /api/music/generate → HTTP 202 Accepted {"job_id": "${jobId}"}\n` +
      `         ⚡ Сайт свободен! Ты можешь играть и общаться, пока воркер трудится в фоне.\n` +
      `[0.012с] Redis LPUSH queue:ai_music "${prompt.slice(0, 36)}..."`;

    const t1 = setTimeout(() => {
      workerStage.innerHTML = `2) Отдельный AI-Воркер забрал <code>${jobId}</code> из Redis и генерирует аудио (GPU)...`;
      workerPct.textContent = '60%';
      workerBar.style.width = '60%';
      queueLog.textContent += `\n[1.100с] AI-Worker: генерация нейросетевой дорожки (3.8 МБ MP3)...`;
      sound.click();
    }, 950);

    const t2 = setTimeout(() => {
      workerStage.innerHTML = `3) Загрузка готового MP3 в облачное хранилище <strong>S3</strong> и запись ссылки в PostgreSQL...`;
      workerPct.textContent = '88%';
      workerBar.style.width = '88%';
      queueLog.textContent += `\n[2.050с] S3 PUT s3://neuromorph-media/tracks/${jobId}.mp3 (3.8 МБ) → OK`;
    }, 1900);

    const t3 = setTimeout(() => {
      activeJobs = Math.max(0, activeJobs - 1);
      updateQueueRedisRow();
      workerStage.innerHTML = `✅ Готово! В PostgreSQL записан только короткий URL, а по WebSocket прилетел пуш!`;
      workerPct.textContent = '100%';
      workerBar.style.width = '100%';
      queueBadge.className = 'badge badge-ok';
      queueBadge.textContent = `Готово: ${jobId}.mp3`;
      sound.success();

      const url = `https://s3.neuromorphia.ru/tracks/${jobId}.mp3`;
      queueLog.textContent +=
        `\n[2.800с] PostgreSQL INSERT tracks(url="${url}")\n` +
        `[2.815с] Redis PUBLISH user:42 → WebSocket PUSH: «🎵 Твой трек готов!»`;

      const nowStr = new Date().toLocaleTimeString('ru-RU');
      chatLog.textContent =
        `[${nowStr}] 🎵 AI-Worker ─Redis→ WS PUSH: Трек готов! ${url}\n\n` +
        chatLog.textContent;
      wsFrames += 1;
      wsPulses.push({ t: 1, dir: -1 });
      drawRace();
    }, 2800);

    jobTimers.push(t1, t2, t3);
  });

  function drawRace() {
    const p = theme.getCanvasPalette();
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, w, h);

    const y1 = 44;
    const y2 = 108;
    const xL = 135;
    const xR = w - 135;

    [
      [y1, 'HTTP Polling', 'Сервер (устал)', p.amber],
      [y2, 'WebSocket', 'Сервер (спокоен)', p.accent],
    ].forEach(([y, leftTxt, rightTxt, col]) => {
      ctx.strokeStyle = y === y2 ? p.accent : p.line;
      ctx.lineWidth = y === y2 ? 5 : 2;
      ctx.setLineDash(y === y1 ? [6, 6] : []);
      ctx.beginPath();
      ctx.moveTo(xL, y);
      ctx.lineTo(xR, y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = p.nodeBg;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(14, y - 20, 116, 40, 8);
      ctx.roundRect(w - 130, y - 20, 116, 40, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = p.text;
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(leftTxt, 72, y + 4);
      ctx.fillText(rightTxt, w - 72, y + 4);
    });

    for (const pulse of pollPulses) {
      const x = xL + pulse.t * (xR - xL);
      ctx.fillStyle = pulse.dir > 0 ? p.amber : p.muted;
      ctx.beginPath();
      ctx.arc(x, y1, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '600 10.5px Consolas, monospace';
      ctx.fillStyle = pulse.dir > 0 ? p.amber : p.muted;
      ctx.fillText(pulse.dir > 0 ? 'Есть новое?' : 'Пусто (200)', x, y1 - 12);
    }

    for (const pulse of wsPulses) {
      const x = xL + pulse.t * (xR - xL);
      ctx.fillStyle = p.ok;
      ctx.beginPath();
      ctx.roundRect(x - 36, y2 - 11, 72, 22, 6);
      ctx.fill();
      ctx.fillStyle = p.pillInk;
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

  const unsubTheme = theme.subscribe(() => drawRace());
  drawRace();
  renderRedis();

  return () => {
    raceRunning = false;
    if (rafId) cancelAnimationFrame(rafId);
    clearInterval(ttlTimer);
    jobTimers.forEach((id) => clearTimeout(id));
    unsubTheme();
  };
}
