// Приложение 3: Сетевой Осциллограф (NetPacket.exe)
// Визуализирует на Canvas полный путь пакета:
// Браузер (JSON) -> TCP/TLS 🔒 -> Caddy :443 -> uvicorn :8000 -> FastAPI -> Pydantic -> def -> Ответ!
// + 4-уровневый X-Ray: Смысл | Сырой HTTP | Hex-дамп | Сырые биты 010101

import { sound } from '../core/sound.js';
import { osState } from '../core/state.js';
import { theme } from '../core/theme.js';

const PRESETS = {
  get_filter: {
    label: 'GET /players?min_xp=80 (Query-фильтр)',
    method: 'GET',
    path: '/players?min_xp=80',
    body: '',
    auth: 'none',
  },
  get_one: {
    label: 'GET /players/Alex (Path — один объект)',
    method: 'GET',
    path: '/players/Alex',
    body: '',
    auth: 'none',
  },
  get_404: {
    label: 'GET /players/Ghost (поймать 404)',
    method: 'GET',
    path: '/players/Ghost',
    body: '',
    auth: 'none',
  },
  post_create: {
    label: 'POST /players (создать Neo → 201)',
    method: 'POST',
    path: '/players',
    body: '{"name": "Neo", "role": "Резонатор"}',
    auth: 'none',
  },
  post_422: {
    label: 'POST /move (damage: "много" → 422 от Pydantic)',
    method: 'POST',
    path: '/move',
    body: '{"player": "Alex", "damage": "много"}',
    auth: 'none',
  },
  del_no_key: {
    label: 'DELETE /players/Neo (БЕЗ ключа → 401)',
    method: 'DELETE',
    path: '/players/Neo',
    body: '',
    auth: 'none',
  },
  del_wrong_key: {
    label: 'DELETE /players/Neo (НЕВЕРНЫЙ ключ → 403)',
    method: 'DELETE',
    path: '/players/Neo',
    body: '',
    auth: 'wrong',
  },
  del_ok: {
    label: 'DELETE /players/Neo (ВЕРНЫЙ ключ → 200)',
    method: 'DELETE',
    path: '/players/Neo',
    body: '',
    auth: 'valid',
  },
};

const STAGES = [
  { name: 'Браузер', sub: 'JSON + fetch' },
  { name: 'TCP + TLS', sub: 'Шифр 🔒' },
  { name: 'Caddy', sub: 'Порт :443' },
  { name: 'uvicorn', sub: 'Порт :8000' },
  { name: 'FastAPI', sub: 'Маршрут' },
  { name: 'Pydantic', sub: 'Типы' },
  { name: 'Python def', sub: 'Логика' },
];

export function mountNetPacket(container) {
  let xrayTab = 'human';
  let lastRawReq = '';
  let lastRawRes = '';
  let lastSummary = 'Нажми «🚀 Отправить пакет», чтобы увидеть полёт данных и разобрать его до каждого бита!';
  let animFrame = null;
  let animState = { active: false, progress: 0, stopAt: 6, status: 200, color: '#2dd4bf', returning: false };

  container.innerHTML = `
    <p class="app-lead">
      Отправь любой HTTP-запрос, проследи полёт пакета через <strong>TLS → Caddy → uvicorn → FastAPI → Pydantic</strong> и разбери его рентгеном до сырых байтов и битов!
    </p>

    <div class="panel" style="margin-bottom:12px">
      <div class="field-row">
        <div class="field" style="flex:2;min-width:220px">
          <label for="np-preset">Готовый сценарий:</label>
          <select id="np-preset" class="select">
            ${Object.entries(PRESETS)
              .map(([k, v]) => `<option value="${k}">${v.label}</option>`)
              .join('')}
          </select>
        </div>
        <div class="field" style="max-width:200px">
          <label for="np-auth">Заголовок X-Admin-Key:</label>
          <select id="np-auth" class="select input-mono">
            <option value="none">(не передавать)</option>
            <option value="wrong">wrong-key (чужой)</option>
            <option value="valid">sunai-secret (админ)</option>
          </select>
        </div>
        <button type="button" class="btn btn-primary" id="np-send">🚀 Отправить пакет</button>
      </div>

      <div class="field-row">
        <div class="field" style="max-width:120px">
          <label for="np-method">Метод:</label>
          <select id="np-method" class="select input-mono">
            <option>GET</option>
            <option>POST</option>
            <option>PATCH</option>
            <option>DELETE</option>
          </select>
        </div>
        <div class="field" style="flex:2">
          <label for="np-path">Адрес (Path + Query):</label>
          <input id="np-path" class="input input-mono" value="/players?min_xp=80" />
        </div>
        <div class="field" style="flex:2">
          <label for="np-body">Тело JSON (для POST/PATCH):</label>
          <input id="np-body" class="input input-mono" value="" placeholder='{"name":"Neo"}' />
        </div>
      </div>
    </div>

    <div class="panel" style="margin-bottom:12px">
      <h3 class="panel-title">
        <span>📡 Живой конвейер пакета по сети</span>
        <span class="badge badge-accent" id="np-status-badge">Ожидание отправки</span>
      </h3>
      <canvas id="np-canvas" class="canvas-frame" width="880" height="170"></canvas>
    </div>

    <div class="panel">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
        <strong style="font-size:13.5px">🔬 Рентген пакета (4 уровня приближения)</strong>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" class="btn btn-sm btn-primary" data-xt="human">1. Смысл</button>
          <button type="button" class="btn btn-sm" data-xt="http">2. Сырой HTTP</button>
          <button type="button" class="btn btn-sm" data-xt="hex">3. Байты (Hex)</button>
          <button type="button" class="btn btn-sm" data-xt="bits">4. Биты (0/1 в проводе)</button>
        </div>
      </div>
      <pre class="code-box" id="np-xray-box" style="min-height:135px"></pre>
    </div>
  `;

  const presetSel = container.querySelector('#np-preset');
  const authSel = container.querySelector('#np-auth');
  const methodSel = container.querySelector('#np-method');
  const pathInp = container.querySelector('#np-path');
  const bodyInp = container.querySelector('#np-body');
  const statusBadge = container.querySelector('#np-status-badge');
  const xrayBox = container.querySelector('#np-xray-box');
  const canvas = container.querySelector('#np-canvas');
  const ctx = canvas.getContext('2d');

  presetSel.addEventListener('change', () => {
    const p = PRESETS[presetSel.value];
    if (!p) return;
    methodSel.value = p.method;
    pathInp.value = p.path;
    bodyInp.value = p.body;
    authSel.value = p.auth;
    sound.click();
  });

  function evaluateRequest(method, path, authMode, bodyStr) {
    // Парсим Path и Query
    const [pathname, queryStr = ''] = path.split('?');
    const params = new URLSearchParams(queryStr);

    let parsedBody = null;
    if (bodyStr.trim()) {
      try {
        parsedBody = JSON.parse(bodyStr);
      } catch {
        return {
          status: 400,
          text: 'Bad Request',
          stopAt: 4,
          json: { detail: 'Сломанный JSON-синтаксис' },
          human: '400 Bad Request — FastAPI не смог прочитать битый JSON.',
        };
      }
    }

    // POST /move (демо Pydantic 422)
    if (method === 'POST' && pathname === '/move') {
      if (!parsedBody || typeof parsedBody.damage !== 'number') {
        return {
          status: 422,
          text: 'Unprocessable Entity',
          stopAt: 5,
          json: {
            detail: [{ loc: ['body', 'damage'], msg: 'Input should be a valid integer', input: parsedBody?.damage }],
          },
          human:
            '422 Unprocessable Entity — охранник Pydantic остановил пакет ДО твоей Python-функции, потому что в damage пришла строка вместо целого числа int!',
        };
      }
      return {
        status: 200,
        text: 'OK',
        stopAt: 6,
        json: { player: parsedBody.player || 'Alex', added: parsedBody.damage },
        human: '200 OK — Pydantic пропустил типы, функция Python начислила урон и вернула JSON.',
      };
    }

    // GET /players
    if (method === 'GET' && pathname === '/players') {
      const minXp = Number(params.get('min_xp') || 0);
      const list = osState.db.users.filter((u) => u.xp >= minXp);
      return {
        status: 200,
        text: 'OK',
        stopAt: 6,
        json: { min_xp: minXp, count: list.length, players: list.map((u) => ({ id: u.id, name: u.name, xp: u.xp })) },
        human: `200 OK — Query-параметр ?min_xp=${minXp} отфильтровал список игроков (нашлось: ${list.length}).`,
      };
    }

    // POST /players
    if (method === 'POST' && pathname === '/players') {
      const name = (parsedBody?.name || '').trim();
      if (!name) {
        return {
          status: 422,
          text: 'Unprocessable Entity',
          stopAt: 5,
          json: { detail: 'Поле name обязательно (str)' },
          human: '422 — Pydantic требует непустое поле name.',
        };
      }
      if (osState.getUserByName(name)) {
        return {
          status: 400,
          text: 'Bad Request',
          stopAt: 6,
          json: { detail: `Игрок '${name}' уже существует` },
          human: `400 Bad Request — логическая ошибка: игрок '${name}' уже есть в базе.`,
        };
      }
      const nextId = Math.max(42, ...osState.db.users.map((u) => u.id)) + 1;
      osState.db.users.push({
        id: nextId,
        name,
        email: `${name.toLowerCase()}@neuromorphia.ru`,
        role: parsedBody?.role || 'Резонатор',
        xp: 0,
        energy: 50,
      });
      osState.emit('db-change');
      return {
        status: 201,
        text: 'Created',
        stopAt: 6,
        json: { created: true, id: nextId, name },
        human: `201 Created — создан новый игрок '${name}' (id=${nextId})! Код 201 означает «успешно создано».`,
      };
    }

    // /players/{name}
    const matchOne = pathname.match(/^\/players\/([^/]+)$/);
    if (matchOne) {
      const targetName = decodeURIComponent(matchOne[1]);
      if (method === 'GET') {
        const user = osState.getUserByName(targetName);
        if (!user) {
          return {
            status: 404,
            text: 'Not Found',
            stopAt: 6,
            json: { detail: `Игрок '${targetName}' не найден` },
            human: `404 Not Found — Path-адрес /players/${targetName} правильный, но такого игрока в базе нет.`,
          };
        }
        return {
          status: 200,
          text: 'OK',
          stopAt: 6,
          json: user,
          human: `200 OK — Path-параметр /players/${targetName} вернул карточку одного конкретного игрока.`,
        };
      }

      if (method === 'DELETE') {
        if (authMode === 'none') {
          osState.setMissionFlag('got401');
          return {
            status: 401,
            text: 'Unauthorized',
            stopAt: 4,
            json: { detail: 'Нет пропуска: передай заголовок X-Admin-Key' },
            human: '401 Unauthorized — «Стой, кто ты?» Заголовок X-Admin-Key вообще не передан.',
          };
        }
        if (authMode === 'wrong') {
          osState.setMissionFlag('got403');
          return {
            status: 403,
            text: 'Forbidden',
            stopAt: 4,
            json: { detail: 'Неверный ключ администратора: доступ запрещён' },
            human: '403 Forbidden — «Пропуск вижу, но прав на удаление нет!» Ключ не совпал с секретом сервера.',
          };
        }
        const idx = osState.db.users.findIndex((u) => u.name.toLowerCase() === targetName.toLowerCase());
        if (idx === -1) {
          return {
            status: 404,
            text: 'Not Found',
            stopAt: 6,
            json: { detail: `Игрок '${targetName}' не найден (сначала создай Neo через POST /players)` },
            human: `404 Not Found — ключ админа верный, но игрока '${targetName}' сейчас нет в базе.`,
          };
        }
        osState.db.users.splice(idx, 1);
        osState.emit('db-change');
        return {
          status: 200,
          text: 'OK',
          stopAt: 6,
          json: { deleted: targetName },
          human: `200 OK — ключ проверен, игрок '${targetName}' успешно удалён.`,
        };
      }
    }

    return {
      status: 404,
      text: 'Not Found',
      stopAt: 4,
      json: { detail: `Маршрут ${method} ${pathname} не найден в FastAPI` },
      human: '404 Not Found — FastAPI не нашёл ни одного декоратора @app для такого маршрута.',
    };
  }

  function renderXray() {
    if (!lastRawReq) {
      xrayBox.textContent = lastSummary;
      return;
    }
    const enc = new TextEncoder();
    const bytes = enc.encode(lastRawReq);

    if (xrayTab === 'human') {
      xrayBox.textContent = lastSummary;
    } else if (xrayTab === 'http') {
      xrayBox.textContent = `→ СЫРОЙ ЗАПРОС (от браузера):\n${lastRawReq}\n\n← СЫРОЙ ОТВЕТ (от uvicorn + FastAPI):\n${lastRawRes}`;
    } else if (xrayTab === 'hex') {
      const hex = Array.from(bytes)
        .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
        .join(' ');
      xrayBox.textContent = `Всего ${bytes.length} байт запроса в шестнадцатеричном виде (Hex):\n\n${hex}`;
    } else {
      const bits = Array.from(bytes.slice(0, 32))
        .map((b) => b.toString(2).padStart(8, '0'))
        .join(' ');
      xrayBox.textContent =
        `Первые ${Math.min(32, bytes.length)} из ${bytes.length} байт в виде импульсов 0/1 на проводе:\n\n${bits}` +
        (bytes.length > 32 ? ' ...' : '');
    }
  }

  container.querySelectorAll('[data-xt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      xrayTab = btn.dataset.xt;
      container.querySelectorAll('[data-xt]').forEach((b) => b.classList.toggle('btn-primary', b === btn));
      renderXray();
    });
  });

  function drawCanvas() {
    const p = theme.getCanvasPalette();
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, w, h);

    const padX = 56;
    const stepX = (w - padX * 2) / (STAGES.length - 1);
    const midY = 82;

    ctx.strokeStyle = p.line;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(padX, midY);
    ctx.lineTo(w - padX, midY);
    ctx.stroke();

    STAGES.forEach((st, i) => {
      const x = padX + i * stepX;
      const reached = animState.active
        ? !animState.returning
          ? animState.progress >= i
          : i <= animState.stopAt
        : false;
      const isStopError = animState.active && animState.returning && i === animState.stopAt && animState.status >= 400;

      ctx.fillStyle = isStopError ? p.nodeErrBg : reached ? p.nodeActiveBg : p.nodeBg;
      ctx.strokeStyle = isStopError ? p.err : reached ? p.accent : p.border;
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.roundRect(x - 46, midY - 26, 92, 52, 9);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = p.text;
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(st.name, x, midY - 3);

      ctx.fillStyle = p.muted;
      ctx.font = '11px Consolas, monospace';
      ctx.fillText(st.sub, x, midY + 14);
    });

    if (animState.active) {
      const px = padX + animState.progress * stepX;
      const py = animState.returning ? midY + 46 : midY - 46;
      const statusCol = animState.status < 300 ? p.ok : animState.status < 500 ? p.amber : p.err;

      ctx.fillStyle = animState.returning ? statusCol : p.amber;
      ctx.beginPath();
      ctx.roundRect(px - 34, py - 13, 68, 26, 6);
      ctx.fill();

      ctx.fillStyle = p.pillInk;
      ctx.font = '700 11px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(animState.returning ? `← ${animState.status}` : 'PKT →', px, py + 4);
    }
  }

  function runAnimation(stopAt, status) {
    if (animFrame) cancelAnimationFrame(animFrame);
    animState = { active: true, progress: 0, stopAt, status, returning: false };

    const tick = () => {
      if (!animState.returning) {
        animState.progress += 0.14;
        if (animState.progress >= animState.stopAt) {
          animState.progress = animState.stopAt;
          animState.returning = true;
        }
      } else {
        animState.progress -= 0.16;
        if (animState.progress <= 0) {
          animState.progress = 0;
          drawCanvas();
          return;
        }
      }
      drawCanvas();
      animFrame = requestAnimationFrame(tick);
    };
    animFrame = requestAnimationFrame(tick);
  }

  container.querySelector('#np-send').addEventListener('click', async () => {
    const method = methodSel.value;
    const path = pathInp.value.trim() || '/players';
    const authMode = authSel.value;
    const body = bodyInp.value.trim();

    sound.packetSend();
    osState.bumpPacket(10);

    const res = evaluateRequest(method, path, authMode, body);
    const headerLines = [`Host: neuromorphia.ru`, `User-Agent: ByteOS-Oscilloscope/2.0`];
    if (authMode === 'wrong') headerLines.push('X-Admin-Key: wrong-key');
    if (authMode === 'valid') headerLines.push('X-Admin-Key: sunai-secret');
    if (body) headerLines.push('Content-Type: application/json');

    lastRawReq = `${method} ${path} HTTP/1.1\r\n${headerLines.join('\r\n')}\r\n\r\n${body}`;
    const resJsonStr = JSON.stringify(res.json, null, 2);
    lastRawRes =
      `HTTP/1.1 ${res.status} ${res.text}\r\n` +
      `server: uvicorn\r\n` +
      `content-type: application/json\r\n` +
      `x-mini-server: ByteOS-v2\r\n\r\n` +
      resJsonStr;

    let liveTag = '';
    if (osState.nativeBackendOnline) {
      try {
        const live = await fetch(`/api/live/echo?method=${encodeURIComponent(method)}&path=${encodeURIComponent(path)}`);
        if (live.ok) {
          const info = await live.json();
          liveTag = `\n\n[Нативный Go-бэкенд 127.0.0.1:${osState.nativePort}] Реальный loopback-запрос подтверждён за ${info.server_time_ms} ms!`;
        }
      } catch {}
    }

    lastSummary = `${res.human}\n\nОтвет JSON:\n${resJsonStr}${liveTag}`;
    statusBadge.className = `badge ${res.status < 300 ? 'badge-ok' : res.status < 500 ? 'badge-warn' : 'badge-err'}`;
    statusBadge.textContent = `${res.status} ${res.text}`;

    if (res.status < 300) sound.success();
    else sound.error();

    runAnimation(res.stopAt, res.status);
    renderXray();
  });

  const unsubTheme = theme.subscribe(() => drawCanvas());
  drawCanvas();
  renderXray();
  return () => {
    if (animFrame) cancelAnimationFrame(animFrame);
    unsubTheme();
  };
}
