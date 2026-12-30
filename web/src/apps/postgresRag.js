// Приложение 5: База Данных + RAG (PostgresRAG.exe)
// 1) PostgreSQL: Таблицы users & matches (Foreign Key), Транзакции (Авария света) и B-Tree Индекс
// 2) pgvector: Интерактивная 2D Карта смыслов (Canvas) + Резонанс / Парадокс + Сборка промпта RAG

import { sound } from '../core/sound.js';
import { osState } from '../core/state.js';
import { theme } from '../core/theme.js';

// База знаний мини-экосистемы Neuromorphia с 2D-координатами смысла
const VECTOR_NODES = [
  { id: 'n1', short: 'Творч. прорыв', title: 'Творческий прорыв и выход из тупика', x: 0.92, y: 0.90, tags: ['творч', 'тупик', 'вдохнов', 'идея', 'музык', 'креатив'], text: 'Закон Эхо-Моста: смена контекста и парадоксальный вопрос снимают творческий блок за 10 минут.' },
  { id: 'n2', short: 'WebAudio лупы', title: 'Процедурный синтез WebAudio и лупы', x: 0.86, y: 0.68, tags: ['музык', 'звук', 'аудио', 'трек', 'синтез', 'творч'], text: 'Базовый слой музыки генерируется в браузере (WebAudio, 0 ₽), а AI-треки идут через очередь Redis.' },
  { id: 'n3', short: 'Worms порталы', title: 'Баллистика Worms и квантовые порталы A⇄B', x: 0.08, y: 0.90, tags: ['worms', 'вормс', 'портал', 'выстрел', 'артиллер', 'синапс', 'игра'], text: 'В Synapse Wars снаряд через портал A⇄B получает +20% урона и меняет траекторию ветра.' },
  { id: 'n4', short: 'Тактика ботов', title: 'Тактика ботов и цепной резонанс', x: 0.16, y: 0.68, tags: ['бот', 'тактик', 'урон', 'матч', 'побед', 'игра'], text: 'Каждый ход матча пишется в TurnLog — это готовый датасет для обучения умных ботов.' },
  { id: 'n5', short: 'JWT и .env', title: 'Защита JWT, HttpOnly-куки и .env', x: 0.10, y: 0.10, tags: ['парол', 'jwt', 'куки', 'безопас', 'взлом', 'защит', 'хэш'], text: 'Пароли хранятся только как Argon2-хэши, а сессия живёт в HttpOnly-куке с подписью из .env.' },
  { id: 'n6', short: 'Docker сеть', title: 'Изоляция PostgreSQL в сети Docker', x: 0.22, y: 0.32, tags: ['docker', 'докер', 'порт', 'баз', 'защит', 'сервер', 'vps'], text: 'Порт 5432 закрыт от интернета: наружу торчит только Caddy :443.' },
  { id: 'n7', short: 'NeuroChain', title: 'Криптоцепочка NeuroChain (Ed25519)', x: 0.90, y: 0.14, tags: ['блокчейн', 'крипт', 'хеш', 'подпис', 'консенс', 'цепочк'], text: 'NeuroChain запечатывает заслуги консенсусом 3/3 внутри PostgreSQL без комиссий за газ.' },
  { id: 'n8', short: 'Opus & Агенты', title: 'Квоты Claude Opus и Orchestrator', x: 0.66, y: 0.46, tags: ['агент', 'opus', 'лимит', 'квот', 'mcp', 'ии', 'контекст'], text: 'Режим Orchestrator отдаёт планирование Opus, а рутину — Gemini Helium, экономя квоту в разы.' },
];

function embedQuery(text) {
  const lower = text.toLowerCase();
  let sumX = 0;
  let sumY = 0;
  let weight = 0;
  for (const node of VECTOR_NODES) {
    let hits = 0;
    for (const tag of node.tags) {
      if (lower.includes(tag)) hits += 1;
    }
    if (hits > 0) {
      sumX += node.x * hits;
      sumY += node.y * hits;
      weight += hits;
    }
  }
  if (weight > 0) {
    return { x: Math.min(0.95, Math.max(0.05, sumX / weight)), y: Math.min(0.95, Math.max(0.05, sumY / weight)) };
  }
  // Детерминированная проекция по символам для произвольного текста
  let h1 = 0;
  let h2 = 0;
  for (let i = 0; i < lower.length; i++) {
    h1 = (h1 * 31 + lower.charCodeAt(i)) % 1000;
    h2 = (h2 * 17 + lower.charCodeAt(i) * 3) % 1000;
  }
  return { x: 0.12 + (h1 / 1000) * 0.76, y: 0.12 + (h2 / 1000) * 0.76 };
}

export function mountPostgresRag(container) {
  let txUseTransaction = true;
  let queryPoint = null;
  let rankedNodes = [];

  container.innerHTML = `
    <p class="app-lead">
      <strong>PostgreSQL</strong> хранит таблицы и связи между <em>Synapse Wars</em> и <em>NeuroMorph</em>, а расширение <strong>pgvector</strong> превращает текст в координаты смысла для памяти ИИ (RAG).
    </p>

    <div class="tabs-bar" role="tablist" aria-label="Разделы Базы Данных и RAG">
      <button type="button" class="tab-btn is-active" role="tab" aria-selected="true" data-ptab="sql">1. PostgreSQL: Foreign Key, Транзакции, Индекс</button>
      <button type="button" class="tab-btn" role="tab" aria-selected="false" data-ptab="rag">2. pgvector (Карта смыслов) + RAG</button>
    </div>

    <div data-ppane="sql">
      <div class="app-grid-2" style="margin-bottom:12px">
        <div class="panel">
          <h3 class="panel-title"><span>Таблица <code>users</code> (единый аккаунт)</span></h3>
          <table class="data-table">
            <thead><tr><th scope="col">id (PK)</th><th scope="col">name</th><th scope="col">xp</th><th scope="col">energy</th></tr></thead>
            <tbody id="pg-users-tbody"></tbody>
          </table>
          <div class="field-row">
            <div class="field">
              <label for="pg-rename-input">Смени ник игрока <code>id=42</code> (проверь Foreign Key!):</label>
              <input id="pg-rename-input" class="input" value="Alex" maxlength="18" />
            </div>
            <button type="button" class="btn btn-primary" id="pg-rename-btn">UPDATE users</button>
          </div>
        </div>

        <div class="panel">
          <h3 class="panel-title"><span>Таблица <code>matches</code> (ссылается по <code>winner_id</code>)</span></h3>
          <table class="data-table">
            <thead><tr><th scope="col">match</th><th scope="col">Игра</th><th scope="col">winner_id (FK)</th><th scope="col">Ник (JOIN)</th></tr></thead>
            <tbody id="pg-matches-tbody"></tbody>
          </table>
          <div class="callout" style="font-size:12px">
            Поменяй имя в <code>users</code> слева — и во всех старых матчах <em>Synapse Wars</em> и <em>NeuroMorph</em> оно обновится <strong>мгновенно без дублей</strong>!
          </div>
        </div>
      </div>

      <div class="app-grid-2">
        <div class="panel">
          <h3 class="panel-title">
            <span>⚛️ Транзакция: тест «💥 Сбой света посередине»</span>
          </h3>
          <div style="display:flex;align-items:center;gap:8px;font-size:12.5px">
            <input type="checkbox" id="pg-tx-toggle" checked />
            <label for="pg-tx-toggle">Включить транзакцию (<code>BEGIN ... COMMIT / ROLLBACK</code>)</label>
          </div>
          <button type="button" class="btn btn-amber" id="pg-tx-crash">💥 Запустить: -10 энергии + 50 XP (со сбоем!)</button>
          <pre class="code-box" id="pg-tx-log">Нажми кнопку, чтобы увидеть, как транзакция спасает данные от поломки наполовину.</pre>
        </div>

        <div class="panel">
          <h3 class="panel-title">
            <span>⚡ Индекс B-Tree: поиск в 1 000 000 строк</span>
            <button type="button" class="btn btn-sm btn-primary" id="pg-idx-run">▶ Замерить</button>
          </h3>
          <div style="display:grid;gap:8px;font-size:12.5px">
            <div>
              <div>Без индекса (Seq Scan — читаем все строки подряд): <strong id="pg-seq-ms">—</strong></div>
              <div class="mentor-progress-track" style="height:10px;margin-top:4px"><div id="pg-seq-bar" class="mentor-progress-fill" style="width:0%;background:#fb7185"></div></div>
            </div>
            <div>
              <div>С B-Tree индексом (оглавление — 3 прыжка): <strong id="pg-btree-ms">—</strong></div>
              <div class="mentor-progress-track" style="height:10px;margin-top:4px"><div id="pg-btree-bar" class="mentor-progress-fill" style="width:0%;background:#22c55e"></div></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div data-ppane="rag" hidden>
      <div class="panel" style="margin-bottom:12px">
        <div class="field-row">
          <div class="field" style="flex:2">
            <label for="pg-rag-input">Запрос для векторного поиска (по смыслу, а не по буквам!):</label>
            <input id="pg-rag-input" class="input" value="У меня творческий тупик, нет вдохновения на музыку" />
          </div>
          <button type="button" class="btn btn-primary" id="pg-rag-btn">🧲 Найти векторы (pgvector)</button>
        </div>
        <div class="field-row">
          <button type="button" class="btn btn-sm" data-rq="творческий тупик и вдохновение для музыки">🎵 Творческий тупик</button>
          <button type="button" class="btn btn-sm" data-rq="стратегия артиллерии Worms и порталы">💣 Worms и порталы</button>
          <button type="button" class="btn btn-sm" data-rq="как защитить пароли и закрыть порт базы в Docker">🛡️ Защита и Docker</button>
          <button type="button" class="btn btn-sm" data-rq="почему агент сжигает лимиты Opus">🤖 Лимиты ИИ-агента</button>
        </div>
      </div>

      <div class="app-grid-2">
        <div class="panel">
          <h3 class="panel-title">
            <span>🌌 2D-Карта смыслов <code>pgvector</code></span>
            <span class="badge badge-accent">Резонанс + Парадокс</span>
          </h3>
          <canvas id="pg-vec-canvas" class="canvas-frame" width="460" height="310"></canvas>
        </div>

        <div class="panel">
          <h3 class="panel-title"><span>📋 Сборка промпта RAG (шпаргалка для ИИ)</span></h3>
          <pre class="code-box" id="pg-rag-output" style="min-height:260px">Нажми «🧲 Найти векторы», чтобы увидеть координаты [x, y], ближайшие узлы (Резонанс), самый далёкий узел (Парадокс) и готовый RAG-промпт для LLM!</pre>
        </div>
      </div>
    </div>
  `;

  // Вкладки
  const pTabs = container.querySelectorAll('[data-ptab]');
  const pPanes = container.querySelectorAll('[data-ppane]');
  pTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      pTabs.forEach((t) => {
        const active = t === btn;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', String(active));
      });
      pPanes.forEach((p) => (p.hidden = p.dataset.ppane !== btn.dataset.ptab));
      if (btn.dataset.ptab === 'rag') drawVectorMap();
    });
  });

  const usersTbody = container.querySelector('#pg-users-tbody');
  const matchesTbody = container.querySelector('#pg-matches-tbody');
  const renameInput = container.querySelector('#pg-rename-input');

  function renderTables(flashId = null) {
    usersTbody.innerHTML = '';
    for (const u of osState.db.users) {
      const tr = document.createElement('tr');
      if (flashId === u.id) tr.className = 'is-flash';
      tr.innerHTML = `
        <td style="font-family:var(--font-mono);color:var(--accent)">${u.id}</td>
        <td><strong>${u.name}</strong></td>
        <td style="font-family:var(--font-mono)">${u.xp}</td>
        <td style="font-family:var(--font-mono);color:var(--amber)">${u.energy}</td>
      `;
      usersTbody.appendChild(tr);
    }

    matchesTbody.innerHTML = '';
    for (const m of osState.db.matches) {
      const u = osState.getUserById(m.winner_id);
      const tr = document.createElement('tr');
      if (flashId === m.winner_id) tr.className = 'is-flash';
      tr.innerHTML = `
        <td style="font-family:var(--font-mono)">#${m.id}</td>
        <td>${m.game}</td>
        <td style="font-family:var(--font-mono);color:var(--accent)">→ ${m.winner_id}</td>
        <td><strong>${u ? u.name : '(удалён)'}</strong></td>
      `;
      matchesTbody.appendChild(tr);
    }
  }

  container.querySelector('#pg-rename-btn').addEventListener('click', () => {
    const val = renameInput.value.trim();
    if (!val) return;
    const u42 = osState.getUserById(42);
    if (u42) {
      u42.name = val;
      sound.success();
      osState.setMissionFlag('fkRenamed');
      osState.emit('db-change');
      renderTables(42);
    }
  });

  // Транзакции
  const txToggle = container.querySelector('#pg-tx-toggle');
  const txLog = container.querySelector('#pg-tx-log');
  txToggle.addEventListener('change', () => {
    txUseTransaction = txToggle.checked;
    sound.click();
  });

  container.querySelector('#pg-tx-crash').addEventListener('click', () => {
    const u42 = osState.getUserById(42);
    if (!u42) return;
    if (txUseTransaction) {
      sound.success();
      osState.setMissionFlag('txTested');
      txLog.textContent =
        `BEGIN TRANSACTION;\n` +
        `1) UPDATE users SET energy = ${u42.energy - 10} WHERE id = 42;  (в буфере)\n` +
        `2) 💥 СБОЙ ПИТАНИЯ до начисления +50 XP!\n` +
        `3) ROLLBACK; ← PostgreSQL откатил всё назад!\n` +
        `✅ Итог: energy=${u42.energy}, xp=${u42.xp}. Ничего не пропало и не сломалось!`;
    } else {
      u42.energy = Math.max(0, u42.energy - 10);
      sound.error();
      osState.emit('db-change');
      renderTables(42);
      txLog.textContent =
        `⚠️ БЕЗ ТРАНЗАКЦИИ:\n` +
        `1) energy списалось (-10) и записалось на диск сразу!\n` +
        `2) 💥 СБОЙ ПИТАНИЯ до начисления +50 XP!\n` +
        `❌ Итог: у игрока украли 10 энергии (стало ${u42.energy}), а XP не начислили!`;
    }
  });

  // Индекс B-Tree гонка
  container.querySelector('#pg-idx-run').addEventListener('click', () => {
    sound.click();
    const seqBar = container.querySelector('#pg-seq-bar');
    const btreeBar = container.querySelector('#pg-btree-bar');
    const seqMs = container.querySelector('#pg-seq-ms');
    const btreeMs = container.querySelector('#pg-btree-ms');
    seqBar.style.width = '0%';
    btreeBar.style.width = '0%';
    seqMs.textContent = 'сканируем...';
    btreeMs.textContent = 'ищем...';
    setTimeout(() => {
      btreeBar.style.width = '100%';
      btreeMs.textContent = '1.2 ms (3 прыжка по дереву B-Tree!)';
      sound.success();
    }, 90);
    setTimeout(() => {
      seqBar.style.width = '100%';
      seqMs.textContent = '420 ms (прочитано 1 000 000 строк — в 350× медленнее!)';
    }, 780);
  });

  // pgvector 2D Canvas + RAG
  const vecCanvas = container.querySelector('#pg-vec-canvas');
  const vctx = vecCanvas.getContext('2d');
  const ragInput = container.querySelector('#pg-rag-input');
  const ragOut = container.querySelector('#pg-rag-output');

  function drawVectorMap() {
    const p = theme.getCanvasPalette();
    const w = vecCanvas.width;
    const h = vecCanvas.height;
    vctx.clearRect(0, 0, w, h);
    vctx.fillStyle = p.bg;
    vctx.fillRect(0, 0, w, h);

    vctx.strokeStyle = p.line;
    vctx.lineWidth = 1.2;
    vctx.beginPath();
    vctx.moveTo(24, h - 22);
    vctx.lineTo(w - 16, h - 22);
    vctx.moveTo(24, h - 22);
    vctx.lineTo(24, 16);
    vctx.stroke();

    vctx.fillStyle = p.dim;
    vctx.font = '10.5px Consolas, monospace';
    vctx.textAlign = 'left';
    vctx.fillText('← Инфраструктура / Код          Творчество / ИИ →', 42, h - 7);

    if (queryPoint && rankedNodes.length) {
      const qx = 32 + queryPoint.x * (w - 64);
      const qy = h - 34 - queryPoint.y * (h - 62);

      vctx.strokeStyle = p.accent;
      vctx.globalAlpha = 0.35;
      vctx.lineWidth = 1.5;
      vctx.beginPath();
      vctx.arc(qx, qy, 76, 0, Math.PI * 2);
      vctx.stroke();
      vctx.globalAlpha = 1;

      for (const item of rankedNodes.slice(0, 2)) {
        const nx = 32 + item.node.x * (w - 64);
        const ny = h - 34 - item.node.y * (h - 62);
        vctx.strokeStyle = p.ok;
        vctx.lineWidth = 2.2;
        vctx.beginPath();
        vctx.moveTo(qx, qy);
        vctx.lineTo(nx, ny);
        vctx.stroke();
      }

      const far = rankedNodes[rankedNodes.length - 1];
      const fx = 32 + far.node.x * (w - 64);
      const fy = h - 34 - far.node.y * (h - 62);
      vctx.strokeStyle = p.amber;
      vctx.setLineDash([5, 5]);
      vctx.lineWidth = 1.8;
      vctx.beginPath();
      vctx.moveTo(qx, qy);
      vctx.lineTo(fx, fy);
      vctx.stroke();
      vctx.setLineDash([]);
    }

    for (const node of VECTOR_NODES) {
      const nx = 32 + node.x * (w - 64);
      const ny = h - 34 - node.y * (h - 62);
      const isTop = rankedNodes.slice(0, 2).some((r) => r.node.id === node.id);
      const isFar = rankedNodes.length && rankedNodes[rankedNodes.length - 1].node.id === node.id;

      vctx.fillStyle = isTop ? p.ok : isFar ? p.amber : p.sky;
      vctx.beginPath();
      vctx.arc(nx, ny, isTop ? 7 : 5, 0, Math.PI * 2);
      vctx.fill();

      vctx.fillStyle = isTop ? p.ok : p.text;
      vctx.font = isTop ? '600 11px "Segoe UI", system-ui, sans-serif' : '11px "Segoe UI", system-ui, sans-serif';
      const alignRight = nx > w * 0.52;
      vctx.textAlign = alignRight ? 'right' : 'left';
      vctx.fillText(node.short || node.title, nx + (alignRight ? -10 : 10), ny + 4);
    }

    if (queryPoint) {
      const qx = 32 + queryPoint.x * (w - 64);
      const qy = h - 34 - queryPoint.y * (h - 62);
      vctx.fillStyle = p.accent;
      vctx.strokeStyle = p.nodeBg;
      vctx.lineWidth = 2.5;
      vctx.beginPath();
      vctx.arc(qx, qy, 8, 0, Math.PI * 2);
      vctx.fill();
      vctx.stroke();
    }
    vctx.textAlign = 'left';
  }

  function runRagSearch() {
    const q = ragInput.value.trim();
    if (!q) return;
    sound.success();
    osState.bumpPacket(8);
    osState.completeMission('m5_pgvector_rag');

    queryPoint = embedQuery(q);
    rankedNodes = VECTOR_NODES.map((node) => {
      const dist = Math.hypot(node.x - queryPoint.x, node.y - queryPoint.y);
      const sim = Math.max(0.05, 1 - dist / 1.35);
      return { node, dist, sim };
    }).sort((a, b) => a.dist - b.dist);

    drawVectorMap();

    const top1 = rankedNodes[0];
    const top2 = rankedNodes[1];
    const far = rankedNodes[rankedNodes.length - 1];

    ragOut.textContent =
      `1) Вектор запроса (Embedding): [${queryPoint.x.toFixed(2)}, ${queryPoint.y.toFixed(2)}, 0.41, -0.19...]\n\n` +
      `2) SQL в pgvector (оператор <=> косинусное расстояние):\n` +
      `   🟢 Резонанс #1 (${(top1.sim * 100).toFixed(0)}%): ${top1.node.title}\n` +
      `   🟢 Резонанс #2 (${(top2.sim * 100).toFixed(0)}%): ${top2.node.title}\n` +
      `   🟡 Парадокс   (${(far.sim * 100).toFixed(0)}%): ${far.node.title}\n\n` +
      `3) Итоговый RAG-промпт, который уходит в ИИ-модель:\n` +
      `   [SYSTEM]: Отвечай строго по найденным фактам:\n` +
      `   - ${top1.node.text}\n` +
      `   - ${top2.node.text}\n` +
      `   [USER]: ${q}\n\n` +
      `✅ Результат: ИИ опирается на твою реальную БД, а не выдумывает!`;
  }

  container.querySelector('#pg-rag-btn').addEventListener('click', runRagSearch);
  container.querySelectorAll('[data-rq]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ragInput.value = btn.dataset.rq;
      runRagSearch();
    });
  });

  const unsub = osState.subscribe((topic) => {
    if (topic === 'db-change') renderTables();
  });
  const unsubTheme = theme.subscribe(() => drawVectorMap());

  renderTables();
  drawVectorMap();
  return () => {
    unsub();
    unsubTheme();
  };
}
