/**
 * Layout strip. Setiap panel foto selalu berasio 4:5 (sama dengan preview di layar),
 * jadi yang terlihat saat berfoto = yang masuk ke hasil.
 *
 * `frameMode` menentukan bagaimana tema membingkai foto:
 *  - 'cell'  : setiap panel dibingkai sendiri-sendiri,
 *  - 'group' : sepasang foto (kamu + teman) dibingkai jadi satu panel,
 *  - 'card'  : sepasang foto ditaruh di kartu polaroid (agak miring).
 */
export const LAYOUTS = {
  feed: { label: 'Feed 4:5', hint: '2 pose', fixedPoses: 2, format: [1440, 1800] },
  reel: { label: 'Reel 9:16', hint: '3 pose', fixedPoses: 3, format: [1080, 1920] },
  cinema: { label: 'Layar 16:9', hint: '2 pose', fixedPoses: 2 },
  triptych: { label: 'Triptych', hint: '3 pose', fixedPoses: 3 },
  sidebar: { label: 'Sorotan Kiri', hint: '3 pose', fixedPoses: 3 },
  diary: { label: 'Jurnal Foto', hint: '4 pose', fixedPoses: 4 },
  mosaic: { label: 'Mozaik', hint: '5 pose', fixedPoses: 5 },
  book: { label: 'Buku Foto', hint: '6 pose', fixedPoses: 6, rows: [1, 2, 2, 1] },
  strip: { label: 'Strip Berdua', hint: 'Vertikal', minPoses: 2, maxPoses: 6, defaultPoses: 4 },
  tower: { label: 'Duo Bertumpuk', hint: '1 pose', fixedPoses: 1 },
  panorama: { label: 'Panorama', hint: '2–3 pose', minPoses: 2, maxPoses: 3, defaultPoses: 2 },
  finale: { label: 'Finale', hint: '3 pose', fixedPoses: 3, rows: [2, 1] },
  manga: { label: 'Panel Manga', hint: '4 pose', fixedPoses: 4, rows: [1, 2, 1] },
  focus: { label: 'Fokus Tengah', hint: '5 pose', fixedPoses: 5, rows: [2, 1, 2] },
  duet: { label: 'Album 2×3', hint: '6 pose', fixedPoses: 6, rows: [2, 2, 2] },
  story: { label: 'Story 9:16', hint: '2 pose', fixedPoses: 2, format: [1080, 1920] },
  cover: { label: 'Sampul', hint: '3 pose', fixedPoses: 3 },
  square: { label: 'Album 1:1', hint: '1 pose', fixedPoses: 1, format: [1440, 1440] },
  twin: { label: 'Kartu Kembar', hint: '2 pose', fixedPoses: 2 },
  stairs: { label: 'Zigzag', hint: '2–6 pose', minPoses: 2, maxPoses: 6, defaultPoses: 3 },
  contact: { label: 'Contact Sheet', hint: '6 pose', fixedPoses: 6 },
  classic: { label: 'Strip Klasik', hint: 'Ramping', minPoses: 2, maxPoses: 6, defaultPoses: 4 },
  horizontal: { label: 'Strip Mendatar', hint: 'Horizontal', minPoses: 2, maxPoses: 5, defaultPoses: 3 },
  polaroid: { label: 'Polaroid', hint: 'Kartu', minPoses: 1, maxPoses: 4, defaultPoses: 2 },
  grid: { label: 'Grid 2×2', hint: '4 pose', fixedPoses: 4 },
  single: { label: '1 Foto Besar', hint: '1 pose', fixedPoses: 1 },
};

export const MIN_POSES = 1;
export const MAX_POSES = 6;

const PAD = 40;
const HEADER = 170;
const FOOTER = 130;

/** Rentang jumlah pose sebuah layout. */
export function poseRange(layoutId) {
  const layout = LAYOUTS[layoutId] ?? LAYOUTS.strip;
  if (layout.fixedPoses) return { min: layout.fixedPoses, max: layout.fixedPoses };
  return { min: layout.minPoses, max: layout.maxPoses };
}

/** Jumlah pose yang valid untuk layout tertentu. */
export function posesFor(layoutId, requested) {
  const layout = LAYOUTS[layoutId] ?? LAYOUTS.strip;
  if (layout.fixedPoses) return layout.fixedPoses;
  const n = Number.isInteger(requested) ? requested : layout.defaultPoses;
  return Math.min(layout.maxPoses, Math.max(layout.minPoses, n));
}

/** Daftar layout yang bisa menampung tepat `count` pose (dipakai di layar Hasil). */
export function layoutsFor(count) {
  return Object.keys(LAYOUTS).filter((id) => {
    const { min, max } = poseRange(id);
    return count >= min && count <= max;
  });
}

function pair(cells, pose, x, y, w, h, gap, extra = {}) {
  cells.push({ pose, side: 'left', x, y, w, h, ...extra });
  cells.push({ pose, side: 'right', x: x + w + gap, y, w, h, ...extra });
}

/**
 * Menghitung ukuran kanvas dan posisi tiap panel.
 * @returns {{layoutId:string, poses:number, width:number, height:number, header:number, footer:number,
 *   frameMode:'cell'|'group'|'card',
 *   cells:Array<{pose:number, side:'left'|'right', x:number, y:number, w:number, h:number, group?:number}>,
 *   groups:Array<{pose:number, x:number, y:number, w:number, h:number, rotate?:number, captionY?:number}>}}
 */
export function computeLayout(layoutId, requestedPoses, footer = FOOTER) {
  const id = Object.hasOwn(LAYOUTS, layoutId) ? layoutId : 'strip';
  const poses = posesFor(id, requestedPoses);
  const cells = [];
  const groups = [];
  let frameMode = 'cell';
  let width;
  let contentHeight;

  switch (id) {
    case 'cinema':
    case 'triptych': {
      width = id === 'cinema' ? 1920 : 2040;
      contentHeight = id === 'cinema' ? 1080 - HEADER - footer : 660;
      const w = Math.min((width - PAD*(poses+1) - 16*poses) / (2*poses), (contentHeight-PAD)*0.8);
      const gap = (width - poses*(2*w+16)) / (poses+1);
      frameMode = 'group';
      for (let i = 0; i < poses; i++) {
        const x = gap+i*(2*w+16+gap);
        const offset = id === 'triptych' ? (i === 1 ? -96 : 96) : 0;
        const y = HEADER+(contentHeight-w*1.25)/2+offset;
        groups.push({ pose: i, x, y, w: 2*w+16, h: w*1.25 });
        pair(cells, i, x, y, w, w*1.25, 16, { group: i });
      }
      break;
    }

    case 'sidebar':
    case 'mosaic': {
      // Dua kolom dengan tinggi sama dan jumlah pose berbeda.
      const left = id === 'sidebar' ? 1 : 2;
      contentHeight = left === 1 ? 800 : 1200;
      width = PAD;
      let pose = 0;
      for (const rows of [left, poses-left]) {
        const h = contentHeight/rows - PAD;
        const w = h*0.8;
        for (let row = 0; row < rows; row++) {
          pair(cells, pose++, width, HEADER+row*(h+PAD), w, h, 24);
        }
        width += 2*w+24+PAD;
      }
      break;
    }

    case 'diary': {
      width = 1660;
      contentHeight = 1360;
      frameMode = 'card';
      for (let i = 0; i < poses; i++) {
        const x = 74 + i%2*800;
        const y = HEADER + 46 + Math.floor(i/2)*660;
        groups.push({ pose: i, x, y, w: 712, h: 560, rotate: [0.042,-0.065,-0.05,0.035][i], captionY: y+488 });
        pair(cells, i, x+28, y+28, 320, 400, 16, { group: i });
      }
      break;
    }

    case 'tower':
    case 'panorama': {
      // Satu kolom untuk potret bertumpuk, satu baris untuk panorama.
      const stacked = id === 'tower';
      const w = stacked ? 680 : 320;
      const h = w * 1.25;
      width = stacked ? w + PAD*2 : PAD + poses*(2*w + 60);
      contentHeight = stacked ? 2*(h + PAD) : h + PAD;
      if (stacked) {
        cells.push({ pose: 0, side: 'left', x: PAD, y: HEADER, w, h });
        cells.push({ pose: 0, side: 'right', x: PAD, y: HEADER+h+PAD, w, h });
      } else {
        for (let i = 0; i < poses; i++) pair(cells, i, PAD+i*(2*w+60), HEADER, w, h, 20);
      }
      break;
    }

    case 'book':
    case 'manga':
    case 'duet':
    case 'finale':
    case 'focus': {
      // Setiap baris memuat satu atau dua pasangan dengan lebar total yang sama.
      const rows = LAYOUTS[id].rows;
      width = 1320;
      let y = HEADER;
      let pose = 0;
      for (const count of rows) {
        const w = (width - PAD) / (2*count) - PAD;
        const h = w * 1.25;
        for (let col = 0; col < count; col++) {
          pair(cells, pose++, PAD + col*2*(w+PAD), y, w, h, PAD);
        }
        y += h + PAD;
      }
      contentHeight = y - HEADER;
      break;
    }

    case 'feed':
    case 'reel':
    case 'story':
    case 'square': {
      const [targetWidth, targetHeight] = LAYOUTS[id].format;
      width = targetWidth;
      contentHeight = targetHeight - HEADER - footer;
      const w = Math.min((width - 3 * PAD) / 2, (contentHeight / poses - PAD) * 0.8);
      const h = w * 1.25;
      const gap = (contentHeight - poses * h) / (poses + 1);
      for (let i = 0; i < poses; i++) {
        pair(cells, i, (width - PAD) / 2 - w, HEADER + gap + i * (gap + h), w, h, PAD);
      }
      break;
    }

    case 'cover': {
      // Pose pertama menjadi sampul, dengan dua pose kecil di bawahnya.
      width = 1320;
      pair(cells, 0, PAD, HEADER, 600, 750, PAD);
      for (let i = 0; i < 2; i++) pair(cells, i + 1, PAD + i * 640, HEADER + 790, 280, 350, PAD);
      contentHeight = 1180;
      break;
    }

    case 'twin': {
      width = 1600;
      contentHeight = 690;
      frameMode = 'card';
      for (let i = 0; i < 2; i++) {
        const x = 64 + i * 760;
        const y = HEADER + 48;
        groups.push({ pose: i, x, y, w: 712, h: 560, rotate: i ? 0.065 : -0.065, captionY: y + 488 });
        pair(cells, i, x + 28, y + 28, 320, 400, 16, { group: i });
      }
      break;
    }

    case 'stairs': {
      frameMode = 'group';
      width = 1100;
      contentHeight = poses * 540;
      for (let i = 0; i < poses; i++) {
        const x = i % 2 ? 244 : 40;
        const y = HEADER + i * 540;
        groups.push({ pose: i, x, y, w: 816, h: 500 });
        pair(cells, i, x, y, 400, 500, 16, { group: i });
      }
      break;
    }

    case 'contact': {
      frameMode = 'group';
      width = 2128;
      contentHeight = 880;
      for (let i = 0; i < poses; i++) {
        const x = PAD + (i % 3) * 696;
        const y = HEADER + Math.floor(i / 3) * 440;
        groups.push({ pose: i, x, y, w: 656, h: 400 });
        pair(cells, i, x, y, 320, 400, 16, { group: i });
      }
      break;
    }

    case 'grid': {
      const w = 400;
      const h = 500;
      const inner = 24;
      const pairW = w * 2 + inner;
      width = PAD * 3 + pairW * 2;
      contentHeight = 2 * (h + PAD);
      for (let pose = 0; pose < poses; pose++) {
        const x0 = PAD + (pose % 2) * (pairW + PAD);
        const y = HEADER + Math.floor(pose / 2) * (h + PAD);
        pair(cells, pose, x0, y, w, h, inner);
      }
      break;
    }

    case 'classic': {
      const w = 320;
      const h = 400;
      const gap = 10;
      const rowGap = 44;
      const side = 56;
      width = side * 2 + w * 2 + gap;
      contentHeight = poses * (h + rowGap);
      frameMode = 'group';
      for (let pose = 0; pose < poses; pose++) {
        const y = HEADER + pose * (h + rowGap);
        groups.push({ pose, x: side, y, w: w * 2 + gap, h });
        pair(cells, pose, side, y, w, h, gap, { group: pose });
      }
      break;
    }

    case 'horizontal': {
      const w = 400;
      const h = 500;
      const colGap = 36;
      const rowGap = 30;
      width = PAD * 2 + poses * w + (poses - 1) * colGap;
      contentHeight = h * 2 + rowGap + PAD;
      for (let pose = 0; pose < poses; pose++) {
        const x = PAD + pose * (w + colGap);
        cells.push({ pose, side: 'left', x, y: HEADER, w, h });
        cells.push({ pose, side: 'right', x, y: HEADER + h + rowGap, w, h });
      }
      break;
    }

    case 'polaroid': {
      const w = 340;
      const h = 425;
      const gap = 14;
      const side = 30;
      const top = 30;
      const bottom = 120;
      const margin = 70;
      const rowGap = 54;
      const cardW = side * 2 + w * 2 + gap;
      const cardH = top + h + bottom;
      width = margin * 2 + cardW;
      contentHeight = poses * (cardH + rowGap);
      frameMode = 'card';
      for (let pose = 0; pose < poses; pose++) {
        const x = margin;
        const y = HEADER + pose * (cardH + rowGap);
        const rotate = poses === 1 ? -0.02 : (pose % 2 === 0 ? -1 : 1) * 0.024;
        groups.push({ pose, x, y, w: cardW, h: cardH, rotate, captionY: y + top + h + bottom / 2 });
        pair(cells, pose, x + side, y + top, w, h, gap, { group: pose });
      }
      break;
    }

    default: {
      const w = id === 'single' ? 640 : 560;
      const h = id === 'single' ? 800 : 700;
      width = PAD * 3 + w * 2;
      contentHeight = poses * (h + PAD);
      for (let pose = 0; pose < poses; pose++) {
        const y = HEADER + pose * (h + PAD);
        pair(cells, pose, PAD, y, w, h, PAD);
      }
    }
  }

  return {
    layoutId: id,
    poses,
    width,
    height: HEADER + contentHeight + footer,
    header: HEADER,
    footer,
    frameMode,
    cells,
    groups,
  };
}
