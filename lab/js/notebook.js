import { storage } from './storage.js';
import { labAudio } from './audio.js';

export class LabNotebook {
  constructor(onReplayExperiment) {
    this.onReplayExperiment = onReplayExperiment;
    this.activeTab = 'experiments';
  }

  async renderPanel(container) {
    const [experiments, notes, discoveries] = await Promise.all([
      storage.getExperiments(),
      storage.getNotes(),
      storage.getDiscoveries(),
    ]);

    let tabContent = '';
    if (this.activeTab === 'experiments') {
      tabContent = experiments.length
        ? experiments.map(exp => `
            <div class="card">
              <div class="row between">
                <span class="tag tag-accent">${exp.type || 'experiment'}</span>
                <span class="muted">${new Date(exp.timestamp).toLocaleDateString()}</span>
              </div>
              <strong style="font-size:13px;">${exp.title}</strong>
              <p class="muted">${exp.summary || ''}</p>
              <div class="row">
                <button class="btn btn-sm btn-primary" data-nb-replay="${exp.id}">Replay</button>
                <button class="btn btn-sm btn-danger" data-nb-del-exp="${exp.id}">Delete</button>
              </div>
            </div>
          `).join('')
        : `<p class="muted">No saved experiments yet. Mix chemicals at the Chemistry Table and click "Save to Notebook".</p>`;
    } else if (this.activeTab === 'notes') {
      tabContent = `
        <div class="card">
          <strong>New Observation Note</strong>
          <input id="nb-note-title" class="input" placeholder="Title (e.g. Copper Displacement)" />
          <textarea id="nb-note-body" class="textarea" placeholder="Record observations, mass readings, or hypotheses…"></textarea>
          <button id="nb-save-note" class="btn btn-sm btn-primary">Save Note</button>
        </div>
        ${notes.map(n => `
          <div class="card">
            <div class="row between">
              <strong>${n.title}</strong>
              <button class="icon-btn-sm" data-nb-del-note="${n.id}" title="Delete">×</button>
            </div>
            <p style="font-size:13px;white-space:pre-wrap;">${n.body}</p>
            <span class="muted">${new Date(n.timestamp).toLocaleString()}</span>
          </div>
        `).join('')}
      `;
    } else {
      const elCount = discoveries.filter(d => d.id.startsWith('el_')).length;
      const rxnCount = discoveries.filter(d => d.id.startsWith('rxn_')).length;
      tabContent = `
        <div class="grid-2">
          <div class="card">
            <span class="muted">Elements Explored</span>
            <strong style="font-size:20px;">${elCount} / 118</strong>
          </div>
          <div class="card">
            <span class="muted">Reactions Discovered</span>
            <strong style="font-size:20px;">${rxnCount} / 77</strong>
          </div>
        </div>
        <div class="card">
          <strong>Discovery Log</strong>
          ${discoveries.slice(0, 20).map(d => `<div class="muted">✓ ${d.label}</div>`).join('') || '<p class="muted">Explore elements and run reactions to unlock discoveries!</p>'}
        </div>
      `;
    }

    container.innerHTML = `
      <div class="row between">
        <div class="tabs">
          <button class="tab-btn ${this.activeTab === 'experiments' ? 'active' : ''}" data-nb-tab="experiments">Saved (${experiments.length})</button>
          <button class="tab-btn ${this.activeTab === 'notes' ? 'active' : ''}" data-nb-tab="notes">Notes (${notes.length})</button>
          <button class="tab-btn ${this.activeTab === 'discoveries' ? 'active' : ''}" data-nb-tab="discoveries">Discoveries</button>
        </div>
        <button id="nb-export" class="btn btn-sm">Export JSON</button>
      </div>
      ${tabContent}
    `;

    container.querySelectorAll('[data-nb-tab]').forEach(btn => {
      btn.onclick = () => {
        this.activeTab = btn.dataset.nbTab;
        labAudio.click();
        this.renderPanel(container);
      };
    });

    container.querySelectorAll('[data-nb-replay]').forEach(btn => {
      btn.onclick = () => {
        const exp = experiments.find(x => x.id === btn.dataset.nbReplay);
        if (exp) this.onReplayExperiment(exp);
      };
    });

    container.querySelectorAll('[data-nb-del-exp]').forEach(btn => {
      btn.onclick = async () => {
        await storage.deleteExperiment(btn.dataset.nbDelExp);
        this.renderPanel(container);
      };
    });

    const saveNoteBtn = container.querySelector('#nb-save-note');
    if (saveNoteBtn) {
      saveNoteBtn.onclick = async () => {
        const title = container.querySelector('#nb-note-title').value.trim();
        const body = container.querySelector('#nb-note-body').value.trim();
        if (!body && !title) return;
        await storage.saveNote({ title: title || 'Lab Observation', body });
        labAudio.click();
        this.renderPanel(container);
      };
    }

    container.querySelectorAll('[data-nb-del-note]').forEach(btn => {
      btn.onclick = async () => {
        await storage.deleteNote(btn.dataset.nbDelNote);
        this.renderPanel(container);
      };
    });

    container.querySelector('#nb-export').onclick = () => {
      const payload = JSON.stringify({ experiments, notes, discoveries }, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `antigravity-lab-notebook-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    };
  }
}
