import { labAudio } from './audio.js';

export class ComponentAlmari {
  constructor(equipment, elements, sceneMgr, onAddToChemistry) {
    this.elements = elements;
    this.sceneMgr = sceneMgr;
    this.onAddToChemistry = onAddToChemistry;

    // Combine equipment.json items + all 118 elements into the Elements category
    const elementItems = elements.map(el => ({
      id: `el_${el.symbol}`,
      name: `${el.name} (${el.symbol})`,
      category: 'Elements',
      description: `Element #${el.number} · ${el.category}. Config: ${el.config}.`,
      properties: `Atomic mass ${el.mass} u · State: ${el.state}`,
      uses: el.uses,
      safety: el.safety,
      shape: 'cube',
      color: el.color,
      mass: 0.35,
      magnetic: ['Fe', 'Co', 'Ni', 'Gd'].includes(el.symbol),
      chemId: el.symbol,
    }));

    this.items = [...equipment, ...elementItems];
    this.categories = [
      'All', 'Elements', 'Chemicals', 'Glassware', 'Measuring tools',
      'Heating tools', 'Physics parts', 'Electrical parts', 'Biology items',
      'Materials', 'Safety gear',
    ];
    this.activeCat = 'All';
    this.search = '';
    this.selectedId = equipment[0]?.id || this.items[0]?.id;
  }

  renderPanel(container) {
    const q = this.search.toLowerCase();
    const filtered = this.items.filter(it => {
      const catOk = this.activeCat === 'All' || it.category === this.activeCat;
      const searchOk = !q || it.name.toLowerCase().includes(q) || it.description.toLowerCase().includes(q);
      return catOk && searchOk;
    }).slice(0, 60);

    const selected = this.items.find(i => i.id === this.selectedId) || filtered[0] || this.items[0];

    container.innerHTML = `
      <input id="almari-search" class="input" placeholder="Search 150+ items, glassware, elements…" value="${this.search}" />
      <div class="tabs">
        ${this.categories.map(c => `
          <button class="tab-btn ${this.activeCat === c ? 'active' : ''}" data-almari-cat="${c}">${c}</button>
        `).join('')}
      </div>

      ${selected ? `
        <div class="card" style="border-color:var(--accent);">
          <div class="row between">
            <div class="row">
              ${selected.image
                ? `<img src="${selected.image}" alt="${selected.name}" style="width:36px;height:36px;object-fit:contain;border-radius:8px;border:1px solid var(--border);background:var(--surface);" />`
                : `<span style="width:14px;height:14px;border-radius:4px;background:${selected.color};border:1px solid var(--border-strong);display:inline-block;"></span>`}
              <strong>${selected.name}</strong>
            </div>
            <span class="tag">${selected.category}</span>
          </div>
          <p style="font-size:12px;">${selected.description}</p>
          <p class="muted"><strong>Properties:</strong> ${selected.properties}</p>
          <p class="muted"><strong>Uses:</strong> ${selected.uses}</p>
          <p class="muted"><strong>Safety:</strong> ${selected.safety}</p>
          <div class="row">
            <button id="almari-spawn" class="btn btn-sm">Spawn in 3D Lab</button>
            ${selected.chemId ? `<button id="almari-add-chem" class="btn btn-sm btn-primary">Add to Experiment</button>` : ''}
          </div>
        </div>
      ` : ''}

      <div style="display:flex;flex-direction:column;gap:6px;">
        ${filtered.map(it => `
          <div class="row between" draggable="true" data-almari-item="${it.id}"
               style="padding:8px 10px;background:var(--surface-alt);border:1px solid ${selected?.id === it.id ? 'var(--accent)' : 'var(--border)'};border-radius:10px;cursor:pointer;">
            <div class="row" style="min-width:0;flex:1;">
              ${it.image
                ? `<img src="${it.image}" alt="" style="width:20px;height:20px;object-fit:contain;border-radius:4px;flex-shrink:0;" />`
                : `<span style="width:10px;height:10px;border-radius:3px;background:${it.color};border:1px solid var(--border-strong);flex-shrink:0;"></span>`}
              <span style="font-size:13px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${it.name}</span>
            </div>
            <span class="muted">${it.category}</span>
          </div>
        `).join('')}
      </div>
    `;

    const searchInp = container.querySelector('#almari-search');
    searchInp.oninput = (e) => {
      this.search = e.target.value;
      this.renderPanel(container);
    };

    container.querySelectorAll('[data-almari-cat]').forEach(btn => {
      btn.onclick = () => {
        this.activeCat = btn.dataset.almariCat;
        labAudio.click();
        this.renderPanel(container);
      };
    });

    container.querySelectorAll('[data-almari-item]').forEach(row => {
      row.onclick = () => {
        this.selectedId = row.dataset.almariItem;
        labAudio.click();
        this.renderPanel(container);
      };
      row.ondragend = () => {
        const it = this.items.find(x => x.id === row.dataset.almariItem);
        if (it) {
          this.sceneMgr?.spawnLabItem(it);
          labAudio.grab();
        }
      };
    });

    const spawnBtn = container.querySelector('#almari-spawn');
    if (spawnBtn && selected) {
      spawnBtn.onclick = () => {
        this.sceneMgr?.spawnLabItem(selected);
        labAudio.grab();
      };
    }

    const addChemBtn = container.querySelector('#almari-add-chem');
    if (addChemBtn && selected?.chemId) {
      addChemBtn.onclick = () => {
        this.onAddToChemistry(selected.chemId);
      };
    }
  }
}
