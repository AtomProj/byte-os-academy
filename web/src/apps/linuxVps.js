// Приложение: Linux, VPS и Запуск в РФ (LinuxVps.exe)
// 1) Пошаговый 6-шаговый тренажёр реального запуска на российском Ubuntu VPS
// 2) Интерактивный чек-лист доступа из РФ без VPN + 152-ФЗ + прокси для ИИ

import { sound } from '../core/sound.js';
import { osState } from '../core/state.js';

const VPS_STEPS = [
  {
    id: 1,
    title: '1. Домен .ru + DNS A-запись',
    cmd: 'DNS A: neuromorphia.ru → 185.104.112.42 (TTL 300)',
    output: '✔ Домен neuromorphia.ru (~300 ₽/год) привязан к IP твоего VPS в Москве.\n   Проверка: dig +short neuromorphia.ru → 185.104.112.42',
    why: 'Без DNS-записи люди не смогут зайти по красивому имени, а Caddy не сможет выпустить SSL-сертификат.',
  },
  {
    id: 2,
    title: '2. Вход по SSH-ключу Ed25519 (без пароля)',
    cmd: 'ssh-copy-id -i ~/.ssh/id_ed25519.pub deploy@185.104.112.42 && sed -i "s/PasswordAuthentication yes/PasswordAuthentication no/" /etc/ssh/sshd_config',
    output: '✔ SSH-ключ установлен, вход по паролю ОТКЛЮЧЁН!\n   Боты-подборщики паролей теперь бессильны.',
    why: 'В первые 10 минут жизни нового VPS его начинают атаковать тысячи ботов по порту 22. SSH-ключ делает взлом невозможным.',
  },
  {
    id: 3,
    title: '3. Фаервол UFW (только порты 22, 80, 443)',
    cmd: 'sudo ufw default deny incoming && sudo ufw allow 22,80,443/tcp && sudo ufw enable',
    output: '✔ Firewall is active and enabled on system startup.\n   Открыты: 22 (SSH), 80 (HTTP), 443 (HTTPS Caddy).\n   Закрыты: 5432 (Postgres), 6379 (Redis), 8000 (FastAPI).',
    why: 'Никто в интернете не сможет постучаться напрямую в базу данных или внутренние сервисы.',
  },
  {
    id: 4,
    title: '4. Клон GitHub + создание секретного .env',
    cmd: 'git clone https://github.com/AtomProj/neuromorphia.git && nano .env && chmod 600 .env',
    output: '✔ Файл .env создан только на сервере (права 600 — читает только владелец).\n   Внутри: DATABASE_URL, JWT_SECRET, MAX_BOT_TOKEN, LLM_BASE_URL.',
    why: 'Секреты живут только на VPS и никогда не светятся в репозитории GitHub.',
  },
  {
    id: 5,
    title: '5. Запуск всего стека (Docker + Caddy HTTPS)',
    cmd: 'docker compose -f compose.prod.yml up -d --build',
    output: '✔ 6 контейнеров запущены (caddy, fastapi, synapse-wars, postgres, redis, ai-worker).\n   Caddy автоматически получил бесплатный TLS-сертификат Let’s Encrypt!',
    why: 'Одной командой поднимаются оба твоих проекта на едином домене https://neuromorphia.ru.',
  },
  {
    id: 6,
    title: '6. Ежедневный авто-бэкап базы (pg_dump + cron)',
    cmd: '0 3 * * * docker exec postgres pg_dump -U app neuromorph | gzip > /backups/db_$(date +\\%F).sql.gz',
    output: '✔ Задание cron добавлено: каждую ночь в 03:00 база сжимается и копируется в резервное S3-хранилище!',
    why: 'Если случайно удалить таблицу или сломать диск — весь проект восстанавливается за 2 минуты.',
  },
];

const RF_CHECKS = [
  { id: 'rf_vps', label: 'VPS и PostgreSQL физически в РФ (Timeweb / Selectel / Beget)', note: 'Пинг 14 мс без VPN и соблюдение 152-ФЗ о хранении данных граждан РФ.' },
  { id: 'no_gfonts', label: 'Локальные шрифты и скрипты (0 запросов на Google Fonts / зарубежные CDN)', note: 'Страница открывается мгновенно, даже если зарубежные CDN замедлены.' },
  { id: 'no_cf', label: 'Прямой DNS на свой VPS (без прокси Cloudflare)', note: 'Убирает риск случайных блокировок общих IP-адресов ТСПУ.' },
  { id: 'max_email', label: 'Единый вход через Email-код + бота мессенджера MAX (auth_identities)', note: 'Стабильный вход для российской аудитории без зависимости от Telegram/Google OAuth.' },
  { id: 'llm_proxy', label: 'LLM_BASE_URL вынесен в .env (поддержка российского агрегатора / прокси)', note: 'Бэкенд ходит к нейросетям сам — пользователям не нужен VPN!' },
];

export function mountLinuxVps(container) {
  const completedSteps = new Set();
  const checkedRf = new Set(['rf_vps', 'max_email']);

  container.innerHTML = `
    <p class="app-lead">
      Репетиция настоящего запуска <code>neuromorphia.ru</code> на российском Ubuntu VPS: пройди <strong>6 шагов настройки сервера</strong> и доведи <strong>чек-лист готовности для РФ</strong> до 100%!
    </p>

    <div class="app-grid-2">
      <div class="panel">
        <h3 class="panel-title">
          <span>🐧 1. Тренажёр настройки Ubuntu VPS (6 шагов)</span>
          <span class="badge badge-warn" id="lv-step-badge">0 / 6 шагов</span>
        </h3>
        <div id="lv-steps-list" style="display:grid;gap:7px"></div>
        <pre class="code-box" id="lv-term" style="min-height:118px;font-size:11.5px">Нажимай кнопки шагов 1 → 6 сверху, чтобы выполнить команды на виртуальном сервере Ubuntu 24.04!</pre>
      </div>

      <div class="panel">
        <h3 class="panel-title">
          <span>🇷🇺 2. Чек-лист доступа из России без VPN</span>
          <span class="badge badge-warn" id="lv-rf-badge">40% готово</span>
        </h3>
        <div style="font-size:12.5px;color:var(--text-muted)">
          Отметь все 5 архитектурных требований, которые мы закладываем в <em>Neuromorphia</em> заранее:
        </div>
        <div id="lv-rf-list" style="display:grid;gap:8px"></div>
        <div class="callout" id="lv-rf-callout" style="font-size:12.5px">
          Отметь все 5 пунктов готовности для РФ и выполни все 6 шагов настройки VPS, чтобы завершить Миссию 13!
        </div>
      </div>
    </div>
  `;

  const stepsList = container.querySelector('#lv-steps-list');
  const stepBadge = container.querySelector('#lv-step-badge');
  const termEl = container.querySelector('#lv-term');
  const rfList = container.querySelector('#lv-rf-list');
  const rfBadge = container.querySelector('#lv-rf-badge');
  const rfCallout = container.querySelector('#lv-rf-callout');

  function renderSteps() {
    stepBadge.textContent = `${completedSteps.size} / ${VPS_STEPS.length} шагов`;
    stepBadge.className = `badge ${completedSteps.size === VPS_STEPS.length ? 'badge-ok' : 'badge-warn'}`;
    stepsList.innerHTML = '';

    for (const st of VPS_STEPS) {
      const done = completedSteps.has(st.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn ${done ? '' : 'btn-primary'}`;
      btn.style.cssText = 'justify-content:space-between;text-align:left;width:100%;padding:8px 11px';
      btn.innerHTML = `
        <span>${done ? '✅' : '▶'} ${st.title}</span>
        <span class="badge ${done ? 'badge-ok' : ''}">${done ? 'Выполнено' : 'Запустить'}</span>
      `;
      btn.addEventListener('click', () => {
        completedSteps.add(st.id);
        sound.success();
        osState.bumpPacket(5);
        termEl.textContent =
          `deploy@vps-moscow:~$ ${st.cmd}\n\n` +
          `${st.output}\n\n` +
          `💡 Зачем этот шаг: ${st.why}`;
        if (completedSteps.size === VPS_STEPS.length) {
          osState.setMissionFlag('vpsStepsDone');
        }
        renderSteps();
        updateSummary();
      });
      stepsList.appendChild(btn);
    }
  }

  function renderRf() {
    rfList.innerHTML = '';
    for (const item of RF_CHECKS) {
      const on = checkedRf.has(item.id);
      const row = document.createElement('label');
      row.style.cssText =
        'display:flex;gap:9px;align-items:flex-start;padding:8px 10px;border-radius:8px;background:var(--surface-input);border:1px solid var(--border-subtle);cursor:pointer;font-size:12.5px';
      row.innerHTML = `
        <input type="checkbox" ${on ? 'checked' : ''} />
        <div>
          <strong>${item.label}</strong>
          <div style="font-size:11.5px;color:var(--text-muted)">${item.note}</div>
        </div>
      `;
      row.querySelector('input').addEventListener('change', (e) => {
        if (e.target.checked) checkedRf.add(item.id);
        else checkedRf.delete(item.id);
        sound.bitFlip(e.target.checked);
        if (checkedRf.size === RF_CHECKS.length) {
          osState.setMissionFlag('rfChecklistDone');
        }
        updateSummary();
      });
      rfList.appendChild(row);
    }
  }

  function updateSummary() {
    const pct = Math.round((checkedRf.size / RF_CHECKS.length) * 100);
    rfBadge.textContent = `${pct}% готово`;
    rfBadge.className = `badge ${pct === 100 ? 'badge-ok' : 'badge-warn'}`;

    if (pct === 100 && completedSteps.size === VPS_STEPS.length) {
      rfCallout.className = 'callout callout-ok';
      rfCallout.innerHTML =
        '<strong>🏆 VPS полностью готов к бою!</strong> Сервер в РФ защищён SSH-ключом и UFW, крутит Docker + HTTPS Caddy, делает ночные бэкапы и открывается у каждого без VPN!';
    } else if (pct === 100) {
      rfCallout.className = 'callout callout-ok';
      rfCallout.innerHTML =
        `<strong>✅ Чек-лист РФ: 100%!</strong> Осталось завершить шаги настройки VPS слева (${completedSteps.size} / ${VPS_STEPS.length}).`;
    } else {
      rfCallout.className = 'callout';
      rfCallout.innerHTML =
        `Прогресс: шаги VPS <strong>${completedSteps.size}/${VPS_STEPS.length}</strong>, готовность РФ <strong>${pct}%</strong>. Отметь все пункты и проверь каждую команду!`;
    }
  }

  renderSteps();
  renderRf();
  updateSummary();
}
