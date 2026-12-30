// Движок 4-этапного структурированного обучения внутри каждой лаборатории ByteOS v2.0:
// 1. Хронология и «Зачем это вообще придумали» (что было до -> какая боль -> решение)
// 2. Словарь терминов этой темы (простыми словами + аналогия + что сломается + где в Neuromorphia)
// 3. Место в общей цепочке (Вход -> Что происходит здесь -> Выход + связи с соседними модулями)
// 4. Практика (Действие) с пошаговой инструкцией «Что делать -> Что увидишь -> Почему так»

import { sound } from './sound.js';
import { GLOSSARY, GLOSSARY_BY_ID } from '../data/glossary.js';

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/**
 * Оборачивает любую лабораторию в единый понятный 4-ступенчатый формат:
 *  - Режим «📖 1–3. Разбор темы» (Хронология -> Термины -> Место в цепочке)
 *  - Режим «🧪 4. Практика (Действие)» (пошаговый план + живой тренажёр)
 */
export function mountGuidedLab(container, guide, mountPracticeFn, ctxApi) {
  const terms = (guide.termIds || [])
    .map((id) => GLOSSARY_BY_ID[id])
    .filter(Boolean);

  container.innerHTML = `
    <div class="lab-shell">
      <div class="lab-mode-header">
        <div class="lab-mode-tabs" role="tablist" aria-label="Режим изучения лаборатории">
          <button type="button" class="lab-mode-btn is-active" role="tab" aria-selected="true" data-lmode="learn">
            📖 1–3. Теория: Хронология · Термины (${terms.length}) · Цепочка
          </button>
          <button type="button" class="lab-mode-btn" role="tab" aria-selected="false" data-lmode="practice">
            🧪 4. Действие: Интерактивная практика
          </button>
        </div>
        <button type="button" class="btn btn-sm" data-open-glossary>📚 Словарь (${GLOSSARY.length})</button>
      </div>

      <!-- РЕЖИМ 1–3: ПОЛНЫЙ РАЗБОР -->
      <div class="lab-learn-view" data-lview="learn">
        <section class="guide-stage">
          <div class="guide-stage-kicker">Этап 1 из 4 · Хронология и смысл</div>
          <h2 class="guide-stage-title">${esc(guide.chronologyTitle)}</h2>
          <p class="guide-intro">${guide.intro}</p>
          <ol class="timeline-list">
            ${(guide.chronology || [])
              .map(
                (item, idx) => `
              <li class="timeline-item">
                <div class="timeline-badge">${esc(item.era || `Шаг ${idx + 1}`)}</div>
                <div class="timeline-content">
                  <strong>${esc(item.title)}</strong>
                  <p>${item.text}</p>
                </div>
              </li>`
              )
              .join('')}
          </ol>
        </section>

        <section class="guide-stage">
          <div class="guide-stage-kicker">Этап 2 из 4 · Разбор каждого термина без заумных слов</div>
          <h2 class="guide-stage-title">Что означает каждый термин в этой теме (${terms.length})</h2>
          <div class="terms-grid">
            ${terms
              .map(
                (t) => `
              <article class="term-card">
                <header class="term-card-head">
                  <strong class="term-name">${esc(t.term)}</strong>
                  <span class="badge badge-accent">${esc(t.shortTag)}</span>
                </header>
                <p class="term-plain">${esc(t.plain)}</p>
                <div class="term-meta">
                  <div><strong>💡 Аналогия:</strong> ${esc(t.analogy)}</div>
                  <div><strong>⚠️ Без этого:</strong> ${esc(t.withoutIt)}</div>
                  <div><strong>🧬 В Neuromorphia:</strong> ${esc(t.inProject)}</div>
                </div>
              </article>`
              )
              .join('')}
          </div>
        </section>

        <section class="guide-stage">
          <div class="guide-stage-kicker">Этап 3 из 4 · Значение в общей цепочке</div>
          <h2 class="guide-stage-title">Откуда приходят данные и куда они идут дальше</h2>
          <div class="chain-flow">
            ${(guide.chain || [])
              .map(
                (step, idx) => `
              <div class="chain-node ${step.current ? 'is-current' : ''}">
                <div class="chain-step-num">${idx + 1}. ${esc(step.role)}</div>
                <div class="chain-node-name">${esc(step.name)}</div>
                <div class="chain-node-desc">${step.desc}</div>
                ${
                  step.appId && !step.current
                    ? `<button type="button" class="btn btn-sm" style="margin-top:6px" data-jump-app="${esc(step.appId)}">Открыть →</button>`
                    : ''
                }
              </div>
              ${idx < guide.chain.length - 1 ? '<div class="chain-arrow" aria-hidden="true">→</div>' : ''}
            `
              )
              .join('')}
          </div>
          ${guide.chainSummary ? `<div class="callout" style="margin-top:10px">${guide.chainSummary}</div>` : ''}
        </section>

        <div class="guide-cta-bar">
          <div>
            <strong>Готов закрепить руками?</strong>
            <div style="font-size:12.5px;color:var(--text-muted)">
              Переходи к Этапу 4 — внутри тебя ждёт пошаговый план, что нажать и на что смотреть.
            </div>
          </div>
          <button type="button" class="btn btn-primary" data-go-practice>🧪 Перейти к действию (Этап 4) →</button>
        </div>
      </div>

      <!-- РЕЖИМ 4: ПРАКТИКА (ДЕЙСТВИЕ) -->
      <div class="lab-practice-view" data-lview="practice" hidden>
        <details class="practice-brief" open>
          <summary>🎯 Этап 4 · План действий: что нажать, что увидишь и почему так работает</summary>
          <ol class="practice-steps-list">
            ${(guide.practiceSteps || [])
              .map(
                (st) => `
              <li>
                <strong>${st.action}</strong> — ${st.why}
              </li>`
              )
              .join('')}
          </ol>
        </details>
        <div class="practice-mount" data-practice-mount></div>
      </div>
    </div>
  `;

  const modeBtns = container.querySelectorAll('[data-lmode]');
  const learnView = container.querySelector('[data-lview="learn"]');
  const practiceView = container.querySelector('[data-lview="practice"]');
  const practiceMount = container.querySelector('[data-practice-mount]');

  let practiceMounted = false;
  let practiceCleanup = null;

  function setMode(mode) {
    sound.click();
    modeBtns.forEach((b) => {
      const active = b.dataset.lmode === mode;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', String(active));
    });
    learnView.hidden = mode !== 'learn';
    practiceView.hidden = mode !== 'practice';

    if (mode === 'practice' && !practiceMounted) {
      practiceMounted = true;
      const res = mountPracticeFn(practiceMount, ctxApi);
      if (typeof res === 'function') practiceCleanup = res;
    }
    // Прокручиваем окно вверх для комфортного чтения
    const winBody = container.closest('.win-body');
    if (winBody) winBody.scrollTop = 0;
  }

  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => setMode(btn.dataset.lmode));
  });

  container.querySelector('[data-go-practice]').addEventListener('click', () => setMode('practice'));

  container.querySelector('[data-open-glossary]').addEventListener('click', () => {
    sound.click();
    if (ctxApi && ctxApi.openAppById) ctxApi.openAppById('encyclopedia');
  });

  container.querySelectorAll('[data-jump-app]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      if (ctxApi && ctxApi.openAppById) ctxApi.openAppById(btn.dataset.jumpApp);
    });
  });

  return () => {
    if (practiceCleanup) {
      try {
        practiceCleanup();
      } catch {}
    }
  };
}
