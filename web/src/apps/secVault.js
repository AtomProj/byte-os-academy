// Приложение 8: Кибер-Щит (SecVault.exe)
// 1) Реальный SHA-256 хэш пароля («мясорубка в одну сторону») + лавинный эффект
// 2) Лаборатория JWT-браслета: попытка хакера подменить user_id=42 -> 1 (админ)
// 3) Тренажёр 3 атак (SQL-инъекция, XSS, Brute-force/DDoS Rate Limit 429) с тумблерами защиты

import { sound } from '../core/sound.js';
import { osState } from '../core/state.js';

async function sha256Hex(text) {
  if (window.crypto && window.crypto.subtle) {
    const data = new TextEncoder().encode(text);
    const buf = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback (если контекст не secure)
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0').repeat(8);
}

export function mountSecVault(container) {
  let storedHash = '';
  let jwtPayload = { user_id: 42, name: 'Alex', role: 'player' };
  let jwtTampered = false;
  let rateCount = 0;

  container.innerHTML = `
    <p class="app-lead">
      Проверь на себе 3 главных щита любого сайта: <strong>хэширование паролей</strong>, <strong>подпись JWT в HttpOnly-куке</strong> и <strong>отражение атак (SQLi, XSS, Rate Limit)</strong>.
    </p>

    <div class="app-grid-2" style="margin-bottom:12px">
      <div class="panel">
        <h3 class="panel-title"><span>🥩 1. Хэш-мясорубка пароля (SHA-256 + Соль)</span></h3>
        <div class="field-row">
          <div class="field">
            <label for="sec-pwd">Пароль пользователя:</label>
            <input id="sec-pwd" class="input input-mono" value="neuromorph2026" />
          </div>
          <button type="button" class="btn btn-sm" id="sec-flip-char">Изменить 1 символ</button>
        </div>
        <pre class="code-box" id="sec-hash-out" style="font-size:11.5px"></pre>
        <div class="field-row">
          <button type="button" class="btn btn-sm btn-primary" id="sec-save-hash">Сохранить хэш в БД</button>
          <button type="button" class="btn btn-sm" id="sec-verify-hash">Проверить вход с этим паролем</button>
        </div>
        <div class="callout" id="sec-hash-status" style="font-size:12px">
          Поменяй хоть 1 букву — весь хэш перевернётся до неузнаваемости (лавинный эффект), а обратно пароль восстановить невозможно!
        </div>
      </div>

      <div class="panel">
        <h3 class="panel-title">
          <span>🎫 2. Взлом JWT-браслета (HttpOnly Cookie)</span>
          <span class="badge badge-ok" id="sec-jwt-badge">✅ Подпись верна</span>
        </h3>
        <pre class="code-box" id="sec-jwt-box" style="font-size:11.5px"></pre>
        <div class="field-row">
          <button type="button" class="btn btn-danger btn-sm" id="sec-jwt-hack">😈 Подменить user_id=42 → 1 (admin)</button>
          <button type="button" class="btn btn-sm" id="sec-jwt-reset">↺ Вернуть честный токен</button>
        </div>
        <div class="callout" id="sec-jwt-status" style="font-size:12px">
          Подпись сделана секретным ключом <code>JWT_SECRET</code> из файла <code>.env</code>. Попробуй стать админом!
        </div>
      </div>
    </div>

    <div class="panel">
      <h3 class="panel-title"><span>⚔️ 3. Полигон отражения атак (включай и выключай защиту!)</span></h3>
      <div class="app-grid-3">
        <div class="panel">
          <strong style="font-size:13px">💉 SQL-инъекция</strong>
          <label style="font-size:12px;display:flex;gap:6px;align-items:center">
            <input type="checkbox" id="sec-orm-on" checked /> Защита ORM (SQLAlchemy)
          </label>
          <button type="button" class="btn btn-amber btn-sm" id="sec-run-sqli">Ввести <code>' OR 1=1 --</code></button>
          <pre class="code-box" id="sec-sqli-out" style="font-size:11px;min-height:80px">Нажми кнопку атаки</pre>
        </div>

        <div class="panel">
          <strong style="font-size:13px">🕷️ XSS-атака в чате</strong>
          <label style="font-size:12px;display:flex;gap:6px;align-items:center">
            <input type="checkbox" id="sec-xss-on" checked /> Экранирование (React)
          </label>
          <button type="button" class="btn btn-amber btn-sm" id="sec-run-xss">Отправить <code>&lt;script&gt;...</code></button>
          <pre class="code-box" id="sec-xss-out" style="font-size:11px;min-height:80px">Нажми кнопку атаки</pre>
        </div>

        <div class="panel">
          <strong style="font-size:13px">🌊 Спам / Brute-force</strong>
          <div style="font-size:12px;color:var(--text-muted)">Лимит: 5 запросов / окно</div>
          <button type="button" class="btn btn-amber btn-sm" id="sec-run-rate">⚡ Нажать быстро (флуд)</button>
          <pre class="code-box" id="sec-rate-out" style="font-size:11px;min-height:80px">Счётчик: 0 / 5</pre>
        </div>
      </div>
    </div>
  `;

  const pwdInp = container.querySelector('#sec-pwd');
  const hashOut = container.querySelector('#sec-hash-out');
  const hashStatus = container.querySelector('#sec-hash-status');
  const jwtBox = container.querySelector('#sec-jwt-box');
  const jwtBadge = container.querySelector('#sec-jwt-badge');
  const jwtStatus = container.querySelector('#sec-jwt-status');

  async function updateHash() {
    const salt = 's4lt_42_neuromorph';
    const h = await sha256Hex(`${salt}:${pwdInp.value}`);
    hashOut.textContent = `Соль: ${salt}\nХэш в БД:\n$sha256$${h}`;
    return h;
  }

  pwdInp.addEventListener('input', updateHash);
  container.querySelector('#sec-flip-char').addEventListener('click', () => {
    const v = pwdInp.value || 'pass';
    pwdInp.value = v.endsWith('!') ? v.slice(0, -1) : v + '!';
    sound.click();
    updateHash();
  });

  container.querySelector('#sec-save-hash').addEventListener('click', async () => {
    storedHash = await updateHash();
    sound.success();
    hashStatus.className = 'callout callout-ok';
    hashStatus.textContent = '✅ Хэш сохранён в таблицу users. Сам пароль НИГДЕ не записан! Попробуй изменить 1 символ и нажать «Проверить вход».';
  });

  container.querySelector('#sec-verify-hash').addEventListener('click', async () => {
    const cur = await updateHash();
    if (!storedHash) {
      storedHash = cur;
    }
    if (cur === storedHash) {
      sound.success();
      hashStatus.className = 'callout callout-ok';
      hashStatus.textContent = '✅ Свежий «фарш» совпал с хэшем в БД! Пароль верный — сервер выдаёт HttpOnly-куку.';
    } else {
      sound.error();
      hashStatus.className = 'callout callout-err';
      hashStatus.textContent = '❌ 401 Unauthorized — хэши НЕ совпали! Пароль неверный.';
    }
  });

  function renderJwt() {
    const headerB64 = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).replace(/=+$/, '');
    const payloadB64 = btoa(JSON.stringify(jwtPayload)).replace(/=+$/, '');
    const validSig = '8fA3kP9xQ2mV_REAL_SERVER_SEAL_42';
    jwtBox.textContent =
      `Header:  {"alg":"HS256","typ":"JWT"}\n` +
      `Payload: ${JSON.stringify(jwtPayload)}\n` +
      `Токен:   ${headerB64}.${payloadB64}.${validSig}`;
    if (jwtTampered) {
      jwtBadge.className = 'badge badge-err';
      jwtBadge.textContent = '❌ 401 Подпись сломана!';
      jwtStatus.className = 'callout callout-err';
      jwtStatus.innerHTML =
        '<strong>❌ Атака провалилась!</strong> Ты поменял <code>user_id</code> на <code>1</code>, но сервер пересчитал подпись своим ключом из <code>.env</code> — печати не совпали! Ответ: <code>401 Unauthorized</code>.';
    } else {
      jwtBadge.className = 'badge badge-ok';
      jwtBadge.textContent = '✅ Подпись верна';
      jwtStatus.className = 'callout callout-ok';
      jwtStatus.textContent = '✅ Цифровая печать совпала. Сервер точно знает, что это user_id=42 (player).';
    }
  }

  container.querySelector('#sec-jwt-hack').addEventListener('click', () => {
    jwtPayload = { user_id: 1, name: 'Alex', role: 'SUPER_ADMIN' };
    jwtTampered = true;
    sound.error();
    osState.setMissionFlag('jwtTampered');
    renderJwt();
  });

  container.querySelector('#sec-jwt-reset').addEventListener('click', () => {
    jwtPayload = { user_id: 42, name: 'Alex', role: 'player' };
    jwtTampered = false;
    sound.success();
    renderJwt();
  });

  // Атаки
  container.querySelector('#sec-run-sqli').addEventListener('click', () => {
    const safe = container.querySelector('#sec-orm-on').checked;
    const out = container.querySelector('#sec-sqli-out');
    if (safe) {
      sound.success();
      osState.setMissionFlag('sqliBlocked');
      out.textContent =
        `✅ ORM передал ввод как параметр:\n` +
        `WHERE name = $1  ($1 = "' OR 1=1 --")\n` +
        `База ищет просто странное имя — взлом невозможен!`;
    } else {
      sound.error();
      out.textContent =
        `☠️ СКЛЕЙКА СТРОК БЕЗ ORM:\n` +
        `SELECT * FROM users WHERE name = '' OR 1=1 --'\n` +
        `❌ БАЗА СЛИЛА ВСЕХ ПОЛЬЗОВАТЕЛЕЙ!`;
    }
  });

  container.querySelector('#sec-run-xss').addEventListener('click', () => {
    const safe = container.querySelector('#sec-xss-on').checked;
    const out = container.querySelector('#sec-xss-out');
    if (safe) {
      sound.success();
      out.textContent =
        `✅ React экранировал символы:\n` +
        `&lt;script&gt;steal()&lt;/script&gt;\n` +
        `Показалось как безопасный текст, код НЕ выполнился!`;
    } else {
      sound.error();
      out.textContent =
        `☠️ innerHTML БЕЗ ЗАЩИТЫ:\n` +
        `❌ Скрипт злоумышленника запустился у всех в чате!`;
    }
  });

  container.querySelector('#sec-run-rate').addEventListener('click', () => {
    rateCount += 1;
    const out = container.querySelector('#sec-rate-out');
    if (rateCount <= 5) {
      sound.click();
      out.textContent = `✅ 200 OK · Запросов в окне: ${rateCount} / 5\nЖми ещё быстрее, чтобы пробить лимит!`;
    } else {
      sound.error();
      out.textContent = `🛡️ 429 Too Many Requests!\nRedis-лимитер заблокировал флуд (${rateCount} запросов).\nЧерез 60 сек окно сбросится.`;
    }
  });

  updateHash().then((h) => {
    storedHash = h;
  });
  renderJwt();
}
