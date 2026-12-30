// Приложение 6: Агентная Лаборатория MCP (AgentMCP.exe)
// Наглядно показывает:
// 1) Протокол MCP (Model Context Protocol — «USB-C для ИИ»): JSON-RPC tools/list и tools/call
// 2) Цикл ИИ-агента (Think -> MCP Call -> Observe -> Answer)
// 3) Снежный ком контекстного окна и почему Orchestrator (Opus + Gemini Helium) экономит квоты в разы!

import { sound } from '../core/sound.js';
import { osState } from '../core/state.js';

const MCP_CATALOG = [
  { id: 'postgres', name: 'postgres-mcp', icon: '🗄️', tools: ['query_user(id)', 'list_matches(uid)'], desc: 'Доступ к таблицам PostgreSQL' },
  { id: 'github', name: 'github-mcp', icon: '🐙', tools: ['read_file(repo, path)', 'create_commit(...)'], desc: 'Чтение и пуш в GitHub' },
  { id: 'gdrive', name: 'gdrive-mcp', icon: '📁', tools: ['upload_note(folder, md)', 'list_files(dir)'], desc: 'Запись конспектов на Google Диск' },
  { id: 'music', name: 'music-mcp', icon: '🎵', tools: ['enqueue_track(prompt)'], desc: 'Очередь AI-генерации музыки' },
];

export function mountAgentMcp(container) {
  let runTimer = null;
  let running = false;
  let modelMode = 'orchestrator'; // 'opus' | 'orchestrator'

  container.innerHTML = `
    <p class="app-lead">
      <strong>MCP (Model Context Protocol)</strong> — это единый стандарт («USB-C для ИИ»): подключай или отключай серверы инструментов ниже, а потом запусти цикл агента и посмотри на рост контекстного окна!
    </p>

    <div class="app-grid-2" style="margin-bottom:12px">
      <div class="panel">
        <h3 class="panel-title"><span>🔌 Подключённые MCP-серверы (USB-C)</span></h3>
        <div id="mcp-servers-list" style="display:grid;gap:8px"></div>
      </div>

      <div class="panel">
        <h3 class="panel-title"><span>🧠 Стратегия моделей и расход квоты</span></h3>
        <div class="field">
          <label for="mcp-mode">Режим работы агента:</label>
          <select id="mcp-mode" class="select">
            <option value="orchestrator">⚡ Orchestrator (Opus — только план, Gemini Helium — рутина)</option>
            <option value="opus">🔥 Только Claude Opus High на каждый шаг</option>
          </select>
        </div>
        <div>
          <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px">
            <span>Заполнение контекстного окна (токены):</span>
            <strong id="mcp-tok-label" style="font-family:var(--font-mono)">0 / 200 000</strong>
          </div>
          <div class="mentor-progress-track" style="height:10px">
            <div id="mcp-tok-bar" class="mentor-progress-fill" style="width:2%"></div>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px">
          <span>Расход 5-часовой квоты Claude:</span>
          <span class="badge badge-ok" id="mcp-quota-badge">0% квоты</span>
        </div>
        <div class="field-row">
          <button type="button" class="btn btn-primary" id="mcp-run-btn">▶ Запустить цикл агента</button>
          <button type="button" class="btn btn-sm" id="mcp-reset-btn">↺ Сбросить чат (очистить контекст)</button>
        </div>
      </div>
    </div>

    <div class="panel">
      <h3 class="panel-title">
        <span>📜 Живой лог: цикл ReAct + сырые вызовы JSON-RPC 2.0 (MCP)</span>
        <span class="badge badge-accent" id="mcp-phase-badge">Готов к задаче</span>
      </h3>
      <pre class="code-box" id="mcp-trace" style="min-height:200px">Задача для агента: «Проверь XP игрока Alex в PostgreSQL и сохрани отчёт на Google Диск (или в чат, если Диск отключён)».
Нажми «▶ Запустить цикл агента», чтобы увидеть пошаговый обмен по протоколу MCP!</pre>
    </div>
  `;

  const serversList = container.querySelector('#mcp-servers-list');
  const modeSel = container.querySelector('#mcp-mode');
  const tokLabel = container.querySelector('#mcp-tok-label');
  const tokBar = container.querySelector('#mcp-tok-bar');
  const quotaBadge = container.querySelector('#mcp-quota-badge');
  const phaseBadge = container.querySelector('#mcp-phase-badge');
  const traceEl = container.querySelector('#mcp-trace');

  function renderServers() {
    serversList.innerHTML = '';
    for (const srv of MCP_CATALOG) {
      const active = Boolean(osState.mcpServers[srv.id]);
      const row = document.createElement('label');
      row.style.cssText =
        'display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:8px;background:var(--surface-input);border:1px solid var(--border-subtle);cursor:pointer;';
      row.innerHTML = `
        <div style="display:flex;align-items:center;gap:8px;min-width:0">
          <input type="checkbox" ${active ? 'checked' : ''} data-srv="${srv.id}" />
          <div>
            <div style="font-size:13px;font-weight:600">${srv.icon} <code>${srv.name}</code></div>
            <div style="font-size:11.5px;color:var(--text-muted)">${srv.tools.join(', ')}</div>
          </div>
        </div>
        <span class="badge ${active ? 'badge-ok' : 'badge-err'}">${active ? 'Подключён' : 'Отключён'}</span>
      `;
      row.querySelector('input').addEventListener('change', (e) => {
        osState.mcpServers[srv.id] = e.target.checked;
        sound.click();
        renderServers();
      });
      serversList.appendChild(row);
    }
  }

  function updateMeters(tokens, quotaPct) {
    tokLabel.textContent = `${tokens.toLocaleString('ru-RU')} / 200 000`;
    tokBar.style.width = `${Math.min(100, Math.max(2, (tokens / 60000) * 100))}%`;
    quotaBadge.textContent = `-${quotaPct}% квоты Claude`;
    quotaBadge.className = `badge ${quotaPct <= 4 ? 'badge-ok' : quotaPct <= 10 ? 'badge-warn' : 'badge-err'}`;
  }

  modeSel.addEventListener('change', () => {
    modelMode = modeSel.value;
    sound.click();
  });

  container.querySelector('#mcp-reset-btn').addEventListener('click', () => {
    if (runTimer) clearTimeout(runTimer);
    running = false;
    sound.click();
    updateMeters(0, 0);
    phaseBadge.textContent = 'Контекст очищен';
    traceEl.textContent = '🧹 Новый чистый чат! Эффект снежного кома сброшен к 0 токенов.';
  });

  container.querySelector('#mcp-run-btn').addEventListener('click', () => {
    if (running) return;
    running = true;
    sound.packetSend();

    const activeTools = MCP_CATALOG.filter((s) => osState.mcpServers[s.id]).flatMap((s) =>
      s.tools.map((t) => `${s.name}.${t}`)
    );
    const alex = osState.getUserById(42) || { id: 42, name: 'Alex', xp: 100 };
    const isOrch = modelMode === 'orchestrator';
    const executorName = isOrch ? 'Gemini Helium (исполнитель)' : 'Claude Opus High (дорогой!)';

    const steps = [
      {
        phase: '1. MCP Handshake (tools/list)',
        tokens: 2400,
        quota: isOrch ? 1 : 3,
        text:
          `[ШАГ 1 · MCP Discovery] Агент спрашивает подключённые MCP-серверы: какие инструменты доступны?\n` +
          `→ JSON-RPC: {"jsonrpc":"2.0","method":"tools/list","id":1}\n` +
          `← Найдено инструментов (${activeTools.length}): ${activeTools.join(', ') || 'НИ ОДНОГО!'}`,
      },
      {
        phase: '2. Планирование (Think)',
        tokens: 6800,
        quota: isOrch ? 2 : 7,
        text:
          `\n\n[ШАГ 2 · ПЛАНИРОВЩИК: Claude Opus] Разбирает задачу и строит план из 2 шагов:\n` +
          `  1) Узнать XP игрока #42 через postgres-mcp.\n` +
          `  2) Записать отчёт через gdrive-mcp (если он подключён).`,
      },
      {
        phase: '3. MCP Tool Call → PostgreSQL',
        tokens: 16500,
        quota: isOrch ? 2 : 12,
        text: osState.mcpServers.postgres
          ? `\n\n[ШАГ 3 · ${executorName}] Вызов инструмента через MCP:\n` +
            `→ JSON-RPC: {"jsonrpc":"2.0","method":"tools/call","params":{"name":"postgres-mcp.query_user","args":{"id":42}}}\n` +
            `← Ответ MCP-сервера: {"id":42,"name":"${alex.name}","xp":${alex.xp},"role":"${alex.role || 'Моторный'}"}\n` +
            `  ⚠️ Обрати внимание: этот результат доклеился в конец контекстного окна!`
          : `\n\n[ШАГ 3 · ${executorName}] ⚠️ Сервер postgres-mcp отключён — инструмент недоступен, агент честно сообщает об этом!`,
      },
      {
        phase: '4. MCP Tool Call → Google Drive',
        tokens: 29400,
        quota: isOrch ? 3 : 19,
        text: osState.mcpServers.gdrive
          ? `\n\n[ШАГ 4 · ${executorName}] Повторно читает ВСЮ историю выше + вызывает gdrive-mcp:\n` +
            `→ JSON-RPC: {"jsonrpc":"2.0","method":"tools/call","params":{"name":"gdrive-mcp.upload_note","args":{"folder":"SunAi","text":"Игрок ${alex.name}: ${alex.xp} XP"}}}\n` +
            `← Ответ MCP-сервера: {"ok":true,"file":"report_alex.md"}`
          : `\n\n[ШАГ 4 · ${executorName}] gdrive-mcp отключён — пропускаем запись на Диск и выводим отчёт прямо в ответ.`,
      },
      {
        phase: '5. Готово (Итог)',
        tokens: 34200,
        quota: isOrch ? 3 : 24,
        text:
          `\n\n[ИТОГ] ✅ Агент выполнил задачу!\n` +
          (isOrch
            ? `💡 Режим Orchestrator потратил всего ~3% квоты Claude (Opus только спланировал, а шаги 3–4 сделал лёгкий Gemini Helium!).`
            : `🔥 Один Claude Opus High потратил ~24% 5-часовой квоты — потому что на каждом шаге перечитывал всю разросшуюся историю! Переключи на Orchestrator и сравни!`),
      },
    ];

    traceEl.textContent = '';
    let i = 0;

    function nextStep() {
      if (i >= steps.length) {
        running = false;
        sound.success();
        osState.completeMission('m8_agent_mcp');
        return;
      }
      const s = steps[i];
      phaseBadge.textContent = s.phase;
      traceEl.textContent += s.text;
      traceEl.scrollTop = traceEl.scrollHeight;
      updateMeters(s.tokens, s.quota);
      osState.bumpPacket(6);
      sound.click();
      i += 1;
      runTimer = setTimeout(nextStep, 680);
    }

    nextStep();
  });

  renderServers();
  return () => {
    if (runTimer) clearTimeout(runTimer);
  };
}
