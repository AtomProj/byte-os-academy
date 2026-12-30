// Приложение 10: Терминал Хакера (Terminal.exe)
// Живая командная строка, связанная со всем состоянием виртуальной ОС!

import { sound } from '../core/sound.js';
import { osState } from '../core/state.js';

export function mountTerminalApp(container, ctxApi) {
  const history = [];
  let histPos = -1;

  container.innerHTML = `
    <div style="display:flex;flex-direction:column;height:100%;gap:10px">
      <div style="display:flex;flex-wrap:wrap;gap:6px">
        <button type="button" class="btn btn-sm" data-cmd="help">help</button>
        <button type="button" class="btn btn-sm" data-cmd="nslookup neuromorphia.ru">nslookup</button>
        <button type="button" class="btn btn-sm" data-cmd="curl GET /players">curl /players</button>
        <button type="button" class="btn btn-sm" data-cmd="psql">psql</button>
        <button type="button" class="btn btn-sm" data-cmd="docker ps">docker ps</button>
        <button type="button" class="btn btn-sm" data-cmd="mcp list">mcp list</button>
        <button type="button" class="btn btn-sm" data-cmd="status">status</button>
      </div>

      <pre class="code-box" id="term-out" style="flex:1;min-height:240px;font-size:12.5px;background:#070c12">ByteOS Kernel Shell v1.0 (Windows Subsystem for Neuromorphia)
Введи 'help' или кликни по любой кнопке сверху.
────────────────────────────────────────────────────────────</pre>

      <form id="term-form" style="display:flex;gap:8px;align-items:center">
        <label for="term-input" style="font-family:var(--font-mono);color:var(--accent);font-weight:700;white-space:nowrap">hacker@byteos:~$</label>
        <input id="term-input" class="input input-mono" autocomplete="off" spellcheck="false" placeholder="Введи команду (например: nslookup neuromorphia.ru)" />
        <button type="submit" class="btn btn-primary btn-sm">Enter</button>
      </form>
    </div>
  `;

  const outEl = container.querySelector('#term-out');
  const form = container.querySelector('#term-form');
  const input = container.querySelector('#term-input');

  function println(text) {
    outEl.textContent += `\n${text}`;
    outEl.scrollTop = outEl.scrollHeight;
  }

  function runCommand(raw) {
    const cmd = raw.trim();
    if (!cmd) return;
    history.unshift(cmd);
    histPos = -1;
    sound.click();
    println(`\nhacker@byteos:~$ ${cmd}`);

    const lower = cmd.toLowerCase();
    if (lower === 'clear') {
      outEl.textContent = 'Терминал очищен. Введи help для списка команд.';
      return;
    }
    if (lower === 'help') {
      println(
        `Доступные команды:\n` +
        `  status                     — статус ОС, твой XP и ранг\n` +
        `  nslookup neuromorphia.ru   — как DNS находит IP твоего VPS\n` +
        `  ping neuromorphia.ru       — проверка задержки до сервера в РФ\n` +
        `  curl GET /players          — живой запрос к текущей мини-БД\n` +
        `  psql                       — заглянуть в таблицы users и matches\n` +
        `  docker ps                  — список контейнеров Докер-Порта\n` +
        `  mcp list                   — подключённые MCP-серверы ИИ\n` +
        `  cat .env.example           — образец файла секретов\n` +
        `  open <app>                 — открыть окно (bitAtom, netPacket, dockerShip...)\n` +
        `  clear                      — очистить экран`
      );
      return;
    }
    if (lower === 'status') {
      const rank = osState.getRank();
      println(
        `Ранг:      ${rank.title}\n` +
        `Опыт:      ${osState.xp} XP · Миссий пройдено: ${osState.completedMissions.size} / 10\n` +
        `Пакетов:   ${osState.metrics.packetsSent}\n` +
        `Бэкенд:    ${osState.nativeBackendOnline ? `Нативный Go Windows (.exe) на 127.0.0.1:${osState.nativePort}` : 'Автономный режим (браузерное ядро)'}`
      );
      return;
    }
    if (lower.startsWith('nslookup')) {
      osState.bumpPacket(4);
      println(
        `Запрос в DNS-сервер (телефонную книгу интернета):\n` +
        `Name:    neuromorphia.ru\n` +
        `Address: 185.104.112.42  (VPS дата-центр Москва, РФ)\n` +
        `TTL:     300 сек`
      );
      return;
    }
    if (lower.startsWith('ping')) {
      osState.bumpPacket(4);
      println(
        `PING neuromorphia.ru (185.104.112.42): 56 байт\n` +
        `64 bytes: icmp_seq=1 ttl=57 time=14.2 ms\n` +
        `64 bytes: icmp_seq=2 ttl=57 time=13.8 ms\n` +
        `--- 0% потерь, средняя задержка 14.0 ms (работает без VPN!) ---`
      );
      return;
    }
    if (lower.startsWith('curl')) {
      osState.bumpPacket(6);
      println(`HTTP/1.1 200 OK\nContent-Type: application/json\n\n${JSON.stringify({ players: osState.db.users }, null, 2)}`);
      return;
    }
    if (lower === 'psql') {
      println(
        `psql (PostgreSQL 16.4 + pgvector)\n` +
        `Таблица users (${osState.db.users.length} строк):\n` +
        osState.db.users.map((u) => `  id=${u.id} | name=${u.name} | xp=${u.xp} | energy=${u.energy}`).join('\n')
      );
      return;
    }
    if (lower === 'docker ps') {
      println(
        osState.dockerRunning
          ? `CONTAINER       IMAGE                     PORTS           STATUS\n` +
            `caddy           caddy:2-alpine            0.0.0.0:443     Up\n` +
            `fastapi         neuromorph-api:v1         8000/tcp        Up\n` +
            `synapse-wars    synapse-wars:v2.1         8080/tcp        Up\n` +
            `postgres        pgvector/pgvector:pg16    5432/tcp (priv) Up\n` +
            `redis           redis:7-alpine            6379/tcp (priv) Up`
          : `Нет запущенных контейнеров. Открой «Докер-Порт» (команда: open dockerShip) и нажми docker-compose up!`
      );
      return;
    }
    if (lower === 'mcp list') {
      const enabled = Object.entries(osState.mcpServers)
        .filter(([, v]) => v)
        .map(([k]) => `  ✔ ${k}-mcp (connected via stdio/JSON-RPC)`);
      println(`Активные MCP-серверы:\n${enabled.join('\n') || '  (нет подключённых серверов)'}`);
      return;
    }
    if (lower === 'cat .env.example') {
      println(
        `# Настоящие пароли кладутся в .env (он в .gitignore и НИКОГДА не попадает в GitHub!)\n` +
        `DATABASE_URL=postgresql+asyncpg://user:password@postgres:5432/neuromorph\n` +
        `JWT_SECRET=generate-64-random-chars-here\n` +
        `MAX_BOT_TOKEN=your-max-bot-token\n` +
        `LLM_BASE_URL=https://your-proxy-or-aggregator/v1`
      );
      return;
    }
    if (lower.startsWith('open ')) {
      const id = cmd.slice(5).trim();
      ctxApi.openAppById(id);
      println(`Запускаем приложение '${id}'...`);
      return;
    }

    sound.error();
    println(`Неизвестная команда: '${cmd}'. Введи 'help' для списка команд.`);
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    runCommand(input.value);
    input.value = '';
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' && history.length) {
      e.preventDefault();
      histPos = Math.min(history.length - 1, histPos + 1);
      input.value = history[histPos];
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      histPos = Math.max(-1, histPos - 1);
      input.value = histPos === -1 ? '' : history[histPos];
    }
  });

  container.querySelectorAll('[data-cmd]').forEach((btn) => {
    btn.addEventListener('click', () => runCommand(btn.dataset.cmd));
  });
}
