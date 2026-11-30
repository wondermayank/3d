import katex from 'katex';
import gsap from 'gsap';
import { labAudio } from './audio.js';

export class ScienceBook {
  constructor(chapters, onTryExperiment) {
    this.chapters = chapters;
    this.onTryExperiment = onTryExperiment;
    this.currentIdx = 0;
    this.quizAnswers = {}; // chapterId -> selectedChoiceIdx
  }

  renderDiagramSVG(type) {
    const bg = 'var(--surface)';
    const bd = 'var(--border)';
    const acc = '#573AFC';
    const txt = 'var(--text)';
    const mut = 'var(--text-muted)';

    const diagrams = {
      atom: `<circle cx="120" cy="60" r="14" fill="${acc}"/><ellipse cx="120" cy="60" rx="54" ry="22" fill="none" stroke="${mut}" stroke-width="1.5"/><ellipse cx="120" cy="60" rx="22" ry="50" fill="none" stroke="${mut}" stroke-width="1.5"/><circle cx="174" cy="60" r="5" fill="${acc}"/><circle cx="120" cy="10" r="5" fill="#10B981"/><text x="12" y="110" font-size="10" fill="${mut}">Nucleus + Quantized Shells</text>`,
      circuit: `<rect x="45" y="25" width="150" height="70" fill="none" stroke="${txt}" stroke-width="2"/><rect x="35" y="48" width="20" height="24" fill="${acc}"/><text x="38" y="64" font-size="10" fill="#FFF">9V</text><rect x="105" y="18" width="34" height="14" fill="#D97706"/><text x="114" y="28" font-size="9" fill="#FFF">R</text><circle cx="195" cy="60" r="12" fill="#FACC15" stroke="${txt}" stroke-width="1.5"/>`,
      optics: `<polygon points="105,22 145,95 65,95" fill="#DBEAFE" stroke="${acc}" stroke-width="2"/><line x1="20" y1="58" x2="88" y2="58" stroke="#111827" stroke-width="2.5"/><line x1="126" y1="58" x2="215" y2="42" stroke="#EF4444" stroke-width="2"/><line x1="126" y1="58" x2="215" y2="62" stroke="#10B981" stroke-width="2"/><line x1="126" y1="58" x2="215" y2="82" stroke="#573AFC" stroke-width="2"/>`,
      wave: `<line x1="15" y1="60" x2="225" y2="60" stroke="${bd}" stroke-width="1.5"/><path d="M15 60 Q 40 15 65 60 T 115 60 T 165 60 T 215 60" fill="none" stroke="${acc}" stroke-width="2.5"/><line x1="65" y1="22" x2="165" y2="22" stroke="#10B981" stroke-width="1.5"/><text x="105" y="16" font-size="10" fill="#10B981">λ</text>`,
      space: `<circle cx="120" cy="60" r="18" fill="#FACC15"/><ellipse cx="120" cy="60" rx="80" ry="30" fill="none" stroke="${mut}" stroke-width="1.5"/><circle cx="198" cy="60" r="7" fill="#3B82F6"/><circle cx="62" cy="40" r="5" fill="#EF4444"/>`,
      cell: `<rect x="45" y="18" width="150" height="84" rx="18" fill="#DCFCE7" stroke="#15803D" stroke-width="2.5"/><circle cx="105" cy="58" r="20" fill="${acc}"/><ellipse cx="155" cy="44" rx="14" ry="8" fill="#D97706"/><ellipse cx="152" cy="76" rx="16" ry="9" fill="#10B981"/>`,
    };

    const inner = diagrams[type] || `
      <rect x="40" y="25" width="44" height="65" rx="6" fill="#DBEAFE" stroke="${acc}" stroke-width="2"/>
      <text x="53" y="62" font-size="12" font-weight="700" fill="${acc}">A</text>
      <text x="98" y="62" font-size="18" font-weight="700" fill="${txt}">+</text>
      <rect x="120" y="25" width="44" height="65" rx="6" fill="#EFEBFD" stroke="${acc}" stroke-width="2"/>
      <text x="134" y="62" font-size="12" font-weight="700" fill="${acc}">B</text>
      <text x="176" y="62" font-size="16" font-weight="700" fill="${txt}">→ C</text>
    `;

    return `<svg viewBox="0 0 240 120" width="100%" height="120" style="background:${bg};border:1px solid ${bd};border-radius:12px;">${inner}</svg>`;
  }

  renderKatex(tex) {
    try {
      return katex.renderToString(tex, { throwOnError: false, displayMode: false });
    } catch {
      return tex;
    }
  }

  renderModal(container) {
    const ch = this.chapters[this.currentIdx] || this.chapters[0];

    const tocHtml = this.chapters.map((c, idx) => `
      <button class="book-toc-item ${idx === this.currentIdx ? 'active' : ''}" data-book-idx="${idx}">
        ${c.number}. ${c.title}
      </button>
    `).join('');

    const formulasHtml = ch.formulas.map(f => `
      <div style="padding:8px 10px;background:var(--surface);border:1px solid var(--border);border-radius:10px;overflow-x:auto;">
        ${this.renderKatex(f)}
      </div>
    `).join('');

    const quizHtml = ch.quiz.map((q, qi) => {
      const picked = this.quizAnswers[`${ch.id}_${qi}`];
      return `
        <div class="card">
          <strong style="font-size:13px;">Practice Question: ${q.q}</strong>
          <div class="grid-2">
            ${q.choices.map((choice, ci) => {
              let cls = 'btn btn-sm';
              if (picked !== undefined) {
                if (ci === q.answer) cls = 'btn btn-sm btn-primary';
                else if (ci === picked) cls = 'btn btn-sm btn-danger';
              }
              return `<button class="${cls}" data-quiz-pick="${qi}:${ci}">${choice}</button>`;
            }).join('')}
          </div>
          ${picked !== undefined ? `<p class="muted"><strong>${picked === q.answer ? 'Correct!' : 'Not quite:'}</strong> ${q.explain}</p>` : ''}
        </div>
      `;
    }).join('');

    container.innerHTML = `
      <div class="book-spread">
        <div class="book-toc">${tocHtml}</div>
        <div class="book-page" id="book-page-content">
          <div class="row between">
            <div>
              <span class="tag tag-accent">Chapter ${ch.number} · ${ch.category}</span>
              <h3 style="font-size:20px;margin-top:6px;">${ch.title}</h3>
            </div>
            <button id="book-try-exp" class="btn btn-sm btn-primary">Try this experiment →</button>
          </div>

          <p style="font-size:13px;font-weight:500;">${ch.summary}</p>
          ${this.renderDiagramSVG(ch.diagramType)}

          <div class="card">
            <strong>Core Explanation</strong>
            ${ch.sections.map(s => `<p style="font-size:13px;line-height:1.55;">${s}</p>`).join('')}
          </div>

          <div class="card">
            <strong>Key Formulas</strong>
            <div class="grid-2">${formulasHtml}</div>
          </div>

          <div class="card">
            <strong>Real-World &amp; Lab Examples</strong>
            ${ch.examples.map(ex => `<p class="muted">• ${ex}</p>`).join('')}
          </div>

          ${quizHtml}

          <div class="row between">
            <button id="book-prev" class="btn btn-sm" ${this.currentIdx === 0 ? 'disabled' : ''}>← Previous Chapter</button>
            <span class="muted">Page ${this.currentIdx + 1} of ${this.chapters.length}</span>
            <button id="book-next" class="btn btn-sm" ${this.currentIdx === this.chapters.length - 1 ? 'disabled' : ''}>Next Chapter →</button>
          </div>
        </div>
      </div>
    `;

    const flipTo = (newIdx) => {
      this.currentIdx = Math.max(0, Math.min(this.chapters.length - 1, newIdx));
      labAudio.click();
      this.renderModal(container);
      const pageEl = container.querySelector('#book-page-content');
      if (pageEl) {
        gsap.fromTo(pageEl, { scaleX: 0.88, opacity: 0.4 }, { scaleX: 1, opacity: 1, duration: 0.28, ease: 'power2.out' });
      }
    };

    container.querySelectorAll('[data-book-idx]').forEach(btn => {
      btn.onclick = () => flipTo(Number(btn.dataset.bookIdx));
    });
    container.querySelector('#book-prev').onclick = () => flipTo(this.currentIdx - 1);
    container.querySelector('#book-next').onclick = () => flipTo(this.currentIdx + 1);

    container.querySelectorAll('[data-quiz-pick]').forEach(btn => {
      btn.onclick = () => {
        const [qi, ci] = btn.dataset.quizPick.split(':').map(Number);
        this.quizAnswers[`${ch.id}_${qi}`] = ci;
        labAudio.click();
        this.renderModal(container);
      };
    });

    container.querySelector('#book-try-exp').onclick = () => {
      this.onTryExperiment(ch.zoneId, ch.experimentPreset);
    };
  }
}
