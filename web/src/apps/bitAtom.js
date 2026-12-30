// Приложение 1: Атом-Лаборатория (BitAtom.exe)
// Показывает «на атомном уровне»:
// 1) 8-битный байт и транзисторы 0V/3.3V -> Десятичное -> Hex -> Символ
// 2) Кодирование текста UTF-8 (почему 'A' = 1 байт, 'Я' = 2 байта, эмодзи = 4 байта)
// 3) RAM (оперативная память) vs SSD (диск) с кнопкой «Выключить питание»
// 4) Пошаговое выполнение Python-кода в процессоре (Код -> Байткод -> Регистры CPU -> RAM)

import { sound } from '../core/sound.js';
import { osState } from '../core/state.js';

const CPU_STEPS = [
  {
    line: 0,
    code: 'x = 100',
    bytecode: 'LOAD_CONST 100 → STORE_NAME x',
    r1: '01100100 (100)',
    r2: '00000000 (0)',
    alu: 'IDLE',
    ram: '0x7F00: x = 100',
    explain: 'Python переводит число 100 в байт 0x64 (01100100) и кладёт его в ячейку RAM 0x7F00.',
  },
  {
    line: 1,
    code: 'dmg = 25',
    bytecode: 'LOAD_CONST 25 → STORE_NAME dmg',
    r1: '01100100 (100)',
    r2: '00011001 (25)',
    alu: 'IDLE',
    ram: '0x7F00: x=100 | 0x7F04: dmg=25',
    explain: 'Число 25 (00011001) сохраняется в соседнюю ячейку оперативной памяти 0x7F04.',
  },
  {
    line: 2,
    code: 'xp = x + dmg',
    bytecode: 'LOAD_NAME x → LOAD_NAME dmg → BINARY_ADD',
    r1: '01100100 (100)',
    r2: '00011001 (25)',
    alu: 'ADD → 01111101 (125)',
    ram: '0x7F00: x=100 | 0x7F04: dmg=25 | 0x7F08: xp=125',
    explain: 'Процессор (ALU) электрически складывает биты из регистров R1 и R2 за 1 наносекунду → получается 125 (01111101)!',
  },
  {
    line: 3,
    code: 'return {"xp": xp}',
    bytecode: 'BUILD_MAP → RETURN_VALUE (→ FastAPI JSON)',
    r1: '01111101 (125)',
    r2: 'JSON-сериализатор',
    alu: 'ENCODE UTF-8',
    ram: 'Сетевой буфер: 7B 22 78 70 22 3A 31 32 35 7D',
    explain: 'FastAPI превращает словарь {"xp": 125} в 10 байт UTF-8 и отдаёт uvicorn для отправки по сети.',
  },
];

export function mountBitAtom(container) {
  let bits = [0, 1, 0, 0, 0, 0, 0, 1]; // 'A' = 65
  let ramAlive = true;
  let ramValue = '{"Alex": 125}';
  let cpuIdx = 0;

  container.innerHTML = `
    <p class="app-lead">
      Всё в компьютере — от кнопки в браузере до нейросети — в самом низу состоит из <strong>битов</strong> (есть ток <code>3.3V = 1</code> или нет тока <code>0V = 0</code>). Потыкай каждый слой руками!
    </p>

    <div class="tabs-bar" role="tablist" aria-label="Разделы Атом-Лаборатории">
      <button type="button" class="tab-btn is-active" role="tab" aria-selected="true" data-tab="bits">1. Транзисторы и Байт</button>
      <button type="button" class="tab-btn" role="tab" aria-selected="false" data-tab="utf8">2. Текст → UTF-8 байты</button>
      <button type="button" class="tab-btn" role="tab" aria-selected="false" data-tab="ram">3. RAM vs SSD (Питание)</button>
      <button type="button" class="tab-btn" role="tab" aria-selected="false" data-tab="cpu">4. Как код бежит в CPU</button>
    </div>

    <div data-pane="bits">
      <div class="panel">
        <h3 class="panel-title">
          <span>8 транзисторов = 1 байт (кликай по битам!)</span>
          <span class="badge badge-accent" id="ba-summary">DEC 65 · HEX 0x41 · 'A'</span>
        </h3>
        <div class="bits-grid" id="ba-bits-grid"></div>
        <div class="app-grid-3">
          <div class="panel">
            <div class="panel-title">Десятичное число</div>
            <div style="font-size:24px;font-weight:700;font-family:var(--font-mono);color:var(--accent)" id="ba-dec">65</div>
            <div style="font-size:12px;color:var(--text-muted)">Сумма весов всех включённых битов</div>
          </div>
          <div class="panel">
            <div class="panel-title">Шестнадцатеричное (Hex)</div>
            <div style="font-size:24px;font-weight:700;font-family:var(--font-mono);color:var(--amber)" id="ba-hex">0x41</div>
            <div style="font-size:12px;color:var(--text-muted)">Компактная запись: 4 бита = 1 цифра</div>
          </div>
          <div class="panel">
            <div class="panel-title">Символ ASCII</div>
            <div style="font-size:24px;font-weight:700;font-family:var(--font-mono);color:var(--sky)" id="ba-char">'A'</div>
            <div style="font-size:12px;color:var(--text-muted)" id="ba-char-note">Печатный символ</div>
          </div>
        </div>
        <div class="field-row">
          <button type="button" class="btn btn-sm" data-preset="65">Буква 'A' (65)</button>
          <button type="button" class="btn btn-sm" data-preset="42">ID игрока 42</button>
          <button type="button" class="btn btn-sm" data-preset="255">Максимум байта (255)</button>
          <button type="button" class="btn btn-sm" data-preset="0">Сбросить в 0</button>
        </div>
      </div>
    </div>

    <div data-pane="utf8" hidden>
      <div class="panel">
        <h3 class="panel-title">
          <span>Кодировщик UTF-8: почему кириллица «тяжелее» латиницы</span>
          <span class="badge badge-warn" id="ba-utf8-count">0 байт</span>
        </h3>
        <div class="field-row">
          <div class="field">
            <label for="ba-utf8-input">Введи любой текст, русский, JSON или эмодзи:</label>
            <input id="ba-utf8-input" class="input input-mono" value='{"Alex":"Я🔥"}' maxlength="40" />
          </div>
        </div>
        <div id="ba-utf8-breakdown" style="display:flex;flex-wrap:wrap;gap:8px"></div>
        <pre class="code-box" id="ba-utf8-wire"></pre>
        <div class="callout">
          <strong>Инсайт:</strong> английские буквы и скобки JSON занимают <strong>1 байт</strong>, русские буквы — <strong>2 байта</strong>, а эмодзи — сразу <strong>4 байта</strong>. Когда <code>FastAPI</code> шлёт JSON по проводу, он превращает твой текст ровно в эти байты!
        </div>
      </div>
    </div>

    <div data-pane="ram" hidden>
      <div class="app-grid-2">
        <div class="panel">
          <h3 class="panel-title">
            <span>⚡ RAM (Оперативная память)</span>
            <span class="badge badge-ok" id="ba-ram-badge">⚡ Питание ВКЛ</span>
          </h3>
          <p style="margin:0;font-size:12.5px;color:var(--text-muted)">
            Здесь живёт словарь <code>players_xp</code> из нашего Шага 1. Молниеносно быстро (~10 нс), но держит биты только пока есть ток!
          </p>
          <pre class="code-box" id="ba-ram-box"></pre>
          <div class="field-row">
            <button type="button" class="btn btn-sm btn-primary" id="ba-ram-add">+ Начислить +25 XP в RAM</button>
            <button type="button" class="btn btn-sm btn-danger" id="ba-power-btn">⚡ Выключить питание</button>
          </div>
        </div>

        <div class="panel">
          <h3 class="panel-title">
            <span>💾 SSD / Диск (База PostgreSQL)</span>
            <span class="badge badge-accent">Энергонезависимо</span>
          </h3>
          <p style="margin:0;font-size:12.5px;color:var(--text-muted)">
            Ячейки флэш-памяти удерживают электроны даже без электричества. Чуть медленнее RAM, зато данные переживут любую перезагрузку.
          </p>
          <pre class="code-box" id="ba-ssd-box">Сектор #0042 (PostgreSQL table: users)
──────────────────────────────────────
id=42 | name="Alex" | xp=100 (сохранено на SSD)
[Байт-блок: 50 47 53 51 4C 00 2A 64 ...]</pre>
          <div class="callout callout-ok" id="ba-ram-note">
            Попробуй нажать <strong>«⚡ Выключить питание»</strong> слева и посмотри, что случится с RAM и с SSD!
          </div>
        </div>
      </div>
    </div>

    <div data-pane="cpu" hidden>
      <div class="panel">
        <h3 class="panel-title">
          <span>Конвейер процессора: как Python-скрипт оживает в кремнии</span>
          <span class="badge badge-accent" id="ba-cpu-step-badge">Шаг 1 / 4</span>
        </h3>
        <div class="app-grid-2">
          <div>
            <div style="font-size:12px;color:var(--text-muted);margin-bottom:6px">Исходный код Python:</div>
            <pre class="code-box" id="ba-cpu-code"></pre>
          </div>
          <div style="display:grid;gap:8px">
            <div class="code-box" id="ba-cpu-regs"></div>
            <div class="callout" id="ba-cpu-explain"></div>
          </div>
        </div>
        <div class="field-row">
          <button type="button" class="btn btn-primary" id="ba-cpu-next">▶ Следующий такт CPU</button>
          <button type="button" class="btn" id="ba-cpu-reset">↺ С начала</button>
        </div>
      </div>
    </div>
  `;

  // Переключение вкладок
  const tabs = container.querySelectorAll('.tab-btn');
  const panes = container.querySelectorAll('[data-pane]');
  tabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      tabs.forEach((t) => {
        const active = t === btn;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', String(active));
      });
      panes.forEach((p) => {
        p.hidden = p.dataset.pane !== btn.dataset.tab;
      });
    });
  });

  // 1. Рендер битов
  const bitsGrid = container.querySelector('#ba-bits-grid');
  const decEl = container.querySelector('#ba-dec');
  const hexEl = container.querySelector('#ba-hex');
  const charEl = container.querySelector('#ba-char');
  const charNote = container.querySelector('#ba-char-note');
  const sumEl = container.querySelector('#ba-summary');

  function renderBits() {
    bitsGrid.innerHTML = '';
    const weights = [128, 64, 32, 16, 8, 4, 2, 1];
    let val = 0;
    bits.forEach((b, idx) => {
      if (b) val += weights[idx];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `bit-switch ${b ? 'is-one' : ''}`;
      btn.setAttribute('aria-pressed', String(Boolean(b)));
      btn.innerHTML = `
        <span class="bit-weight">×${weights[idx]}</span>
        <span class="bit-val">${b}</span>
        <span class="bit-volt">${b ? '3.3V' : '0.0V'}</span>
      `;
      btn.addEventListener('click', () => {
        bits[idx] = bits[idx] ? 0 : 1;
        sound.bitFlip(Boolean(bits[idx]));
        osState.setMissionFlag('bitFlipped');
        renderBits();
      });
      bitsGrid.appendChild(btn);
    });

    const hex = '0x' + val.toString(16).toUpperCase().padStart(2, '0');
    const printable = val >= 32 && val <= 126;
    const ch = printable ? `'${String.fromCharCode(val)}'` : 'служебный';

    decEl.textContent = String(val);
    hexEl.textContent = hex;
    charEl.textContent = ch;
    charNote.textContent = printable
      ? `Код ASCII #${val} — виден на экране`
      : val === 10
        ? 'Перевод строки (\\n)'
        : val === 0
          ? 'Нулевой байт (пусто)'
          : 'Непечатный управляющий код';
    sumEl.textContent = `DEC ${val} · HEX ${hex} · ${ch}`;
  }

  container.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const n = Number(btn.dataset.preset);
      bits = n.toString(2).padStart(8, '0').split('').map(Number);
      sound.bitFlip(n > 0);
      osState.setMissionFlag('bitFlipped');
      renderBits();
    });
  });

  // 2. UTF-8 кодировщик
  const utf8Input = container.querySelector('#ba-utf8-input');
  const utf8Break = container.querySelector('#ba-utf8-breakdown');
  const utf8Wire = container.querySelector('#ba-utf8-wire');
  const utf8Count = container.querySelector('#ba-utf8-count');
  const encoder = new TextEncoder();

  function renderUtf8() {
    const text = utf8Input.value || '';
    const allBytes = encoder.encode(text);
    utf8Count.textContent = `${allBytes.length} байт (${allBytes.length * 8} бит)`;
    utf8Break.innerHTML = '';

    for (const ch of Array.from(text)) {
      const b = encoder.encode(ch);
      const hexList = Array.from(b)
        .map((x) => x.toString(16).toUpperCase().padStart(2, '0'))
        .join(' ');
      const card = document.createElement('div');
      card.style.cssText =
        'padding:6px 9px;border-radius:8px;background:var(--surface-input);border:1px solid var(--border-subtle);font-family:var(--font-mono);font-size:12px;';
      const badgeCls = b.length === 1 ? 'badge-accent' : b.length === 2 ? 'badge-warn' : 'badge-err';
      card.innerHTML = `<div style="font-size:15px;font-weight:700">${ch === ' ' ? '␣' : ch}</div>
        <div style="color:var(--text-muted);font-size:11px">${hexList}</div>
        <span class="badge ${badgeCls}" style="margin-top:4px">${b.length} Б</span>`;
      utf8Break.appendChild(card);
    }

    const binPreview = Array.from(allBytes.slice(0, 12))
      .map((x) => x.toString(2).padStart(8, '0'))
      .join(' ');
    utf8Wire.textContent =
      `Поток битов в проводе (первые ${Math.min(12, allBytes.length)} из ${allBytes.length} байт):\n` +
      (binPreview || '(пусто)') +
      (allBytes.length > 12 ? ' ...' : '');
  }
  utf8Input.addEventListener('input', renderUtf8);

  // 3. RAM vs SSD
  const ramBox = container.querySelector('#ba-ram-box');
  const ramBadge = container.querySelector('#ba-ram-badge');
  const powerBtn = container.querySelector('#ba-power-btn');
  const ramAddBtn = container.querySelector('#ba-ram-add');
  const ramNote = container.querySelector('#ba-ram-note');
  let ramXp = 125;

  function renderRam() {
    if (ramAlive) {
      ramBadge.className = 'badge badge-ok';
      ramBadge.textContent = '⚡ Питание ВКЛ';
      powerBtn.textContent = '⚡ Выключить питание';
      ramBox.textContent =
        `Адрес 0x7F00 (переменная Python players_xp):\n` +
        `players_xp = {"Alex": ${ramXp}}\n` +
        `Конденсаторы заряжены: [7B 22 41 6C 65 78 ... ${ramXp.toString(16).toUpperCase()}]`;
    } else {
      ramBadge.className = 'badge badge-err';
      ramBadge.textContent = '☠ Питание ВЫКЛ';
      powerBtn.textContent = '🔌 Включить питание снова';
      ramBox.textContent =
        `Адрес 0x7F00:\n` +
        `00 00 00 00 00 00 00 00 00 00 00 00\n` +
        `[ПУСТО! Все накопленные в RAM очки (${ramXp} XP) испарились!]`;
    }
  }

  ramAddBtn.addEventListener('click', () => {
    if (!ramAlive) {
      ramAlive = true;
      ramXp = 100;
    }
    ramXp += 25;
    sound.click();
    renderRam();
  });

  powerBtn.addEventListener('click', () => {
    ramAlive = !ramAlive;
    if (!ramAlive) {
      sound.error();
      osState.setMissionFlag('ramWiped');
      ramNote.className = 'callout callout-warn';
      ramNote.innerHTML =
        '<strong>Смотри!</strong> Как только ток пропал, RAM обнулилась в <code>00 00 00</code> — очки пропали. А сектор <strong>SSD (PostgreSQL)</strong> остался цел! Именно поэтому в Шаге 4 нужна база данных.';
    } else {
      ramXp = 100; // После перезапуска скрипт стартует заново с дефолта
      sound.success();
      ramNote.className = 'callout callout-ok';
      ramNote.innerHTML =
        'Сервер включился заново: Python создал свежий словарь <code>{"Alex": 100}</code>. Всё, что было заработано только в RAM, потеряно.';
    }
    renderRam();
  });

  // 4. Конвейер CPU
  const cpuCode = container.querySelector('#ba-cpu-code');
  const cpuRegs = container.querySelector('#ba-cpu-regs');
  const cpuExplain = container.querySelector('#ba-cpu-explain');
  const cpuBadge = container.querySelector('#ba-cpu-step-badge');

  function renderCpu() {
    const s = CPU_STEPS[cpuIdx];
    cpuBadge.textContent = `Шаг ${cpuIdx + 1} / ${CPU_STEPS.length}`;
    cpuCode.textContent = CPU_STEPS.map((st, idx) => `${idx === cpuIdx ? '▶ ' : '  '}${idx + 1}. ${st.code}`).join('\n');
    cpuRegs.textContent =
      `Байткод Python: ${s.bytecode}\n` +
      `Регистр CPU R1: ${s.r1}\n` +
      `Регистр CPU R2: ${s.r2}\n` +
      `АЛУ (считалка): ${s.alu}\n` +
      `Состояние RAM:  ${s.ram}`;
    cpuExplain.textContent = s.explain;
  }

  container.querySelector('#ba-cpu-next').addEventListener('click', () => {
    cpuIdx = (cpuIdx + 1) % CPU_STEPS.length;
    sound.click();
    renderCpu();
  });
  container.querySelector('#ba-cpu-reset').addEventListener('click', () => {
    cpuIdx = 0;
    sound.click();
    renderCpu();
  });

  renderBits();
  renderUtf8();
  renderRam();
  renderCpu();
}
