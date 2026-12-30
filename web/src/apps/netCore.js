// Приложение: Фундамент Сети — DNS, TCP, TLS (NetCore.exe)
// 1) Пошаговый DNS-поиск (Root . -> .ru -> NS -> 185.104.112.42)
// 2) TCP 3-Way Handshake (SYN -> SYN-ACK -> ACK) + потеря и авто-переотправка пакета #2 на Canvas
// 3) Сниффер кафе Wi-Fi: сравнение открытого HTTP и зашифрованного HTTPS (TLS 1.3)

import { sound } from '../core/sound.js';
import { osState } from '../core/state.js';
import { theme } from '../core/theme.js';

const DNS_NODES = [
  { name: 'Твой браузер', sub: 'Кто знает домен?' },
  { name: 'Root DNS (.)', sub: 'Спроси зону .ru' },
  { name: 'DNS зоны .ru', sub: 'Спроси NS-сервер' },
  { name: 'NS-сервер', sub: 'A: 185.104.112.42' },
];

export function mountNetCore(container) {
  let mode = 'idle'; // 'idle' | 'dns' | 'tcp'
  let stepIdx = 0;
  let timers = [];
  let useTls = false;

  container.innerHTML = `
    <p class="app-lead">
      Прежде чем полетит первый HTTP-запрос, интернет решает 3 задачи: <strong>находит IP по имени (DNS)</strong>, <strong>договаривается о надёжной доставке (TCP)</strong> и <strong>шифрует канал (TLS/HTTPS)</strong>. Пройди все 3 шага ниже!
    </p>

    <div class="panel" style="margin-bottom:12px">
      <h3 class="panel-title">
        <span>🌍 1–2. Живая схема DNS и TCP Handshake</span>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn btn-sm btn-primary" id="nc-dns-btn">1. Поиск в DNS (neuromorphia.ru → IP)</button>
          <button type="button" class="btn btn-sm btn-amber" id="nc-tcp-btn">2. TCP Handshake + Потеря пакета #2</button>
        </div>
      </h3>
      <canvas id="nc-canvas" class="canvas-frame" width="880" height="175"></canvas>
      <pre class="code-box" id="nc-trace" style="min-height:110px">Нажми «1. Поиск в DNS», чтобы увидеть, как доменное имя превращается в IP-адрес сервера в Москве, а затем проверь надёжность TCP!</pre>
    </div>

    <div class="panel">
      <h3 class="panel-title">
        <span>☕ 3. Сниффер в общественном Wi-Fi: HTTP vs HTTPS (TLS 1.3)</span>
        <span class="badge badge-err" id="nc-tls-badge">🔓 HTTP (БЕЗ шифрования)</span>
      </h3>

      <div class="field-row" style="align-items:center">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13.5px;font-weight:600">
          <input type="checkbox" id="nc-tls-toggle" />
          <span>Включить <strong>HTTPS (TLS 1.3 🔒)</strong> — шифрование сертификатом Let’s Encrypt (порт :443)</span>
        </label>
        <button type="button" class="btn btn-primary btn-sm" id="nc-sniff-btn">🕵️ 3. Подслушать в кафе Wi-Fi</button>
      </div>

      <div class="app-grid-2">
        <div>
          <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px">Что отправляет твой браузер:</div>
          <pre class="code-box" style="min-height:92px">POST /api/login HTTP/1.1
Host: neuromorphia.ru

{"email": "alex@mail.ru", "code": "749201"}</pre>
        </div>
        <div>
          <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px">Что перехватывает хакер на том же Wi-Fi:</div>
          <pre class="code-box" id="nc-sniff-out" style="min-height:92px">Нажми «🕵️ 3. Подслушать в кафе Wi-Fi» сначала без TLS, а потом с включённым TLS!</pre>
        </div>
      </div>
    </div>
  `;

  const canvas = container.querySelector('#nc-canvas');
  const ctx = canvas.getContext('2d');
  const traceEl = container.querySelector('#nc-trace');
  const tlsToggle = container.querySelector('#nc-tls-toggle');
  const tlsBadge = container.querySelector('#nc-tls-badge');
  const sniffOut = container.querySelector('#nc-sniff-out');

  function clearTimers() {
    timers.forEach((t) => clearTimeout(t));
    timers = [];
  }

  function draw() {
    const p = theme.getCanvasPalette();
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, w, h);

    if (mode === 'tcp') {
      // Левый узел — Клиент, правый — Сервер VPS
      const lx = 110;
      const rx = w - 110;
      ctx.fillStyle = p.nodeBg;
      ctx.strokeStyle = p.sky;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(22, 22, 165, h - 44, 10);
      ctx.roundRect(w - 187, 22, 165, h - 44, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = p.text;
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💻 Твой ПК', 104, 78);
      ctx.fillText('🖥️ VPS (Москва)', w - 104, 78);
      ctx.fillStyle = p.muted;
      ctx.font = '11px Consolas, monospace';
      ctx.fillText('Порт :54120', 104, 98);
      ctx.fillText('185.104.112.42:443', w - 104, 98);

      const flows = [
        { y: 34, dir: 1, label: '1) SYN — «Привет, ты на связи?»', col: p.sky },
        { y: 62, dir: -1, label: '2) SYN-ACK — «Да, я готов!»', col: p.accent },
        { y: 90, dir: 1, label: '3) ACK — «Канал открыт!»', col: p.ok },
        { y: 118, dir: 1, label: '4) Пакет #2 ПОТЕРЯН в пути! 💥', col: p.err, broken: true },
        { y: 146, dir: 1, label: '5) Авто-переотправка #2 → ACK ✅', col: p.ok },
      ];

      flows.slice(0, stepIdx).forEach((f) => {
        const x1 = 196;
        const x2 = w - 196;
        ctx.strokeStyle = f.col;
        ctx.lineWidth = 2.4;
        ctx.setLineDash(f.broken ? [6, 5] : []);
        ctx.beginPath();
        ctx.moveTo(f.dir > 0 ? x1 : x2, f.y);
        ctx.lineTo(f.broken ? (x1 + x2) / 2 + 40 : f.dir > 0 ? x2 : x1, f.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = f.col;
        ctx.font = '700 11.5px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(f.label, w / 2, f.y - 6);
      });
      return;
    }

    // Режим DNS (или idle)
    const padX = 105;
    const stepX = (w - padX * 2) / (DNS_NODES.length - 1);
    const midY = 88;

    ctx.strokeStyle = p.line;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(padX, midY);
    ctx.lineTo(w - padX, midY);
    ctx.stroke();

    DNS_NODES.forEach((n, idx) => {
      const x = padX + idx * stepX;
      const active = mode === 'dns' && idx <= stepIdx;
      ctx.fillStyle = active ? p.nodeActiveBg : p.nodeBg;
      ctx.strokeStyle = active ? p.accent : p.border;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x - 84, midY - 30, 168, 60, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = p.text;
      ctx.font = '700 12.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(n.name, x, midY - 5);

      ctx.fillStyle = active ? p.accent : p.muted;
      ctx.font = '11px Consolas, monospace';
      ctx.fillText(n.sub, x, midY + 15);
    });

    if (mode === 'dns' && stepIdx >= 3) {
      ctx.fillStyle = p.ok;
      ctx.beginPath();
      ctx.roundRect(w / 2 - 184, 12, 368, 28, 7);
      ctx.fill();
      ctx.fillStyle = p.pillInk;
      ctx.font = '700 11.5px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('✅ DNS кэш: neuromorphia.ru = 185.104.112.42', w / 2, 30);
    }
  }

  container.querySelector('#nc-dns-btn').addEventListener('click', () => {
    clearTimers();
    mode = 'dns';
    stepIdx = 0;
    sound.packetSend();
    osState.bumpPacket(6);

    const logs = [
      '1) Браузер проверяет локальный кэш: «Где живёт neuromorphia.ru?» — в кэше нет, идём к Root DNS (.)',
      '2) Root DNS (.): «Я отвечаю за верхний уровень — спроси серверы зоны .ru»',
      '3) Сервер зоны .ru: «Этим доменом управляет ns1.reg-provider.ru — спроси у него»',
      '4) NS-сервер возвращает A-запись: neuromorphia.ru → 185.104.112.42 (TTL 300 сек)!\n✅ IP найден за 18 мс! Теперь браузер знает, на какой сервер стучаться по TCP.',
    ];

    traceEl.textContent = logs[0];
    draw();

    [1, 2, 3].forEach((i) => {
      timers.push(
        setTimeout(() => {
          stepIdx = i;
          traceEl.textContent += `\n${logs[i]}`;
          if (i === 3) {
            sound.success();
            osState.setMissionFlag('netDnsOk');
          } else {
            sound.click();
          }
          draw();
        }, i * 520)
      );
    });
  });

  container.querySelector('#nc-tcp-btn').addEventListener('click', () => {
    clearTimers();
    mode = 'tcp';
    stepIdx = 0;
    sound.packetSend();
    osState.bumpPacket(8);

    const tcpLogs = [
      '1) [SYN] Браузер → VPS:443: «Привет! Хочу открыть надёжное TCP-соединение (seq=100)»',
      '2) [SYN-ACK] VPS → Браузер: «Слышу тебя! Подтверждаю (ack=101, seq=500)»',
      '3) [ACK] Браузер → VPS: «Договорились! Тройное рукопожатие завершено за 14 мс»',
      '4) [LOSS] Шлём пакеты #1, #2, #3... Роутер по дороге потерял Пакет #2! 💥',
      '5) [RETRANSMIT] TCP не дождался подтверждения ACK #2 и САМ переотправил Пакет #2!\n✅ Все байты собрались в правильном порядке без потерь — поэтому HTTP и JSON не бьются.',
    ];

    traceEl.textContent = '';
    tcpLogs.forEach((line, idx) => {
      timers.push(
        setTimeout(() => {
          stepIdx = idx + 1;
          traceEl.textContent += (idx ? '\n' : '') + line;
          if (idx === 3) sound.error();
          else if (idx === 4) sound.success();
          else sound.click();
          draw();
        }, idx * 540)
      );
    });
  });

  tlsToggle.addEventListener('change', () => {
    useTls = tlsToggle.checked;
    sound.bitFlip(useTls);
    tlsBadge.className = `badge ${useTls ? 'badge-ok' : 'badge-err'}`;
    tlsBadge.textContent = useTls ? '🔒 HTTPS (TLS 1.3 активен)' : '🔓 HTTP (БЕЗ шифрования)';
  });

  container.querySelector('#nc-sniff-btn').addEventListener('click', () => {
    osState.bumpPacket(5);
    if (!useTls) {
      sound.error();
      sniffOut.textContent =
        `☠️ КАРАУЛ! Хакер в кафе читает ВЕСЬ трафик открытым текстом:\n` +
        `POST /api/login HTTP/1.1\n` +
        `{"email": "alex@mail.ru", "code": "749201"}  ← КОД УКРАДЕН!\n\n` +
        `👉 Теперь включи галочку «HTTPS (TLS 1.3 🔒)» выше и нажми кнопку ещё раз!`;
    } else {
      sound.success();
      osState.setMissionFlag('netTlsChecked');
      sniffOut.textContent =
        `🛡️ TLS 1.3 ЗАШИФРОВАЛ КАНАЛ! Вот ВСЁ, что видит хакер в кафе:\n` +
        `17 03 03 00 4A 9C F2 8B 1E A0 44 7D E3 55 19 C8 ...\n` +
        `Случайный шум байтов! Ключи шифрования известны только твоему браузеру и Caddy на VPS.\n` +
        `✅ Даже адрес /api/login и JSON полностью скрыты от провайдера и Wi-Fi роутера!`;
    }
  });

  const unsubTheme = theme.subscribe(() => draw());
  draw();

  return () => {
    clearTimers();
    unsubTheme();
  };
}
