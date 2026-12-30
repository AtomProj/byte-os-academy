// Приложение: Git, GitHub и CI/CD (GitFlow.exe)
// 1) Защита .gitignore: попытка добавить .env vs чистый файл auth_max.py
// 2) Интерактивный поток веток: checkout -b -> git add -> git commit -> Pull Request & Merge
// 3) Робот GitHub Actions CI/CD (4 автоматических шага: Lint -> pytest -> Docker Build -> Deploy VPS)

import { sound } from '../core/sound.js';
import { osState } from '../core/state.js';

const CI_STEPS = [
  { name: '1. Ruff / ESLint (Линтер)', cmd: 'ruff check backend/ && npm run lint', detail: 'Синтаксис и стиль кода чистые (0 ошибок).' },
  { name: '2. pytest (Автотесты API)', cmd: 'pytest tests/ -q', detail: '18 из 18 тестов пройдены (Auth, CORS, Foreign Key, NeuroChain).' },
  { name: '3. Docker Build (Образ)', cmd: 'docker build -t neuromorph-api:sha-9f4a .', detail: 'Слои кэшированы, образ 142 МБ успешно собран.' },
  { name: '4. Deploy на РФ VPS', cmd: 'ssh vps "docker compose pull && docker compose up -d"', detail: 'Новый контейнер запущен без простоя (zero-downtime)!' },
];

export function mountGitFlow(container) {
  let branchCreated = false;
  let fileStaged = false;
  let committed = false;
  let merged = false;
  let ciRunning = false;
  let ciTimers = [];

  container.innerHTML = `
    <p class="app-lead">
      Разберись раз и навсегда с <strong>Git, ветками, .gitignore и GitHub Actions</strong> — чтобы твои ИИ-агенты никогда не затёрли рабочий код и не слили пароли из <code>.env</code>!
    </p>

    <div class="app-grid-2" style="margin-bottom:12px">
      <div class="panel">
        <h3 class="panel-title">
          <span>🛡️ 1. Тест защиты <code>.gitignore</code></span>
          <span class="badge badge-accent" id="gf-stage-badge">Staging пуст</span>
        </h3>
        <div style="font-size:12.5px;color:var(--text-muted)">
          В папке проекта лежат 2 файла. Попробуй добавить оба в коммит (<code>git add</code>) и посмотри, как сработает охрана <code>.gitignore</code>:
        </div>
        <div style="display:grid;gap:8px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;background:var(--surface-input);border:1px solid var(--border-subtle)">
            <div>
              <code style="color:var(--err)">.env</code>
              <div style="font-size:11.5px;color:var(--text-muted)">Секреты: JWT_SECRET, MAX_BOT_TOKEN, DB_PASS</div>
            </div>
            <button type="button" class="btn btn-danger btn-sm" id="gf-add-env">git add .env</button>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;background:var(--surface-input);border:1px solid var(--border-subtle)">
            <div>
              <code>auth_max.py</code>
              <div style="font-size:11.5px;color:var(--text-muted)">Чистый код входа через бота MAX</div>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="gf-add-code">git add auth_max.py</button>
          </div>
        </div>
        <pre class="code-box" id="gf-git-log" style="min-height:92px">Нажми сначала «git add .env», чтобы убедиться, что .gitignore спасёт секреты!</pre>
      </div>

      <div class="panel">
        <h3 class="panel-title">
          <span>🌿 2. Ветка → Коммит → Pull Request → Merge</span>
          <span class="badge badge-ok" id="gf-branch-badge">ветка: main</span>
        </h3>
        <div style="display:flex;flex-wrap:wrap;gap:6px">
          <button type="button" class="btn btn-sm btn-primary" id="gf-step-branch">1. checkout -b feature/max-auth</button>
          <button type="button" class="btn btn-sm" id="gf-step-commit">2. git commit</button>
          <button type="button" class="btn btn-sm btn-amber" id="gf-step-merge">3. Pull Request → Merge в main</button>
        </div>
        <pre class="code-box" id="gf-graph" style="min-height:142px;font-size:12px"></pre>
      </div>
    </div>

    <div class="panel">
      <h3 class="panel-title">
        <span>🤖 3. Конвейер CI/CD (GitHub Actions после <code>git push</code>)</span>
        <button type="button" class="btn btn-primary btn-sm" id="gf-ci-btn">▶ Запустить CI/CD Pipeline (GitHub Actions)</button>
      </h3>
      <div class="app-grid-2" id="gf-ci-grid"></div>
    </div>
  `;

  const stageBadge = container.querySelector('#gf-stage-badge');
  const branchBadge = container.querySelector('#gf-branch-badge');
  const gitLog = container.querySelector('#gf-git-log');
  const graphEl = container.querySelector('#gf-graph');
  const ciGrid = container.querySelector('#gf-ci-grid');

  function renderGraph() {
    const lines = [
      'main:   (● a10f)──(● b44e)  ← стабильная рабочая версия',
    ];
    if (branchCreated) {
      lines.push('                    \\');
      lines.push(
        committed
          ? 'feature/max-auth:    └──(● c92d: "feat: вход через MAX")'
          : 'feature/max-auth:    └──(○ в разработке — main не затронут!)'
      );
    }
    if (merged) {
      lines.push('                                      /');
      lines.push('main:   ────────────────────────(● d77a: Merge PR #12 ✅)');
      lines.push('\n✔ Откат к любой точке истории занимает 1 секунду: git revert d77a');
    }
    graphEl.textContent = lines.join('\n');
    branchBadge.textContent = merged ? 'ветка: main (PR #12 влит!)' : branchCreated ? 'ветка: feature/max-auth' : 'ветка: main';
  }

  function renderCiCards(doneCount = 0, activeIdx = -1) {
    ciGrid.innerHTML = '';
    CI_STEPS.forEach((st, idx) => {
      const done = idx < doneCount;
      const active = idx === activeIdx;
      const card = document.createElement('div');
      card.className = 'panel';
      card.style.padding = '10px 12px';
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
          <strong style="font-size:13px">${st.name}</strong>
          <span class="badge ${done ? 'badge-ok' : active ? 'badge-warn' : ''}">${done ? '✅ Passed' : active ? '⏳ Running...' : 'Ожидает'}</span>
        </div>
        <div style="font-family:var(--font-mono);font-size:11px;color:var(--text-dim)">$ ${st.cmd}</div>
        <div style="font-size:12px;color:var(--text-muted)">${done ? st.detail : 'Запустится автоматически после git push'}</div>
      `;
      ciGrid.appendChild(card);
    });
  }

  container.querySelector('#gf-add-env').addEventListener('click', () => {
    sound.success();
    osState.setMissionFlag('gitEnvBlocked');
    gitLog.textContent =
      `$ git add .env\n` +
      `🛡️ The following paths are ignored by one of your .gitignore files:\n` +
      `    .env\n` +
      `✅ БРАВО! .gitignore заблокировал .env — твои пароли и API-ключи НЕ утекут на GitHub!`;
  });

  container.querySelector('#gf-add-code').addEventListener('click', () => {
    fileStaged = true;
    sound.click();
    stageBadge.className = 'badge badge-ok';
    stageBadge.textContent = 'В Staging: auth_max.py';
    gitLog.textContent =
      `$ git add auth_max.py\n` +
      `✔ Файл auth_max.py попал в коробку Staging Area и готов к git commit!`;
  });

  container.querySelector('#gf-step-branch').addEventListener('click', () => {
    branchCreated = true;
    sound.click();
    renderGraph();
    gitLog.textContent =
      `$ git checkout -b feature/max-auth\n` +
      `✔ Создана изолированная ветка feature/max-auth. Теперь можно спокойно вайбкодить с агентом, не ломая main!`;
  });

  container.querySelector('#gf-step-commit').addEventListener('click', () => {
    if (!branchCreated) branchCreated = true;
    if (!fileStaged) fileStaged = true;
    committed = true;
    stageBadge.className = 'badge badge-ok';
    stageBadge.textContent = 'Снимок c92d сохранён';
    sound.success();
    renderGraph();
    gitLog.textContent =
      `$ git commit -m "feat: вход через бота MAX"\n` +
      `[feature/max-auth c92d18f] 1 file changed, 48 insertions(+)\n` +
      `✔ Снимок в истории сохранён! Теперь можно делать Pull Request → Merge.`;
  });

  container.querySelector('#gf-step-merge').addEventListener('click', () => {
    if (!branchCreated) branchCreated = true;
    if (!committed) committed = true;
    merged = true;
    sound.success();
    osState.bumpPacket(5);
    renderGraph();
    gitLog.textContent =
      `$ gh pr merge #12 --squash\n` +
      `✔ Ветка feature/max-auth проверена и безопасно влита в main (коммит d77a)!\n` +
      `👉 Теперь жми «▶ Запустить CI/CD Pipeline» ниже!`;
  });

  container.querySelector('#gf-ci-btn').addEventListener('click', () => {
    if (ciRunning) return;
    ciRunning = true;
    ciTimers.forEach((t) => clearTimeout(t));
    ciTimers = [];
    sound.packetSend();
    osState.bumpPacket(8);
    renderCiCards(0, 0);

    CI_STEPS.forEach((_, idx) => {
      ciTimers.push(
        setTimeout(() => {
          sound.click();
          const done = idx + 1;
          renderCiCards(done, done < CI_STEPS.length ? done : -1);
          if (done === CI_STEPS.length) {
            ciRunning = false;
            sound.success();
            osState.setMissionFlag('gitCiRan');
            gitLog.textContent =
              `🚀 GitHub Actions Pipeline #42: ALL 4 CHECKS PASSED!\n` +
              `✅ Код прошёл линтер, тесты, собрался в Docker-образ и автоматически обновил VPS!`;
          }
        }, (idx + 1) * 620)
      );
    });
  });

  renderGraph();
  renderCiCards(0, -1);

  return () => {
    ciTimers.forEach((t) => clearTimeout(t));
  };
}
