// Приложение: Терминал Хакера (Terminal.exe)
// Живая командная строка, связанная со всем состоянием виртуальной ОС и Энциклопедией!

import { sound } from '../core/sound.js';
import { osState } from '../core/state.js';
import { MISSIONS } from '../data/missions.js';
import { GLOSSARY } from '../data/glossary.js';

export function mountTerminalApp(container, ctxApi) {
  const history = [];
  let histPos = -1;

  container.innerHTML = `
    <div style="display:flex;flex-direction:column;height:100%;gap:10px">
      <div style="display:flex;flex-wrap:wrap;gap:6px">
        <button type="button" class="btn btn-sm" data-cmd="help">help</button>
        <button type="button" class="btn btn-sm" data-cmd="explain mcp">explain mcp</button>
        <button type="button" class="btn btn-sm" data-cmd="nslookup neuromorphia.ru">nslookup</button>
        <button type="button" class="btn btn-sm" data-cmd="curl GET /players">curl /players</button>
        <button type="button" class="btn btn-sm" data-cmd="psql">psql</button>
        <button type="button" class="btn btn-sm" data-cmd="git status">git status</button>
        <button type="button" class="btn btn-sm" data-cmd="docker ps">docker ps</button>
        <button type="button" class="btn btn-sm" data-cmd="ufw status">ufw status</button>
        <button type="button" class="btn btn-sm" data-cmd="status">status</button>
      </div>

      <pre class="code-box" id="term-out" style="flex:1;min-height:260px;font-size:12.5px">ByteOS Kernel Shell v2.0 (Windows Subsystem for Neuromorphia)
Введи 'help', 'explain <термин>' или кликни по любой кнопке сверху.
────────────────────────────────────────────────────────────</pre>

      <form id="term-form" style="display:flex;gap:8px;align-items:center">
        <label for="term-input" style="font-family:var(--font-mono);color:var(--accent);font-weight:700;white-space:nowrap">hacker@byteos:~$</label>
        <input id="term-input" class="input input-mono" autocomplete="off" spellcheck="false" placeholder="Например: explain cors, git status, ufw status, nslookup neuromorphia.ru" />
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
        `Доступные команды ByteOS v2.0:\n` +
        `  explain <термин>           — мгновенно объяснить любой термин из Энциклопедии (explain jwt, explain cors)\n` +
        `  status                     — статус ОС, твой XP, ранг и прогресс по ${MISSIONS.length} миссиям\n` +
        `  nslookup neuromorphia.ru   — как DNS находит IP твоего VPS\n` +
        `  ping neuromorphia.ru       — проверка задержки до сервера в РФ\n` +
        `  curl GET /players          — живой запрос к текущей мини-БД\n` +
        `  psql                       — заглянуть в таблицы users и matches\n` +
        `  git status                 — проверить состояние репозитория и .gitignore\n` +
        `  docker ps                  — список контейнеров Докер-Порта\n` +
        `  ufw status                 — правила фаервола VPS Linux (порты 22, 80, 443)\n` +
        `  mcp list                   — подключённые MCP-серверы ИИ\n` +
        `  cat .env.example           — образец файла секретов\n` +
        `  open <app>                 — открыть окно (netCore, cryptoChain, gitFlow, linuxVps, encyclopedia...)\n` +
        `  clear                      — очистить экран`
      );
      return;
    }
    if (lower.startsWith('explain ')) {
      const q = cmd.slice(8).trim().toLowerCase();
      const found = GLOSSARY.filter(
        (g) =>
          g.term.toLowerCase().includes(q) ||
          g.id.toLowerCase().includes(q) ||
          g.plain.toLowerCase().includes(q)
      ).slice(0, 2);
      if (!found.length) {
        println(`Термин «${q}» не найден. Открой полную Энциклопедию: команда 'open encyclopedia'`);
        return;
      }
      for (const item of found) {
        const clean = (s) => String(s).replace(/<[^>]+>/g, '');
        println(
          `📖 ${item.term} [${item.category}]\n` +
          `   Суть:       ${clean(item.plain)}\n` +
          `   Аналогия:   ${clean(item.analogy)}\n` +
          `   Без этого:  ${clean(item.withoutIt)}\n` +
          `   В проекте:  ${clean(item.inProject)}\n` +
          `   Лаборатория: open ${item.appId}`
        );
      }
      return;
    }
    if (lower === 'status') {
      const rank = osState.getRank();
      println(
        `Ранг:      ${rank.title}\n` +
        `Опыт:      ${osState.xp} XP · Миссий пройдено: ${osState.completedMissions.size} / ${MISSIONS.length}\n` +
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
    if (lower === 'git status') {
      println(
        `On branch main\n` +
        `Your branch is up to date with 'origin/main'.\n\n` +
        `Защита .gitignore активна:\n` +
        `  ✔ .env (секреты и пароли ИГНОРИРУЮТСЯ и не улетят на GitHub)\n` +
        `  ✔ __pycache__/ и node_modules/ исключены\n` +
        `nothing to commit, working tree clean`
      );
      return;
    }
    if (lower === 'ufw status') {
      println(
        `Status: active (Ubuntu UFW Firewall · РФ VPS)\n\n` +
        `To                         Action      From\n` +
        `--                         ------      ----\n` +
        `22/tcp (SSH Ed25519 only)  ALLOW       Anywhere\n` +
        `80/tcp (HTTP → HTTPS)      ALLOW       Anywhere\n` +
        `443/tcp (Caddy TLS 1.3)    ALLOW       Anywhere\n` +
        `5432/tcp (PostgreSQL)      DENY        Anywhere (только внутри Docker!)\n` +
        `6379/tcp (Redis)           DENY        Anywhere (только внутри Docker!)`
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
            `redis           redis:7-alpine            6379/tcp (priv) Up\n` +
            `ai-worker       neuromorph-worker:v1      internal        Up`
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
    println(`Неизвестная команда: '${cmd}'. Введи 'help' или 'explain <термин>'.`);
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
