// Приложение 2: Браузер + F12 DevTools (CyberChrome.exe)
// Наглядно показывает:
// 1) Как HTML/CSS/JS работают НА КОМПЬЮТЕРЕ ПОЛЬЗОВАТЕЛЯ
// 2) Как fetch() шлёт запросы без перезагрузки страницы
// 3) Как срабатывает блокировка CORS (localhost:5173 -> localhost:8000) и как её чинит серверный заголовок
// 4) Почему хранение API-ключей во фронтенде = мгновенная кража через F12

import { sound } from '../core/sound.js';
import { osState } from '../core/state.js';

export function mountBrowserDevtools(container) {
  let originMode = 'http://localhost:5173';
  let activeDevTab = 'network';
  const netLogs = [];

  container.innerHTML = `
    <p class="app-lead">
      Сверху — твой <strong>браузер (Фронтенд)</strong>, снизу — открытая панель разработчика <strong>F12 DevTools</strong>. Попробуй сломать и починить <code>CORS</code> и подсмотреть секретный ключ!
    </p>

    <div class="panel" style="margin-bottom:12px">
      <div class="field-row" style="align-items:center">
        <div class="field" style="flex:2;min-width:210px">
          <label for="br-origin">Адрес, с которого открыта страница (Origin браузера):</label>
          <select id="br-origin" class="select input-mono">
            <option value="http://localhost:5173">http://localhost:5173 (React dev-сервер, ДРУГОЙ порт)</option>
            <option value="https://neuromorphia.ru">https://neuromorphia.ru (Боевой VPS, ОДИН домен с API)</option>
          </select>
        </div>
        <div style="display:flex;align-items:center;gap:8px;padding-top:18px">
          <input id="br-cors-toggle" type="checkbox" />
          <label for="br-cors-toggle" style="font-size:12.5px;cursor:pointer">
            Сервер <code>:8000</code> шлёт заголовок <code>Access-Control-Allow-Origin: localhost:5173</code>
          </label>
        </div>
      </div>
    </div>

    <div class="app-grid-2" style="margin-bottom:12px">
      <div class="panel">
        <h3 class="panel-title">
          <span>🎮 Окно сайта (HTML + JS внутри браузера)</span>
          <span class="badge badge-accent" id="br-xp-badge">Alex: 100 XP</span>
        </h3>
        <div style="font-size:12.5px;color:var(--text-muted)">
          Целевой сервер API: <code id="br-target-api">http://localhost:8000/api/fire</code>
        </div>
        <div class="field-row">
          <button type="button" class="btn btn-primary" id="br-btn-fire">🔥 Выстрелить (fetch POST /api/fire)</button>
          <button type="button" class="btn" id="br-btn-players">📊 Список (fetch GET /api/players)</button>
        </div>
        <div class="callout" id="br-site-status">
          Нажми <strong>«🔥 Выстрелить»</strong>, когда выбран <code>localhost:5173</code> и галочка CORS выключена — увидишь реальную защиту браузера!
        </div>
      </div>

      <div class="panel">
        <h3 class="panel-title">
          <span>🕵️ Эксперимент «Почему нельзя класть API-ключ в браузер»</span>
        </h3>
        <p style="margin:0;font-size:12.5px;color:var(--text-muted)">
          Весь JavaScript скачивается на компьютер пользователя. Любой человек нажмёт F12 → Sources и увидит код страницы:
        </p>
        <div class="field-row">
          <button type="button" class="btn btn-danger btn-sm" id="br-leak-bad">❌ Вариант 1: Ключ ИИ прямо в JS браузера</button>
          <button type="button" class="btn btn-primary btn-sm" id="br-leak-good">✅ Вариант 2: Запрос через свой Python-бэкенд</button>
        </div>
        <pre class="code-box" id="br-leak-box" style="min-height:92px">// Нажми на один из вариантов выше, чтобы заглянуть в F12 → Sources</pre>
      </div>
    </div>

    <div class="panel">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;border-bottom:1px solid var(--border-subtle);padding-bottom:8px">
        <strong style="font-size:13px">🛠️ F12 DevTools (инструменты разработчика в браузере)</strong>
        <div style="display:flex;gap:6px">
          <button type="button" class="btn btn-sm" data-dt="network">Network (Сеть)</button>
          <button type="button" class="btn btn-sm" data-dt="dom">DOM (Обновление без F5)</button>
        </div>
      </div>

      <div id="br-dt-network">
        <div style="overflow-x:auto">
          <table class="data-table">
            <thead>
              <tr>
                <th scope="col">Время</th>
                <th scope="col">Метод</th>
                <th scope="col">Адрес</th>
                <th scope="col">Статус</th>
                <th scope="col">Пояснение браузера</th>
              </tr>
            </thead>
            <tbody id="br-net-tbody">
              <tr><td colspan="5" style="color:var(--text-dim)">Пока запросов нет — нажми кнопку на сайте выше.</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div id="br-dt-dom" hidden>
        <pre class="code-box" id="br-dom-box"></pre>
      </div>
    </div>
  `;

  const originSel = container.querySelector('#br-origin');
  const corsCheck = container.querySelector('#br-cors-toggle');
  const targetApiEl = container.querySelector('#br-target-api');
  const xpBadge = container.querySelector('#br-xp-badge');
  const siteStatus = container.querySelector('#br-site-status');
  const netTbody = container.querySelector('#br-net-tbody');
  const domBox = container.querySelector('#br-dom-box');
  const leakBox = container.querySelector('#br-leak-box');

  corsCheck.checked = osState.serverConfig.corsAllowed5173;

  function syncUi() {
    const alex = osState.getUserById(42);
    const xp = alex ? alex.xp : 100;
    const name = alex ? alex.name : 'Alex';
    xpBadge.textContent = `${name}: ${xp} XP`;
    targetApiEl.textContent =
      originMode === 'https://neuromorphia.ru'
        ? 'https://neuromorphia.ru/api/fire (Тот же домен — CORS не нужен!)'
        : 'http://localhost:8000/api/fire (Другой порт — браузер проверит CORS)';
    domBox.textContent =
      `<!-- Страница НЕ перезагружалась! JS поменял только 1 строчку внутри <span>: -->\n` +
      `<div class="player-card">\n` +
      `  <span class="name">${name}</span>\n` +
      `  <span id="xp-counter">${xp} XP</span>  ← обновлено через fetch()\n` +
      `</div>`;
  }

  function renderNetTable() {
    netTbody.innerHTML = '';
    for (const row of netLogs.slice(0, 8)) {
      const tr = document.createElement('tr');
      const badgeCls = row.ok ? 'badge-ok' : 'badge-err';
      tr.innerHTML = `
        <td style="font-family:var(--font-mono);color:var(--text-dim)">${row.time}</td>
        <td style="font-family:var(--font-mono);font-weight:700">${row.method}</td>
        <td style="font-family:var(--font-mono)">${row.url}</td>
        <td><span class="badge ${badgeCls}">${row.status}</span></td>
        <td>${row.note}</td>
      `;
      netTbody.appendChild(tr);
    }
  }

  function doFetch(method, path) {
    osState.bumpPacket(6);
    const time = new Date().toLocaleTimeString('ru-RU');
    const isCrossOrigin = originMode === 'http://localhost:5173';
    const corsOk = !isCrossOrigin || corsCheck.checked;
    const fullUrl = isCrossOrigin ? `http://localhost:8000${path}` : `https://neuromorphia.ru${path}`;

    if (!corsOk) {
      sound.error();
      osState.setMissionFlag('corsBlocked');
      siteStatus.className = 'callout callout-err';
      siteStatus.innerHTML =
        `<strong>❌ CORS Error (заблокировано браузером)!</strong> Страница на <code>localhost:5173</code> постучалась на <code>localhost:8000</code>, но сервер НЕ прислал заголовок <code>Access-Control-Allow-Origin</code>. Включи галочку CORS выше и повтори!`;
      netLogs.unshift({
        time,
        method,
        url: fullUrl,
        status: 'CORS BLOCKED',
        ok: false,
        note: 'Разные порты (5173 ≠ 8000) и нет заголовка Access-Control-Allow-Origin',
      });
      renderNetTable();
      return;
    }

    sound.success();
    if (isCrossOrigin && corsCheck.checked) {
      osState.setMissionFlag('corsFixed');
    }

    const alex = osState.getUserById(42);
    if (method === 'POST' && alex) {
      alex.xp += 25;
      osState.emit('db-change');
    }

    siteStatus.className = 'callout callout-ok';
    siteStatus.innerHTML = isCrossOrigin
      ? `<strong>✅ 200 OK (CORS разрешён)!</strong> Сервер приклеил <code>Access-Control-Allow-Origin: http://localhost:5173</code>, браузер отдал JSON скрипту, и очки обновились без перезагрузки!`
      : `<strong>✅ 200 OK (Same-Origin)!</strong> И сайт, и API живут на одном домене <code>neuromorphia.ru</code> — браузер пустил запрос мгновенно без CORS.`;

    netLogs.unshift({
      time,
      method,
      url: fullUrl,
      status: '200 OK',
      ok: true,
      note: method === 'POST'
        ? `{"player":"${alex?.name}","xp":${alex?.xp}} · 14 ms`
        : `{"count":${osState.db.users.length}} · 9 ms`,
    });
    syncUi();
    renderNetTable();
  }

  originSel.addEventListener('change', () => {
    originMode = originSel.value;
    sound.click();
    syncUi();
  });

  corsCheck.addEventListener('change', () => {
    osState.serverConfig.corsAllowed5173 = corsCheck.checked;
    sound.click();
  });

  container.querySelector('#br-btn-fire').addEventListener('click', () => doFetch('POST', '/api/fire'));
  container.querySelector('#br-btn-players').addEventListener('click', () => doFetch('GET', '/api/players'));

  container.querySelector('#br-leak-bad').addEventListener('click', () => {
    sound.error();
    leakBox.textContent =
      `// ❌ ОПАСНО! Пользователь нажал F12 и увидел прямо в браузере:\n` +
      `const SUNO_API_KEY = "sk-live-9f8a7b6c5d4e..."; // ← УКРАДЕНО за 2 секунды!\n` +
      `fetch("https://api.suno.ai/generate", { headers: { Authorization: SUNO_API_KEY } });\n` +
      `// Итог: чужак сжёг весь твой баланс за 10 минут!`;
  });

  container.querySelector('#br-leak-good').addEventListener('click', () => {
    sound.success();
    leakBox.textContent =
      `// ✅ БЕЗОПАСНО! В браузере НЕТ никаких ключей:\n` +
      `fetch("/api/music/generate", { method: "POST", body: JSON.stringify({ prompt }) });\n` +
      `// Твой Python-бэкенд на VPS сам читает SUNO_API_KEY из скрытого .env,\n` +
      `// проверяет дневной лимит игрока и делает запрос в ИИ со своей стороны!`;
  });

  container.querySelectorAll('[data-dt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      activeDevTab = btn.dataset.dt;
      container.querySelector('#br-dt-network').hidden = activeDevTab !== 'network';
      container.querySelector('#br-dt-dom').hidden = activeDevTab !== 'dom';
    });
  });

  const unsub = osState.subscribe((topic) => {
    if (topic === 'db-change') syncUi();
  });

  syncUi();
  return () => unsub();
}
