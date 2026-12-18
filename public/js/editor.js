/**
 * Editor stiker dan teks di atas foto strip.
 * Koordinat x & y dinormalisasi (0 .. 1).
 * Ukuran `size` dinyatakan dalam persen (%) dari lebar strip (mis. 9 = 9% lebar strip),
 * sehingga ukuran di tampilan layar dan hasil unduhan kanvas selalu proporsional 1:1.
 */

export const STICKER_PALETTE = [
  '✨', '💖', '🎀', '🌸', '🐱', '🐰', '🧸', '👑',
  '🍓', '🍒', '💐', '💫', '🎉', '🕶️', '⭐', '🔥',
  '🎧', '🎶', '🎵', '💿', '🎬', '🍿', '🎟️', '🎸',
  '⚡', '💚', '🛡️', '💥', '🏁', '🏎️', '🎮', '👾',
  '🍵', '🥐', '☕', '🪩', '🪽', '🫧', '🪐', '🕰️',
  '✌️', '📸', '🍰', '💌', '🍀', '🦋', '🥂', '🥳',
];

export const FONT_OPTIONS = [
  { id: 'sans-serif', label: 'Modern Sans' },
  { id: 'cursive', label: 'Cursive / Santai' },
  { id: 'serif', label: 'Elegan Serif' },
  { id: 'monospace', label: 'Retro Mono' },
];

export const COLOR_OPTIONS = [
  { id: 'white', hex: '#ffffff' },
  { id: 'black', hex: '#111111' },
  { id: 'pink', hex: '#ff4d8d' },
  { id: 'yellow', hex: '#ffd13b' },
  { id: 'teal', hex: '#38d9a9' },
  { id: 'blue', hex: '#4dabf7' },
  { id: 'purple', hex: '#b197fc' },
  { id: 'red', hex: '#ff6b6b' },
];

export class StickerEditor {
  #container;
  #items = [];
  #selectedId = null;
  #onChange = null;
  #dragState = null;
  #resizeObserver = null;

  constructor({ container, onChange }) {
    this.#container = container;
    this.#onChange = onChange;
    this.#initContainer();
  }

  get items() {
    return this.#items.map((it) => ({ ...it }));
  }

  get selectedItem() {
    return this.#items.find((it) => it.id === this.#selectedId) || null;
  }

  #initContainer() {
    if (!this.#container) return;
    this.#container.tabIndex = 0;
    this.#container.addEventListener('pointerdown', (e) => {
      if (e.target === this.#container) {
        this.select(null);
      }
    });

    if (typeof ResizeObserver !== 'undefined') {
      this.#resizeObserver = new ResizeObserver(() => {
        this.#updateFontSizes();
      });
      this.#resizeObserver.observe(this.#container);
    }

    window.addEventListener('keydown', (e) => {
      if (!this.#selectedId) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;

      const sel = this.selectedItem;
      if (!sel) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        this.removeSelected();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.updateSelected({ x: Math.max(0.02, sel.x - 0.015) });
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.updateSelected({ x: Math.min(0.98, sel.x + 0.015) });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        this.updateSelected({ y: Math.max(0.02, sel.y - 0.015) });
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.updateSelected({ y: Math.min(0.98, sel.y + 0.015) });
      }
    });
  }

  addEmoji(emoji) {
    const item = {
      id: `sticker-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'emoji',
      value: emoji,
      x: 0.5,
      y: 0.5,
      size: 10, // 10% lebar strip
      rotation: 0,
    };
    this.#items.push(item);
    this.#selectedId = item.id;
    this.#renderDOM();
    this.#notify();
  }

  addText(text, { color = '#ffffff', font = 'sans-serif' } = {}) {
    const trimmed = text.trim();
    if (!trimmed) return;
    const item = {
      id: `text-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'text',
      value: trimmed,
      x: 0.5,
      y: 0.5,
      size: 7.5, // 7.5% lebar strip
      rotation: 0,
      color,
      font,
    };
    this.#items.push(item);
    this.#selectedId = item.id;
    this.#renderDOM();
    this.#notify();
  }

  select(id) {
    this.#selectedId = id;
    this.#renderDOM();
    this.#notify();
  }

  updateSelected(patch) {
    if (!this.#selectedId) return;
    const item = this.selectedItem;
    if (!item) return;
    Object.assign(item, patch);
    this.#renderDOM();
    this.#notify();
  }

  removeSelected() {
    if (!this.#selectedId) return;
    this.#items = this.#items.filter((it) => it.id !== this.#selectedId);
    this.#selectedId = null;
    this.#renderDOM();
    this.#notify();
  }

  clear() {
    this.#items = [];
    this.#selectedId = null;
    this.#renderDOM();
    this.#notify();
  }

  #notify() {
    if (typeof this.#onChange === 'function') {
      this.#onChange(this.items, this.selectedItem);
    }
  }

  #updateFontSizes() {
    if (!this.#container) return;
    const cw = this.#container.clientWidth || 360;
    this.#container.querySelectorAll('.editor-item').forEach((el) => {
      const id = el.dataset.id;
      const item = this.#items.find((it) => it.id === id);
      if (item) {
        el.style.fontSize = `${(item.size / 100) * cw}px`;
      }
    });
  }

  #renderDOM() {
    if (!this.#container) return;
    this.#container.innerHTML = '';
    const cw = this.#container.clientWidth || 360;

    for (const item of this.#items) {
      const el = document.createElement('div');
      el.className = 'editor-item';
      if (item.id === this.#selectedId) el.classList.add('selected');
      el.dataset.id = item.id;
      el.tabIndex = 0;
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', item.type === 'emoji' ? `Stiker ${item.value}` : `Teks ${item.value}`);

      el.style.left = `${item.x * 100}%`;
      el.style.top = `${item.y * 100}%`;
      el.style.transform = `translate(-50%, -50%) rotate(${item.rotation}deg)`;
      el.style.fontSize = `${(item.size / 100) * cw}px`;

      if (item.type === 'emoji') {
        el.textContent = item.value;
      } else {
        el.textContent = item.value;
        el.style.fontFamily = item.font || 'sans-serif';
        el.style.color = item.color || '#ffffff';
        el.style.fontWeight = 'bold';
        el.style.textShadow = '0 1px 3px rgba(0,0,0,0.8), 0 0 2px #000';
      }

      el.addEventListener('pointerdown', (e) => this.#onItemPointerDown(e, item));
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.select(item.id);
      });

      this.#container.append(el);
    }
  }

  #onItemPointerDown(e, item) {
    e.stopPropagation();
    e.preventDefault();
    this.select(item.id);

    const rect = this.#container.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    this.#dragState = {
      id: item.id,
      startX: e.clientX,
      startY: e.clientY,
      initialItemX: item.x,
      initialItemY: item.y,
      containerRect: rect,
    };

    const moveHandler = (moveEvent) => {
      if (!this.#dragState) return;
      const dx = moveEvent.clientX - this.#dragState.startX;
      const dy = moveEvent.clientY - this.#dragState.startY;

      const normDx = dx / this.#dragState.containerRect.width;
      const normDy = dy / this.#dragState.containerRect.height;

      const newX = Math.min(0.96, Math.max(0.04, this.#dragState.initialItemX + normDx));
      const newY = Math.min(0.96, Math.max(0.04, this.#dragState.initialItemY + normDy));

      const targetItem = this.#items.find((it) => it.id === this.#dragState.id);
      if (targetItem) {
        targetItem.x = newX;
        targetItem.y = newY;
        const domEl = this.#container.querySelector(`[data-id="${targetItem.id}"]`);
        if (domEl) {
          domEl.style.left = `${newX * 100}%`;
          domEl.style.top = `${newY * 100}%`;
        }
      }
    };

    const upHandler = () => {
      window.removeEventListener('pointermove', moveHandler);
      window.removeEventListener('pointerup', upHandler);
      window.removeEventListener('pointercancel', upHandler);
      this.#dragState = null;
      this.#notify();
    };

    window.addEventListener('pointermove', moveHandler);
    window.addEventListener('pointerup', upHandler);
    window.addEventListener('pointercancel', upHandler);
  }
}
