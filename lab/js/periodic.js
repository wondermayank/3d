import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { labAudio } from './audio.js';
import { storage } from './storage.js';

export class PeriodicExplorer {
  constructor(elements, onAddToChemistry) {
    this.elements = elements;
    this.onAddToChemistry = onAddToChemistry;
    this.selectedNumber = 6; // Carbon default
    this.filterCat = 'all';
    this.search = '';
    this.quizMode = false;
    this.quizTarget = null;
    this.quizFeedback = '';
    this.unlocked = new Set();
    this.bohrRenderer = null;
    this.bohrAnim = null;
    this.loadUnlocked();
  }

  async loadUnlocked() {
    const disc = await storage.getDiscoveries();
    for (const d of disc) {
      if (d.id.startsWith('el_')) this.unlocked.add(Number(d.id.slice(3)));
    }
  }

  selectElement(num) {
    this.selectedNumber = num;
    storage.unlockDiscovery(`el_${num}`, `Element ${num}`);
    this.unlocked.add(num);
  }

  mountBohrModel(boxEl, el) {
    if (!boxEl || !el) return;
    if (this.bohrAnim) cancelAnimationFrame(this.bohrAnim);
    if (this.bohrRenderer) {
      this.bohrRenderer.dispose();
      this.bohrRenderer = null;
    }

    const w = boxEl.clientWidth || 320;
    const h = 210;
    const scene = new THREE.Scene();
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    scene.background = new THREE.Color(isDark ? '#111318' : '#F4F5F7');

    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 60);
    camera.position.set(0, 2.5, 5.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    boxEl.innerHTML = '';
    boxEl.appendChild(renderer.domElement);
    this.bohrRenderer = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    scene.add(new THREE.HemisphereLight('#FFFFFF', '#94A3B8', 1.2));

    const atomGroup = new THREE.Group();
    // Nucleus
    const nuc = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 16, 16),
      new THREE.MeshStandardMaterial({ color: el.color || '#573AFC', roughness: 0.4 })
    );
    atomGroup.add(nuc);

    // Bohr electron shells
    const electrons = [];
    const shells = el.shells || [1];
    shells.forEach((count, sIdx) => {
      const r = 0.6 + sIdx * 0.36;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(r, 0.012, 8, 48),
        new THREE.MeshBasicMaterial({ color: '#94A3B8' })
      );
      ring.rotation.x = Math.PI / 2;
      atomGroup.add(ring);

      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const eMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.055, 8, 8),
          new THREE.MeshBasicMaterial({ color: '#573AFC' })
        );
        atomGroup.add(eMesh);
        electrons.push({ mesh: eMesh, r, angle, speed: 1.4 / (sIdx + 1) });
      }
    });

    scene.add(atomGroup);

    const tick = () => {
      if (!document.body.contains(renderer.domElement)) return;
      for (const e of electrons) {
        e.angle += 0.022 * e.speed;
        e.mesh.position.set(Math.cos(e.angle) * e.r, 0, Math.sin(e.angle) * e.r);
      }
      controls.update();
      renderer.render(scene, camera);
      this.bohrAnim = requestAnimationFrame(tick);
    };
    tick();
  }

  startQuiz() {
    this.quizMode = true;
    const pool = this.elements.slice(0, 36);
    this.quizTarget = pool[Math.floor(Math.random() * pool.length)];
    this.quizFeedback = '';
  }

  renderModal(container) {
    const el = this.elements.find(e => e.number === this.selectedNumber) || this.elements[0];
    const cats = ['all', 'nonmetal', 'noble-gas', 'alkali-metal', 'alkaline-earth', 'metalloid', 'halogen', 'post-transition', 'transition-metal', 'lanthanide', 'actinide'];

    const gridCells = this.elements.map(item => {
      let col = item.group;
      let row = item.period;
      if (item.number >= 57 && item.number <= 71) {
        row = 9; col = 3 + (item.number - 57);
      } else if (item.number >= 89 && item.number <= 103) {
        row = 10; col = 3 + (item.number - 89);
      }
      const matchSearch = !this.search || item.name.toLowerCase().includes(this.search) || item.symbol.toLowerCase().includes(this.search) || String(item.number) === this.search;
      const matchCat = this.filterCat === 'all' || item.category === this.filterCat;
      const dim = !(matchSearch && matchCat) ? 'opacity:0.25;' : '';
      const sel = item.number === el.number ? 'selected' : '';
      return `
        <button class="pt-cell ${sel}" data-el-num="${item.number}"
          style="grid-column:${col};grid-row:${row};border-top:3px solid ${item.color};${dim}"
          title="${item.number}. ${item.name}">
          <span class="pt-num">${item.number}</span>
          <span class="pt-sym">${item.symbol}</span>
        </button>
      `;
    }).join('');

    const quizBanner = this.quizMode && this.quizTarget ? `
      <div class="card" style="border-color:var(--accent);">
        <div class="row between">
          <strong>Periodic Unlock Challenge (${this.unlocked.size}/118 unlocked)</strong>
          <button id="pt-quiz-exit" class="btn btn-sm">Exit Game</button>
        </div>
        <p style="font-size:13px;">Find element: <strong>${this.quizTarget.name}</strong> (Group ${this.quizTarget.group}, Period ${this.quizTarget.period}, ${this.quizTarget.category})</p>
        ${this.quizFeedback ? `<div class="tag tag-accent">${this.quizFeedback}</div>` : ''}
      </div>
    ` : '';

    container.innerHTML = `
      <div class="row between">
        <div class="row" style="flex:1;">
          <input id="pt-search" class="input" style="max-width:220px;" placeholder="Search name, symbol, Z…" value="${this.search}" />
          <select id="pt-cat" class="select" style="max-width:190px;">
            ${cats.map(c => `<option value="${c}" ${this.filterCat === c ? 'selected' : ''}>${c === 'all' ? 'All Categories' : c}</option>`).join('')}
          </select>
        </div>
        <button id="pt-quiz-btn" class="btn btn-sm btn-primary">${this.quizMode ? 'Next Question' : 'Unlock Game'}</button>
      </div>

      ${quizBanner}

      <div class="pt-grid">${gridCells}</div>

      <div class="grid-2" style="align-items:start;">
        <div class="card">
          <div class="row between">
            <div>
              <span class="tag" style="background:${el.color};color:#FFFFFF;border-color:${el.color};">#${el.number} · ${el.category}</span>
              <h3 style="font-size:20px;margin-top:6px;">${el.name} (${el.symbol})</h3>
            </div>
            <button id="pt-add-chem" class="btn btn-sm btn-primary">+ Use in Chemistry</button>
          </div>
          <div class="grid-2" style="font-size:12px;">
            <div><strong>Atomic Mass:</strong> ${el.mass} u</div>
            <div><strong>State (STP):</strong> ${el.state}</div>
            <div><strong>Group / Period:</strong> ${el.group} / ${el.period}</div>
            <div><strong>Electronegativity:</strong> ${el.electronegativity ?? '—'}</div>
            <div><strong>Melt / Boil:</strong> ${el.meltK ? `${el.meltK} K` : '—'} / ${el.boilK ? `${el.boilK} K` : '—'}</div>
            <div><strong>Density:</strong> ${el.density ? `${el.density} g/cm³` : '—'}</div>
            <div><strong>1st Ionization:</strong> ${el.ionizationEnergy ? `${el.ionizationEnergy} kJ/mol` : '—'}</div>
            <div><strong>Discovered By:</strong> ${el.discoveredBy || 'Ancient / Unknown'}</div>
          </div>
          <div style="font-size:12px;"><strong>Electron Config:</strong> <code>${el.config}</code> (Shells: ${el.shells.join(', ')})</div>
          <div style="font-size:12px;"><strong>Uses:</strong> ${el.uses}</div>
          <div style="font-size:12px;"><strong>Safety:</strong> ${el.safety}</div>
          <div class="muted"><strong>Fact:</strong> ${el.fact}</div>
        </div>
        <div class="card">
          <strong>3D Bohr Atom Model (${el.symbol})</strong>
          <div id="pt-bohr-box" class="mini-canvas-box"></div>
          <p class="muted">Drag to rotate · Scroll to zoom · ${el.shells.length} electron shell(s)</p>
        </div>
      </div>
    `;

    container.querySelector('#pt-search').oninput = (e) => {
      this.search = e.target.value.trim().toLowerCase();
      this.renderModal(container);
    };
    container.querySelector('#pt-cat').onchange = (e) => {
      this.filterCat = e.target.value;
      this.renderModal(container);
    };
    container.querySelector('#pt-quiz-btn').onclick = () => {
      this.startQuiz();
      this.renderModal(container);
    };
    const exitQuiz = container.querySelector('#pt-quiz-exit');
    if (exitQuiz) {
      exitQuiz.onclick = () => {
        this.quizMode = false;
        this.renderModal(container);
      };
    }

    container.querySelectorAll('[data-el-num]').forEach(btn => {
      btn.onclick = () => {
        const num = Number(btn.dataset.elNum);
        labAudio.click();
        if (this.quizMode && this.quizTarget) {
          if (num === this.quizTarget.number) {
            this.selectElement(num);
            this.quizFeedback = `Correct! Unlocked ${this.quizTarget.name} (${this.quizTarget.symbol}).`;
            this.startQuiz();
            this.quizFeedback = `Correct! Now find ${this.quizTarget.name}.`;
          } else {
            const picked = this.elements.find(x => x.number === num);
            this.quizFeedback = `Picked ${picked?.name} — try again!`;
          }
        } else {
          this.selectElement(num);
        }
        this.renderModal(container);
      };
    });

    container.querySelector('#pt-add-chem').onclick = () => {
      this.onAddToChemistry(el.symbol);
    };

    this.mountBohrModel(container.querySelector('#pt-bohr-box'), el);
  }
}
