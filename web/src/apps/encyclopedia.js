// Приложение: Словарь и Энциклопедия инженера (Encyclopedia.exe)
// Полная поисковая база всех терминов курса с фильтрацией по 13 слоям,
// жизненными аналогиями, объяснением «что сломается без этого» и переходом прямо в лабораторию!

import { sound } from '../core/sound.js';
import { GLOSSARY, GLOSSARY_CATEGORIES } from '../data/glossary.js';

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function mountEncyclopedia(container, ctxApi) {
  let selectedCat = 'all';
  let searchText = '';

  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:14px">
      <div class="callout callout-ok">
        <strong>📖 Энциклопедия ByteOS:</strong> здесь собраны <strong>${GLOSSARY.length} ключевых терминов</strong> — от одного электрического бита до ИИ-агентов MCP, Docker и масштабирования. Каждый термин объяснён без воды: <em>что это → аналогия → что сломается без него → где живёт в Neuromorphia</em>.
      </div>

      <div class="panel">
        <div class="field-row">
          <div class="field" style="flex:2;min-width:220px">
            <label for="enc-search">Поиск по термину или смыслу (например: CORS, JWT, MCP, Docker, pgvector):</label>
            <input id="enc-search" class="input" placeholder="Введи слово..." autocomplete="off" />
          </div>
          <div class="field" style="max-width:260px">
            <label for="enc-cat">Слой архитектуры:</label>
            <select id="enc-cat" class="select">
              <option value="all">Все 13 слоёв (${GLOSSARY.length})</option>
              ${GLOSSARY_CATEGORIES.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div style="font-size:12.5px;color:var(--text-muted)">
          Показано терминов: <strong id="enc-count">${GLOSSARY.length}</strong>
        </div>
      </div>

      <div class="terms-grid" id="enc-grid"></div>
    </div>
  `;

  const searchInp = container.querySelector('#enc-search');
  const catSel = container.querySelector('#enc-cat');
  const countEl = container.querySelector('#enc-count');
  const grid = container.querySelector('#enc-grid');

  function render() {
    const q = searchText.trim().toLowerCase();
    const list = GLOSSARY.filter((item) => {
      if (selectedCat !== 'all' && item.category !== selectedCat) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        item.plain.toLowerCase().includes(q) ||
        item.analogy.toLowerCase().includes(q) ||
        item.inProject.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });

    countEl.textContent = String(list.length);
    grid.innerHTML = '';

    if (list.length === 0) {
      grid.innerHTML = '<div class="callout callout-warn">Ничего не найдено — попробуй более короткий корень слова (например, <code>сокет</code> или <code>хэш</code>).</div>';
      return;
    }

    for (const t of list) {
      const card = document.createElement('article');
      card.className = 'term-card';
      card.innerHTML = `
        <header class="term-card-head">
          <strong class="term-name">${esc(t.term)}</strong>
          <span class="badge badge-accent">${esc(t.category)}</span>
        </header>
        <p class="term-plain">${esc(t.plain)}</p>
        <div class="term-meta">
          <div><strong>💡 Аналогия:</strong> ${esc(t.analogy)}</div>
          <div><strong>⚠️ Без этого:</strong> ${esc(t.withoutIt)}</div>
          <div><strong>🧬 В Neuromorphia:</strong> ${esc(t.inProject)}</div>
        </div>
        <div style="margin-top:auto;padding-top:6px">
          <button type="button" class="btn btn-sm btn-primary" data-go-lab="${esc(t.appId)}">🧪 Открыть лабораторию →</button>
        </div>
      `;
      const goBtn = card.querySelector('[data-go-lab]');
      if (goBtn) {
        goBtn.addEventListener('click', () => {
          sound.click();
          if (ctxApi && ctxApi.openAppById) ctxApi.openAppById(t.appId);
        });
      }
      grid.appendChild(card);
    }
  }

  searchInp.addEventListener('input', () => {
    searchText = searchInp.value;
    render();
  });

  catSel.addEventListener('change', () => {
    selectedCat = catSel.value;
    sound.click();
    render();
  });

  render();
}
