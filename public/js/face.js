/**
 * Modul Efek Wajah (Face Effects) berbasis MediaPipe Tasks Vision (FaceLandmarker).
 * Dimuat secara lazy (hanya saat efek wajah pertama kali dipilih).
 *
 * Semua efek digambar secara vektor di canvas (tanpa emoji/aset gambar) sehingga tampil
 * sama persis di semua perangkat. Efek digambar dalam "ruang wajah":
 *   - titik asal = tengah kedua mata,
 *   - sumbu x = arah mata kiri-layar → mata kanan-layar (selalu menghadap kanan, jadi
 *     efek tidak pernah terbalik walau gambar di-mirror),
 *   - sumbu y = ke bawah (dagu),
 *   - 1 satuan = jarak sudut luar kedua mata.
 */

export const FACE_EFFECTS = {
  none: { label: 'Tanpa Efek', emoji: '🚫' },
  ninja: { label: 'Ikat Ninja', emoji: '🥷' },
  straw: { label: 'Topi Jerami', emoji: '👒' },
  whiskers: { label: 'Garis Rubah', emoji: '🦊' },
  sakura: { label: 'Jepit Sakura', emoji: '🌸' },
  lightning: { label: 'Pipi Petir', emoji: '⚡' },
  pirate: { label: 'Bajak Laut', emoji: '🏴‍☠️' },
  popstar: { label: 'Pop Star', emoji: '⭐' },
  moonlight: { label: 'Moonlight', emoji: '🌙' },
  pearls: { label: 'Anting Mutiara', emoji: '🫧' },
  darling: { label: 'Pipi Cinta', emoji: '💕' },
  daisies: { label: 'Jepit Daisy', emoji: '🌼' },
  neoncat: { label: 'Kucing Neon', emoji: '🐱' },
  headphones: { label: 'Headphone', emoji: '🎧' },
  sentinel: { label: 'Topeng Hero', emoji: '🦸' },
  butterflies: { label: 'Kupu-kupu', emoji: '🦋' },
  pixel_shades: { label: 'Kacamata Pixel', emoji: '👾' },
  stardust: { label: 'Star Freckles', emoji: '🌟' },
  visor: { label: 'Cyber Visor', emoji: '🌐' },
  cherry: { label: 'Jepit Ceri', emoji: '🍒' },
  crown: { label: 'Mahkota', emoji: '👑' },
  flower_crown: { label: 'Mahkota Bunga', emoji: '🌸' },
  cat: { label: 'Kucing', emoji: '🐱' },
  bunny: { label: 'Kelinci', emoji: '🐰' },
  dog: { label: 'Anjing', emoji: '🐶' },
  bow: { label: 'Pita', emoji: '🎀' },
  hat: { label: 'Topi', emoji: '🎩' },
  party: { label: 'Topi Pesta', emoji: '🥳' },
  halo: { label: 'Malaikat', emoji: '😇' },
  devil: { label: 'Tanduk', emoji: '😈' },
  sunglasses: { label: 'Kacamata Hitam', emoji: '🕶️' },
  heart_glasses: { label: 'Kacamata Hati', emoji: '💕' },
  heart_eyes: { label: 'Mata Hati', emoji: '😍' },
  blush: { label: 'Pipi Merona', emoji: '😊' },
  clown: { label: 'Hidung Badut', emoji: '🤡' },
  mustache: { label: 'Kumis', emoji: '🥸' },
  sparkle: { label: 'Berkilau', emoji: '✨' },
};

/**
 * Indeks landmark MediaPipe (478 titik). "L"/"R" = kiri/kanan di LAYAR setelah mirror,
 * dan akan ditukar otomatis jika ternyata terbalik.
 */
const LM = {
  fore: 10,
  chin: 152,
  nose: 1,
  noseBottom: 2,
  lipTop: 0,
  mouthL: 291,
  mouthR: 61,
  cheekL: 425,
  cheekR: 205,
  edgeL: 454,
  edgeR: 234,
  eyeLOuter: 263,
  eyeLInner: 362,
  eyeROuter: 33,
  eyeRInner: 133,
};
const PAIRS = [['mouthL', 'mouthR'], ['cheekL', 'cheekR'], ['edgeL', 'edgeR'], ['eyeL', 'eyeR']];

const DETECT_INTERVAL_MS = 50;
const SMOOTH_TAU_MS = 65;
const LOST_FADE_MS = 160;
const LOST_DROP_MS = 450;

export class FaceTracker {
  #landmarker = null;
  #loading = null;
  #lastDetectTime = 0;
  #lastFrameTime = 0;
  #effectId = 'none';
  #tracks = [];
  #status = 'idle';
  onStatus = null;

  get ready() {
    return Boolean(this.#landmarker);
  }

  get effect() {
    return this.#effectId;
  }

  get status() {
    return this.#status;
  }

  #setStatus(status) {
    if (this.#status === status) return;
    this.#status = status;
    this.onStatus?.(status);
  }

  setEffect(id) {
    this.#effectId = Object.hasOwn(FACE_EFFECTS, id) ? id : 'none';
    if (this.#effectId !== 'none' && !this.#landmarker && !this.#loading) {
      this.init().catch((err) => {
        console.warn('FaceLandmarker gagal dimuat:', err);
        this.#setStatus('failed');
      });
    }
  }

  async init() {
    if (this.#landmarker) return;
    if (this.#loading) return this.#loading;
    this.#setStatus('loading');

    const create = async (delegate) => {
      const { FilesetResolver, FaceLandmarker } = await import('/vendor/mediapipe/vision_bundle.mjs');
      const vision = await FilesetResolver.forVisionTasks('/vendor/mediapipe/wasm');
      return FaceLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: '/vendor/models/face_landmarker.task', delegate },
        runningMode: 'VIDEO',
        numFaces: 3,
      });
    };

    this.#loading = (async () => {
      try {
        try {
          this.#landmarker = await create('GPU');
        } catch (err) {
          console.warn('Fallback ke CPU mode untuk FaceLandmarker…', err);
          this.#landmarker = await create('CPU');
        }
        this.#setStatus('ready');
      } finally {
        this.#loading = null;
      }
    })();

    return this.#loading;
  }

  /**
   * Menjalankan deteksi wajah (dibatasi ~20 FPS) dan menggambar efek pada canvas.
   * @param {CanvasRenderingContext2D} ctx Kanvas pipeline (gambar sudah di-mirror)
   * @param {HTMLVideoElement} videoElement Elemen sumber video (belum di-mirror)
   * @param {number} width Lebar kanvas
   * @param {number} height Tinggi kanvas
   * @param {boolean} [mirrored=true] apakah kanvas menampilkan video secara mirror
   */
  processAndDraw(ctx, videoElement, width, height, mirrored = true) {
    if (this.#effectId === 'none' || !this.#landmarker || !videoElement.videoWidth) {
      this.#tracks = [];
      return;
    }

    const now = performance.now();
    const dt = this.#lastFrameTime ? Math.min(200, now - this.#lastFrameTime) : 16;
    this.#lastFrameTime = now;

    if (now - this.#lastDetectTime >= DETECT_INTERVAL_MS) {
      this.#lastDetectTime = now;
      try {
        const result = this.#landmarker.detectForVideo(videoElement, Math.round(now));
        const faces = result?.faceLandmarks ?? [];
        this.#updateTracks(faces.map((lms) => measure(lms, width, height, mirrored)).filter(Boolean), now);
      } catch {
        // frame bertabrakan atau tab sedang di latar belakang — lewati
      }
    }

    if (!DRAW[this.#effectId]) return;

    for (const track of this.#tracks) {
      // Redam getaran kecil, susul gerakan cepat tanpa menunggu beberapa frame.
      const travel = Math.hypot(track.target.cx-track.cx, track.target.cy-track.cy, track.target.s-track.s);
      const tau = SMOOTH_TAU_MS / (1 + Math.min(4, 14*travel/track.s));
      step(track, 1 - Math.exp(-dt / tau));
      const lost = now - track.lastSeen;
      // Tampil penuh sejak deteksi pertama, termasuk pada kamera ber-FPS rendah.
      const alpha = Math.min(1, (LOST_DROP_MS - lost) / (LOST_DROP_MS - LOST_FADE_MS));
      if (alpha <= 0) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(track.cx, track.cy);
      ctx.rotate(track.angle);
      ctx.scale(track.s, track.s);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      try {
        drawEffect(ctx, this.#effectId, track.pts, now, track.s);
      } finally {
        ctx.restore();
      }
    }
  }

  #updateTracks(measured, now) {
    const unmatched = new Set(this.#tracks);
    for (const m of measured) {
      let best = null;
      let bestDist = Infinity;
      for (const t of unmatched) {
        const d = Math.hypot(t.target.cx - m.cx, t.target.cy - m.cy);
        if (d < bestDist) {
          bestDist = d;
          best = t;
        }
      }
      if (best && bestDist < m.s * 2) {
        best.target = m;
        best.lastSeen = now;
        unmatched.delete(best);
      } else {
        this.#tracks.push({ ...clonePose(m), target: m, lastSeen: now });
      }
    }
    this.#tracks = this.#tracks.filter((t) => now - t.lastSeen < LOST_DROP_MS);
  }
}

/* ---------- Geometri wajah ---------- */

export function measure(lms, w, h, mirrored) {
  if (!lms || lms.length < 400) return null;
  const P = (i) => ({ x: (mirrored ? 1 - lms[i].x : lms[i].x) * w, y: lms[i].y * h });
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  const raw = {};
  for (const [name, index] of Object.entries(LM)) raw[name] = P(index);
  raw.eyeL = mid(raw.eyeLOuter, raw.eyeLInner);
  raw.eyeR = mid(raw.eyeROuter, raw.eyeRInner);

  let ux = raw.eyeR.x - raw.eyeL.x;
  let uy = raw.eyeR.y - raw.eyeL.y;
  // Pastikan sumbu x selalu menghadap kanan layar; kalau tidak, tukar kiri/kanan.
  // Inilah yang mencegah efek tampil terbalik (rotasi 180°) pada gambar mirror.
  if (ux < 0) {
    ux = -ux;
    uy = -uy;
    for (const [a, b] of PAIRS) [raw[a], raw[b]] = [raw[b], raw[a]];
  }
  const len = Math.hypot(ux, uy);
  if (len < 1) return null;
  ux /= len;
  uy /= len;

  const s = Math.hypot(raw.eyeLOuter.x - raw.eyeROuter.x, raw.eyeLOuter.y - raw.eyeROuter.y);
  if (s < 8) return null;
  const c = mid(raw.eyeL, raw.eyeR);

  const pts = {};
  for (const name of ['fore', 'chin', 'nose', 'noseBottom', 'lipTop', 'mouthL', 'mouthR', 'cheekL', 'cheekR', 'edgeL', 'edgeR', 'eyeL', 'eyeR']) {
    const dx = raw[name].x - c.x;
    const dy = raw[name].y - c.y;
    // proyeksi ke sumbu wajah (x = u, y = u diputar 90° searah jarum jam)
    pts[name] = { x: (dx * ux + dy * uy) / s, y: (-dx * uy + dy * ux) / s };
  }

  return { cx: c.x, cy: c.y, s, angle: Math.atan2(uy, ux), pts };
}

function clonePose(m) {
  const pts = {};
  for (const [k, v] of Object.entries(m.pts)) pts[k] = { x: v.x, y: v.y };
  return { cx: m.cx, cy: m.cy, s: m.s, angle: m.angle, pts };
}

function step(track, k) {
  const t = track.target;
  track.cx += (t.cx - track.cx) * k;
  track.cy += (t.cy - track.cy) * k;
  track.s += (t.s - track.s) * k;
  let da = t.angle - track.angle;
  da = Math.atan2(Math.sin(da), Math.cos(da)); // aman terhadap lompatan ±π
  track.angle += da * k;
  for (const [name, p] of Object.entries(t.pts)) {
    const cur = track.pts[name];
    cur.x += (p.x - cur.x) * k;
    cur.y += (p.y - cur.y) * k;
  }
}

/* ---------- Helper gambar ---------- */

function lg(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}

function rg(ctx, x, y, r0, r1, stops, fx = x, fy = y) {
  const g = ctx.createRadialGradient(fx, fy, r0, x, y, r1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}

function rrect(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function heartPath(ctx, x, y, size) {
  const s = size / 2;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.85);
  ctx.bezierCurveTo(x - s * 1.25, y + s * 0.05, x - s * 1.05, y - s * 1.05, x, y - s * 0.4);
  ctx.bezierCurveTo(x + s * 1.05, y - s * 1.05, x + s * 1.25, y + s * 0.05, x, y + s * 0.85);
  ctx.closePath();
}

function sparklePath(ctx, x, y, r) {
  const q = r * 0.22;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + q, y - q, x + r, y);
  ctx.quadraticCurveTo(x + q, y + q, x, y + r);
  ctx.quadraticCurveTo(x - q, y + q, x - r, y);
  ctx.quadraticCurveTo(x - q, y - q, x, y - r);
  ctx.closePath();
}

function headWidth(p) {
  return Math.max(1.1, p.edgeR.x - p.edgeL.x);
}

function hash(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function drawHeart(ctx, x, y, size, fill = '#ff4d7e') {
  heartPath(ctx, x, y, size);
  ctx.fillStyle = lg(ctx, x, y - size / 2, x, y + size / 2, [[0, '#ff8fb1'], [0.5, fill], [1, '#c8003f']]);
  ctx.fill();
  ctx.lineWidth = size * 0.06;
  ctx.strokeStyle = 'rgba(120, 0, 40, 0.45)';
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x - size * 0.22, y - size * 0.18, size * 0.12, size * 0.07, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.fill();
}

function drawFlower(ctx, x, y, r, color, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = rg(ctx,0,0,0,r,[[0,'#d83e63'],[0.48,color],[1,'#fff7ed']]);
  ctx.strokeStyle = 'rgba(120, 40, 80, 0.18)';
  ctx.lineWidth = r * 0.06;
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.5, r * 0.36, a, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = rg(ctx, 0, 0, 0, r * 0.3, [[0, '#fff3a6'], [1, '#ffb800']]);
  ctx.fill();
  ctx.restore();
}

function drawLeaf(ctx, x, y, len, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(-len / 2, 0);
  ctx.quadraticCurveTo(0, -len * 0.45, len / 2, 0);
  ctx.quadraticCurveTo(0, len * 0.45, -len / 2, 0);
  ctx.fillStyle = lg(ctx, -len / 2, 0, len / 2, 0, [[0, '#4fbf6a'], [1, '#2e8b4a']]);
  ctx.fill();
  ctx.restore();
}

/* ---------- Efek ---------- */

// Jalur aksesori dalam satuan wajah. Simpan geometri yang dipakai tiap frame.
const paths = new Map();
function detail(ctx, data, fill, stroke, width = 0.012) {
  if (!paths.has(data)) paths.set(data, new Path2D(data));
  const path = paths.get(data);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(path);
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke(path);
  }
}

function fitHead(ctx, p, offset) {
  const width = headWidth(p);
  const middle = (p.edgeL.x + p.edgeR.x)/2;
  ctx.translate((p.fore.x + middle)/2, p.fore.y + offset);
  ctx.scale(width / 1.6, Math.max(0.8, Math.min(1.2, (p.chin.y-p.fore.y)/1.9)));
}

function cheekPair(ctx, p, paint) {
  for (const [side, cheek, edge] of [[-1,p.cheekL,p.edgeL],[1,p.cheekR,p.edgeR]]) {
    ctx.save();
    ctx.translate(cheek.x, cheek.y-0.06);
    const width = Math.max(0.48, Math.min(1.1, (edge.x-p.nose.x)*side/0.8));
    ctx.scale(width*side, 1);
    paint();
    ctx.restore();
  }
}

const DRAW = {
  ninja(ctx, p) {
    fitHead(ctx, p, 0.055);
    ctx.scale(1.13, 1.06);
    const cloth = lg(ctx,0,-0.2,0,0.22,[[0,'#0b1226'],[0.35,'#425583'],[0.7,'#1a2949'],[1,'#070c19']]);
    detail(ctx,'M-.84 -.13 Q0 -.29 .84 -.13 L.8 .21 Q0 .11 -.8 .21Z',cloth,'#101626');
    detail(ctx,'M-.8 .21 Q0 .11 .8 .21 L.79 .27 Q0 .15 -.79 .27Z','#351c2550');
    detail(ctx,'M-.83 .05 L-.37 -.05 -.82 .11 M.83 .01 L.33 .09 .82 .11','#060c2855');
    const metal = lg(ctx,-0.45,-0.15,0.45,0.12,[[0,'#55617a'],[0.22,'#e5f5ff'],[0.41,'#899ab2'],[0.68,'#faffff'],[1,'#63718a']]);
    detail(ctx,'M-.45 -.138 Q0 -.2 .45 -.138 Q.5 -.13 .49 .09 Q.49 .145 .43 .14 Q0 .105 -.43 .14 Q-.49 .145 -.49 .09 Q-.5 -.13 -.45 -.138Z',metal,'#091325',0.02);
    detail(ctx,'M-.42 -.124 Q0 -.18 .42 -.124',null,'#ffffffcf');
    for (const x of [-0.411, 0.411]) for (const y of [-0.08,0,0.08]) {
      ctx.beginPath();
      ctx.arc(x,y,0.023,0,Math.PI*2);
      ctx.fillStyle = rg(ctx,x,y,0,0.023,[[0,'#fff'],[1,'#283147']],x-0.01,y-0.01);
      ctx.fill();
    }
    detail(ctx,'M.135 -.12 L.073 -.072 C-.044 -.15 -.098 -.042 -.146 .073 L.03 .083 C.16 .08 .133 -.093 .024 -.06 C-.048 -.039 -.01 .063 .031 .026 Q.063 .015 .034 -.015',null,'#1c263b',0.023);
  },

  straw(ctx, p) {
    fitHead(ctx, p, -0.095);
    ctx.scale(1.16, 1.24);
    const weave = lg(ctx,-0.83,0,0.86,0,[[0,'#924310'],[0.2,'#e1a044'],[0.4,'#ffe596'],[0.76,'#e4a33f'],[1,'#723011']]);
    detail(ctx,'M-.82 0 C-.82 -1.01 .82 -1.01 .82 0Z',weave,'#733713',0.017);
    ctx.save();
    ctx.strokeStyle = '#99500966';
    ctx.lineWidth = 0.014;
    ctx.setLineDash([0.034,0.024]);
    for (let i = 0; i < 8; i++) {
      const y = -0.68 + i*0.061;
      const w = 0.79*Math.sqrt(1-(y/0.76)**2);
      ctx.beginPath();
      ctx.moveTo(-w,y);
      ctx.quadraticCurveTo(0,y-0.084,w,y);
      ctx.stroke();
    }
    ctx.restore();
    detail(ctx,'M-.771 -.284 Q0 -.18 .771 -.284 L.82 -.01 Q0 .18 -.82 -.01Z',
      lg(ctx,-0.78,0,0.8,0,[[0,'#6c1013'],[0.32,'#ff5141'],[0.65,'#dc2620'],[1,'#6e1011']]),'#9a2b16');
    detail(ctx,'M-.76 -.265 Q0 -.163 .76 -.265',null,'#ff9b6a');
    detail(ctx,'M-.78 .1 Q0 .23 .78 .1 L.72 .28 Q0 .19 -.72 .28Z','#57231252');
    detail(ctx,'M-.79 -.061 C-2 .018 -1.46 .216 0 .18 C1.46 .216 2 .018 .79 -.061 Q0 .13 -.79 -.061Z',weave,'#703210',0.023);
    detail(ctx,'M-1.26 .052 Q0 .255 1.26 .052',null,'#fff2b9',0.023);
    detail(ctx,'M-1.25 .096 Q0 .21 1.25 .096',null,'#a35720');
  },

  whiskers(ctx, p) {
    cheekPair(ctx,p,()=>{
      ctx.globalCompositeOperation = 'multiply';
      for (let i = -1; i <= 1; i++) {
        ctx.save();
        ctx.translate(-0.135, i*0.065);
        ctx.rotate(i*0.19-0.1);
        detail(ctx,'M0 0 Q.2 -.046 .375 -.026 Q.18 .025 0 0Z','#462325d9');
        ctx.restore();
      }
    });
  },

  sakura(ctx, p) {
    for (const [edge,side] of [[p.edgeL,-1],[p.edgeR,1]]) {
      const x = edge.x - side*0.05;
      const y = p.fore.y*0.55;
      drawLeaf(ctx,x+side*0.08,y-0.15,0.25,-side*0.92);
      drawFlower(ctx,x-side*0.13,y-0.17,0.11,'#ffb7ce',0.45);
      drawFlower(ctx,x,y,0.18,'#ee598a',0.25);
      for (let i = 0; i < 3; i++) {
        const cy = y+0.2+i*0.063;
        ctx.beginPath();
        ctx.arc(x,cy,0.031,0,Math.PI*2);
        ctx.fillStyle = rg(ctx,x,cy,0,0.031,[[0,'white'],[1,'#c88654']],x-0.01,cy-0.01);
        ctx.fill();
      }
    }
  },

  lightning(ctx,p) {
    cheekPair(ctx,p,()=>{
      const gold = lg(ctx,0,-0.16,0,0.16,[[0,'#fff5a0'],[0.4,'#ffab0a'],[0.5,'#fffdd5'],[1,'#ed7100']]);
      detail(ctx,'M0 -.16 L-.11 .03 -.02 .03 -.07 .18 .11 -.04 .03 -.04 .09 -.16Z',gold,'#ac5816',0.014);
      detail(ctx,'M0 -.16 L-.11 .03 -.02 .03',null,'#fffbc1');
      sparklePath(ctx,0.12,-0.13,0.054);
      ctx.fillStyle = '#fff';
      ctx.fill();
    });
  },

  pirate(ctx,p) {
    const eye = p.eyeL;
    ctx.beginPath();
    ctx.moveTo(p.edgeL.x,0.095);
    ctx.lineTo(eye.x,eye.y);
    ctx.lineTo(p.edgeR.x,p.fore.y+0.08);
    ctx.strokeStyle = '#201926';
    ctx.lineWidth = 0.075;
    ctx.stroke();
    ctx.strokeStyle = '#645163';
    ctx.lineWidth = 0.014;
    ctx.stroke();
    ctx.translate(eye.x,eye.y);
    ctx.rotate(-0.17);
    const leather = rg(ctx,0,0,0,0.34,[[0,'#635363'],[0.55,'#312639'],[1,'#0c0913']],-0.12,-0.15);
    const patch = 'M-.29 -.12 Q-.29 -.21 0 -.21 Q.29 -.21 .29 -.12 Q.28 .24 0 .24 Q-.28 .24 -.29 -.12Z';
    detail(ctx,patch,leather,'#18131e',0.034);
    ctx.scale(0.89,0.88);
    ctx.setLineDash([0.022,0.018]);
    detail(ctx,patch,null,'#d3ae73');
    ctx.setLineDash([]);
    detail(ctx,'M.07 -.14 A.16 .16 0 1 0 .14 .08 A.14 .14 0 0 1 .07 -.14Z','#ffcb67');
    sparklePath(ctx,0.085,-0.04,0.082);
    ctx.fillStyle = '#fff3bd';
    ctx.fill();
  },

  popstar(ctx, p) {
    ctx.lineWidth = 0.04;
    ctx.strokeStyle = '#ffcd46';
    ctx.beginPath();
    ctx.moveTo(p.eyeL.x, 0);
    ctx.quadraticCurveTo(0, -0.08, p.eyeR.x, 0);
    ctx.stroke();
    for (const eye of [p.eyeL, p.eyeR]) {
      const {x, y} = eye;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = Math.PI * (i / 5 - 0.5);
        const r = i % 2 ? 0.18 : 0.315;
        ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
      }
      ctx.closePath();
      ctx.fillStyle = lg(ctx,x,y-0.25,x,y+0.25,[[0,'#4c1383'],[0.46,'#d92bd5ce'],[1,'#ff98bd']]);
      ctx.fill();
      ctx.strokeStyle = lg(ctx,x,y-0.25,x,y+0.25,[[0,'#ffbd25'],[0.45,'#fffccc'],[1,'#ffaf02']]);
      ctx.stroke();
      sparklePath(ctx,x-0.09,y-0.075,0.074);
      ctx.fillStyle = '#fff';
      ctx.fill();
    }
  },

  moonlight(ctx, p, t) {
    const y = p.fore.y - 0.12;
    ctx.fillStyle = lg(ctx,-0.2,y-0.2,0.16,y+0.2,[[0,'#b1bfff'],[0.5,'#fff'],[1,'#9c9cde']]);
    ctx.beginPath();
    ctx.arc(0,y,0.215,-Math.PI/2,0.25*Math.PI,true);
    ctx.bezierCurveTo(-0.065,y+0.15,-0.1,y-0.11,0,y-0.215);
    ctx.fill();
    for(let i = 0; i < 8; i++) {
      const a = i * 0.83;
      sparklePath(ctx, Math.cos(a)*0.48, y + Math.sin(a)*0.29, 0.065+0.028*Math.sin(t/310+i));
      ctx.fillStyle = i%2 ? '#fff' : '#d6dafa';
      ctx.fill();
    }
  },

  pearls(ctx, p) {
    for (const [side, pt] of [[-1,p.edgeL],[1,p.edgeR]]) {
      for (let i=0;i<5;i++) {
        const r = i === 4 ? 0.09 : 0.04;
        const x = pt.x + side * 0.04, y = pt.y + 0.24 + i*0.09;
        ctx.fillStyle = rg(ctx,x,y,0,r,[[0,'#fff'],[0.5,'#fff6fc'],[0.88,'#ac94bd'],[1,'#f7cf80']],x-r*0.4,y-r*0.4);
        ctx.beginPath();
        ctx.arc(x,y,r,0,Math.PI*2);
        ctx.fill();
      }
    }
  },

  darling(ctx,p) {
    for (const c of [p.cheekL,p.cheekR]) {
      ctx.fillStyle = rg(ctx,c.x,c.y,0,0.24,[[0,'#ff6389be'],[1,'#ff549200']]);
      ctx.fillRect(c.x-0.24,c.y-0.24,0.48,0.48);
      drawHeart(ctx,c.x,c.y,0.19);
    }
  },

  daisies(ctx,p) {
    for (const side of [-1,1]) {
      const x = side * headWidth(p)*0.42;
      const y = p.fore.y * 0.74;
      drawFlower(ctx,x,y,0.19,'#fffdf3',0.15);
      drawFlower(ctx,x+side*0.125,y+0.19,0.11,'#ffb3cf',0.6);
      drawFlower(ctx,x-side*0.19,y-0.11,0.095,'#fff5ac',0.32);
    }
  },

  neoncat(ctx,p) {
    for(const side of [-1,1]) {
      ctx.save();
      ctx.scale(side,1);
      ctx.translate(headWidth(p)*0.39,p.fore.y+0.07);
      ctx.beginPath();
      ctx.moveTo(-0.27,-0.12);
      ctx.quadraticCurveTo(0.19,-0.68,0.23,-0.49);
      ctx.quadraticCurveTo(0.32,-0.22,0.17,0.14);
      ctx.fillStyle = '#620c8666';
      ctx.fill();
      for (const [width,color] of [[0.088,'#b512ed88'],[0.045,'#ff5bdd'],[0.016,'#fff']]) {
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
      ctx.restore();
      const c = side < 0 ? p.cheekL : p.cheekR;
      for(let i=-1;i<=1;i++) {
        ctx.beginPath();
        ctx.moveTo(c.x,c.y+i*0.04);
        ctx.lineTo(c.x+side*0.32,c.y+i*0.12);
        ctx.lineWidth = 0.019;
        ctx.strokeStyle = '#ffe6fc';
        ctx.stroke();
      }
    }
    drawHeart(ctx,p.nose.x,p.nose.y,0.17);
  },

  headphones(ctx, p) {
    const rx = headWidth(p) * 0.55;
    const top = p.fore.y - 0.27;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, Math.abs(top), 0, Math.PI, Math.PI * 2);
    ctx.lineWidth = 0.13;
    ctx.strokeStyle = '#14171c';
    ctx.stroke();
    ctx.lineWidth = 0.032;
    ctx.strokeStyle = '#91f6bd';
    ctx.stroke();
    for (const side of [-1, 1]) {
      const x = rx * side;
      rrect(ctx, x - 0.15, -0.16, 0.3, 0.57, 0.13);
      ctx.fillStyle = lg(ctx, x - 0.15, 0, x + 0.15, 0, [[0, '#141724'], [0.5, '#516075'], [1, '#0a0c12']]);
      ctx.fill();
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = '#61ff96';
        ctx.fillRect(x - 0.072 + i * 0.054, 0.06 - (i % 2) * 0.05, 0.032, 0.13 + (i % 2) * 0.1);
      }
    }
  },

  visor(ctx, p) {
    const x = p.eyeL.x - 0.34;
    const w = p.eyeR.x - p.eyeL.x + 0.68;
    rrect(ctx, x, -0.17, w, 0.34, 0.14);
    ctx.fillStyle = lg(ctx, x, 0, x + w, 0, [[0, '#382067'], [0.22, '#ff66c1ba'], [0.5, '#311d50ba'], [0.8, '#42eaffbc'], [1, '#28214d']]);
    ctx.fill();
    ctx.strokeStyle = '#c3fcff';
    ctx.lineWidth = 0.027;
    ctx.stroke();
    for (const eye of [p.eyeL, p.eyeR]) {
      ctx.fillStyle = '#adffff';
      ctx.fillRect(eye.x - 0.15, -0.024, 0.3, 0.038);
    }
  },

  butterflies(ctx, p) {
    for (const [side, c] of [[-1, p.cheekL], [1, p.cheekR]]) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(side * 0.28);
      for (const dir of [-1, 1]) {
        for (const top of [true, false]) {
          ctx.beginPath();
          ctx.ellipse(dir * 0.072, top ? -0.053 : 0.049, top ? 0.098 : 0.071, 0.05, dir * (top ? -0.68 : 0.47), 0, 2 * Math.PI);
          ctx.fillStyle = top ? '#cea2fc' : '#ffa7d7';
          ctx.fill();
          ctx.strokeStyle = '#fff3ff';
          ctx.lineWidth = 0.013;
          ctx.stroke();
        }
      }
      ctx.fillStyle = '#6d428b';
      ctx.fillRect(-0.012, -0.067, 0.024, 0.136);
      ctx.restore();
    }
  },

  pixel_shades(ctx, p) {
    const size = 0.053;
    ctx.fillStyle = '#101018';
    ctx.fillRect(p.edgeL.x, -0.12, p.edgeR.x - p.edgeL.x, size);
    for (const eye of [p.eyeL, p.eyeR]) {
      const rows = ['1111111111', '1121211111', '0112121110', '0111212110', '0011111100'];
      rows.forEach((row, j) => [...row].forEach((bit, i) => {
        if (bit === '0') return;
        ctx.fillStyle = bit === '2' ? '#fff' : '#101018';
        ctx.fillRect(eye.x + (i - 5) * size, -0.12 + j * size, size + 0.004, size + 0.004);
      }));
    }
  },

  sentinel(ctx, p) {
    for (const side of [-1, 1]) {
      const eye = side < 0 ? p.eyeL : p.eyeR;
      ctx.save();
      ctx.translate(eye.x, eye.y);
      ctx.scale(side, 1);
      ctx.beginPath();
      ctx.moveTo(-0.34, -0.16);
      ctx.lineTo(0.06, -0.24);
      ctx.lineTo(0.39, -0.4);
      ctx.lineTo(0.31, 0.11);
      ctx.lineTo(0.04, 0.25);
      ctx.lineTo(-0.34, 0.08);
      ctx.closePath();
      ctx.moveTo(0.214, 0);
      ctx.ellipse(0, 0, 0.214, 0.104, -0.12, 0, Math.PI * 2);
      ctx.fillStyle = lg(ctx, 0, -0.3, 0, 0.26, [[0, '#101a12'], [0.52, '#438257'], [1, '#0b211c']]);
      ctx.fill('evenodd');
      ctx.lineWidth = 0.02;
      ctx.strokeStyle = '#d1efaf';
      ctx.stroke();
      ctx.restore();
    }
  },

  stardust(ctx, p) {
    for (const c of [p.cheekL, p.cheekR]) {
      for (let i = 0; i < 17; i++) {
        const x = c.x + (hash(i) - 0.5) * 0.48;
        const y = c.y + (hash(i + 20) - 0.5) * 0.22;
        sparklePath(ctx, x, y, i % 4 ? 0.016 : 0.047);
        ctx.fillStyle = i % 2 ? '#ffe784' : '#fff';
        ctx.fill();
      }
    }
  },

  cherry(ctx, p) {
    const x = p.edgeR.x * 0.72;
    const y = p.fore.y + 0.05;
    for (const dir of [-1, 1]) {
      const cx = x + 0.105 * dir;
      ctx.beginPath();
      ctx.moveTo(x + 0.035, y - 0.25);
      ctx.quadraticCurveTo(x, y - 0.09, cx, y);
      ctx.lineWidth = 0.024;
      ctx.strokeStyle = '#345737';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, y, 0.114, 0, Math.PI * 2);
      ctx.fillStyle = rg(ctx, cx, y, 0, 0.125, [[0, '#ff99a0'], [0.3, '#ed2545'], [1, '#8e0426']], cx - 0.04, y - 0.05);
      ctx.fill();
    }
    drawLeaf(ctx, x + 0.03, y - 0.25, 0.24, 0.45);
  },


  crown(ctx, p) {
    const W = headWidth(p) * 0.82;
    const H = W * 0.5;
    const base = p.fore.y - 0.08;
    ctx.save();
    ctx.translate(p.fore.x, base);
    const tips = [[-W / 2 - W * 0.05, -H], [0, -H * 1.15], [W / 2 + W * 0.05, -H]];
    ctx.beginPath();
    ctx.moveTo(-W / 2, 0);
    ctx.lineTo(...tips[0]);
    ctx.lineTo(-W * 0.24, -H * 0.48);
    ctx.lineTo(...tips[1]);
    ctx.lineTo(W * 0.24, -H * 0.48);
    ctx.lineTo(...tips[2]);
    ctx.lineTo(W / 2, 0);
    ctx.closePath();
    ctx.fillStyle = lg(ctx, 0, -H * 1.15, 0, 0, [[0, '#fff7b8'], [0.45, '#ffd23f'], [1, '#d08600']]);
    ctx.fill();
    ctx.lineWidth = 0.035;
    ctx.strokeStyle = '#8f5400';
    ctx.stroke();
    // pita bawah mahkota
    ctx.beginPath();
    ctx.rect(-W / 2, -H * 0.24, W, H * 0.24);
    ctx.fillStyle = lg(ctx, 0, -H * 0.24, 0, 0, [[0, '#ffe680'], [1, '#e09a00']]);
    ctx.fill();
    ctx.stroke();
    // permata
    [['#ff3b6b', -W * 0.3], ['#38b6ff', 0], ['#2fe39a', W * 0.3]].forEach(([color, x]) => {
      ctx.beginPath();
      ctx.arc(x, -H * 0.12, H * 0.085, 0, Math.PI * 2);
      ctx.fillStyle = rg(ctx, x, -H * 0.12, 0, H * 0.085, [[0, '#ffffff'], [0.35, color], [1, color]], x - H * 0.03, -H * 0.15);
      ctx.fill();
      ctx.lineWidth = 0.015;
      ctx.stroke();
    });
    tips.forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 0.055, 0, Math.PI * 2);
      ctx.fillStyle = rg(ctx, x, y, 0, 0.055, [[0, '#ffffff'], [1, '#ffd84d']], x - 0.02, y - 0.02);
      ctx.fill();
      ctx.lineWidth = 0.02;
      ctx.stroke();
    });
    ctx.restore();
  },

  flower_crown(ctx, p) {
    const cx = p.fore.x;
    const cy = p.fore.y + 0.42;
    const rx = headWidth(p) * 0.56;
    const ry = 0.66;
    const N = 9;
    const colors = ['#ff8fb8', '#ffffff', '#ffc2d9', '#c9a7ff', '#ffb38a'];
    for (let i = 0; i <= N; i++) {
      const a = Math.PI + (i / N) * Math.PI;
      drawLeaf(ctx, cx + rx * Math.cos(a), cy + ry * Math.sin(a), 0.2, a + Math.PI / 2 + (i % 2 ? 0.5 : -0.5));
    }
    for (let i = 0; i < N; i++) {
      const a = Math.PI + ((i + 0.5) / N) * Math.PI;
      const r = i % 2 ? 0.12 : 0.16;
      drawFlower(ctx, cx + rx * Math.cos(a), cy + ry * Math.sin(a), r, colors[i % colors.length], i * 0.7);
    }
  },

  cat(ctx, p) {
    const hw = headWidth(p);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * hw * 0.3, p.fore.y + 0.06);
      ctx.rotate(side * 0.32);
      ctx.beginPath();
      ctx.moveTo(-0.27, 0);
      ctx.quadraticCurveTo(-0.2, -0.42, 0, -0.68);
      ctx.quadraticCurveTo(0.2, -0.42, 0.27, 0);
      ctx.closePath();
      ctx.fillStyle = lg(ctx, 0, -0.68, 0, 0, [[0, '#52445a'], [1, '#2f2533']]);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-0.15, -0.04);
      ctx.quadraticCurveTo(-0.1, -0.32, 0, -0.5);
      ctx.quadraticCurveTo(0.1, -0.32, 0.15, -0.04);
      ctx.closePath();
      ctx.fillStyle = lg(ctx, 0, -0.5, 0, 0, [[0, '#ffc2dc'], [1, '#ff8cbc']]);
      ctx.fill();
      ctx.restore();
    }
    const { x, y } = p.nose;
    ctx.beginPath();
    ctx.moveTo(x - 0.09, y - 0.03);
    ctx.quadraticCurveTo(x, y - 0.07, x + 0.09, y - 0.03);
    ctx.quadraticCurveTo(x + 0.02, y + 0.07, x, y + 0.07);
    ctx.quadraticCurveTo(x - 0.02, y + 0.07, x - 0.09, y - 0.03);
    ctx.fillStyle = '#ff7fb0';
    ctx.fill();
    ctx.lineWidth = 0.018;
    ctx.strokeStyle = '#3a2d3f';
    ctx.stroke();
    ctx.lineWidth = 0.016;
    for (const side of [-1, 1]) {
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(x + side * 0.2, y + 0.1 + k * 0.05);
        ctx.quadraticCurveTo(x + side * 0.45, y + 0.06 + k * 0.08, x + side * 0.72, y + 0.04 + k * 0.15);
        ctx.stroke();
      }
    }
  },

  bunny(ctx, p) {
    const hw = headWidth(p);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * hw * 0.2, p.fore.y);
      ctx.rotate(side * 0.16);
      ctx.beginPath();
      ctx.ellipse(0, -0.62, 0.19, 0.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = lg(ctx, 0, -1.2, 0, 0, [[0, '#ffffff'], [1, '#f3e6ee']]);
      ctx.fill();
      ctx.lineWidth = 0.02;
      ctx.strokeStyle = '#d9b6c8';
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, -0.6, 0.09, 0.45, 0, 0, Math.PI * 2);
      ctx.fillStyle = lg(ctx, 0, -1.05, 0, -0.15, [[0, '#ffd1e3'], [1, '#ff9cc4']]);
      ctx.fill();
      ctx.restore();
    }
    const { x, y } = p.nose;
    ctx.beginPath();
    ctx.ellipse(x, y, 0.07, 0.05, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ff8fbf';
    ctx.fill();
    for (const side of [-1, 1]) {
      const c = side < 0 ? p.cheekL : p.cheekR;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 0.2, 0, Math.PI * 2);
      ctx.fillStyle = rg(ctx, c.x, c.y, 0, 0.2, [[0, 'rgba(255, 120, 170, 0.45)'], [1, 'rgba(255, 120, 170, 0)']]);
      ctx.fill();
    }
  },

  dog(ctx, p) {
    for (const side of [-1, 1]) {
      const e = side < 0 ? p.edgeL : p.edgeR;
      ctx.save();
      ctx.translate(e.x - side * 0.08, p.fore.y + 0.12);
      ctx.scale(side, 1);
      ctx.rotate(-0.2);
      ctx.beginPath();
      ctx.moveTo(-0.1, 0);
      ctx.bezierCurveTo(0.3, -0.12, 0.42, 0.55, 0.22, 0.85);
      ctx.bezierCurveTo(0.1, 1.0, -0.12, 0.85, -0.12, 0.5);
      ctx.bezierCurveTo(-0.12, 0.25, -0.18, 0.08, -0.1, 0);
      ctx.closePath();
      ctx.fillStyle = lg(ctx, 0, 0, 0, 0.95, [[0, '#b07546'], [1, '#6b3f1f']]);
      ctx.fill();
      ctx.lineWidth = 0.02;
      ctx.strokeStyle = '#4a2a12';
      ctx.stroke();
      ctx.restore();
    }
    const { x, y } = p.nose;
    ctx.beginPath();
    ctx.ellipse(x, y + 0.01, 0.16, 0.11, 0, 0, Math.PI * 2);
    ctx.fillStyle = rg(ctx, x, y, 0, 0.17, [[0, '#4d4d4d'], [1, '#0d0d0d']], x - 0.04, y - 0.04);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x - 0.05, y - 0.03, 0.045, 0.025, -0.3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.fill();
  },

  bow(ctx, p) {
    const hw = headWidth(p);
    ctx.save();
    ctx.translate(hw * 0.3, p.fore.y - 0.02);
    ctx.rotate(0.35);
    const fill = lg(ctx, 0, -0.3, 0, 0.3, [[0, '#ffa3cb'], [1, '#e83f7f']]);
    ctx.lineWidth = 0.022;
    ctx.strokeStyle = '#a8255a';
    // ekor pita
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, 0.02);
      ctx.lineTo(side * 0.2, 0.36);
      ctx.lineTo(side * 0.1, 0.32);
      ctx.lineTo(side * 0.06, 0.4);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.stroke();
    }
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(side * 0.22, -0.3, side * 0.52, -0.18, side * 0.48, 0.02);
      ctx.bezierCurveTo(side * 0.46, 0.22, side * 0.2, 0.18, 0, 0);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(side * 0.08, -0.02);
      ctx.quadraticCurveTo(side * 0.25, -0.12, side * 0.36, -0.06);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.stroke();
      ctx.strokeStyle = '#a8255a';
    }
    rrect(ctx, -0.08, -0.08, 0.16, 0.16, 0.05);
    ctx.fillStyle = '#ff6fa6';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  },

  hat(ctx, p) {
    const W = headWidth(p) * 0.72;
    const y0 = p.fore.y + 0.02;
    const H = 0.95;
    ctx.save();
    ctx.translate(p.fore.x, y0);
    ctx.beginPath();
    ctx.moveTo(-W / 2, 0);
    ctx.lineTo(-W * 0.46, -H);
    ctx.lineTo(W * 0.46, -H);
    ctx.lineTo(W / 2, 0);
    ctx.closePath();
    ctx.fillStyle = lg(ctx, -W / 2, 0, W / 2, 0, [[0, '#14111a'], [0.35, '#3a3446'], [1, '#14111a']]);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -H, W * 0.46, 0.08, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#2b2634';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-W * 0.495, -0.08);
    ctx.lineTo(-W * 0.48, -0.28);
    ctx.lineTo(W * 0.48, -0.28);
    ctx.lineTo(W * 0.495, -0.08);
    ctx.closePath();
    ctx.fillStyle = lg(ctx, 0, -0.28, 0, -0.08, [[0, '#ff6fa6'], [1, '#d6336c']]);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 0, W * 0.85, 0.12, 0, 0, Math.PI * 2);
    ctx.fillStyle = lg(ctx, 0, -0.12, 0, 0.12, [[0, '#3a3446'], [1, '#0e0c12']]);
    ctx.fill();
    ctx.restore();
  },

  party(ctx, p, t) {
    const hw = headWidth(p);
    ctx.save();
    ctx.translate(hw * 0.12, p.fore.y + 0.02);
    ctx.rotate(0.22);
    ctx.beginPath();
    ctx.moveTo(-0.38, 0);
    ctx.lineTo(0, -1.15);
    ctx.lineTo(0.38, 0);
    ctx.quadraticCurveTo(0, 0.1, -0.38, 0);
    ctx.closePath();
    ctx.fillStyle = lg(ctx, -0.4, 0, 0.4, -1.1, [[0, '#7b5cff'], [1, '#ff5ca8']]);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = '#ffd84d';
    ctx.lineWidth = 0.07;
    for (let k = -4; k <= 4; k++) {
      ctx.beginPath();
      ctx.moveTo(-0.6, k * 0.26 - 0.3);
      ctx.lineTo(0.6, k * 0.26 - 0.6);
      ctx.stroke();
    }
    ctx.restore();
    ctx.lineWidth = 0.02;
    ctx.strokeStyle = 'rgba(60, 20, 90, 0.5)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -1.17, 0.12, 0, Math.PI * 2);
    ctx.fillStyle = rg(ctx, 0, -1.17, 0, 0.12, [[0, '#fff6c4'], [1, '#ffc400']], -0.04, -1.21);
    ctx.fill();
    ctx.restore();
    // konfeti
    const colors = ['#ff5ca8', '#ffd84d', '#4dd2ff', '#7b5cff', '#5cffa1'];
    for (let i = 0; i < 12; i++) {
      const phase = (t * 0.00025 + hash(i)) % 1;
      const x = (hash(i + 7) - 0.5) * hw * 1.7 + Math.sin(t * 0.002 + i) * 0.05;
      const y = p.fore.y - 1.3 + phase * 1.2;
      ctx.save();
      ctx.globalAlpha *= Math.sin(phase * Math.PI);
      ctx.translate(x, y);
      ctx.rotate(t * 0.003 + i);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(-0.03, -0.015, 0.06, 0.03);
      ctx.restore();
    }
  },

  halo(ctx, p, t, s) {
    const y = p.fore.y - 0.42 + Math.sin(t / 420) * 0.03;
    const rx = headWidth(p) * 0.42;
    ctx.save();
    ctx.shadowColor = 'rgba(255, 214, 90, 0.95)';
    ctx.shadowBlur = 0.22 * s;
    ctx.lineWidth = 0.085;
    ctx.strokeStyle = lg(ctx, -rx, y, rx, y, [[0, '#ffe58a'], [0.5, '#fff8d6'], [1, '#ffcf3f']]);
    ctx.beginPath();
    ctx.ellipse(p.fore.x, y, rx, 0.15, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  },

  devil(ctx, p) {
    const hw = headWidth(p);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * hw * 0.26, p.fore.y + 0.06);
      ctx.scale(side, 1);
      ctx.beginPath();
      ctx.moveTo(-0.13, 0);
      ctx.quadraticCurveTo(-0.12, -0.38, 0.24, -0.62);
      ctx.quadraticCurveTo(0.06, -0.3, 0.14, 0);
      ctx.closePath();
      ctx.fillStyle = lg(ctx, 0, -0.62, 0, 0, [[0, '#ff7676'], [0.5, '#d4141f'], [1, '#7a0010']]);
      ctx.fill();
      ctx.lineWidth = 0.02;
      ctx.strokeStyle = '#4d000a';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-0.06, -0.08);
      ctx.quadraticCurveTo(-0.05, -0.3, 0.12, -0.46);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.stroke();
      ctx.restore();
    }
  },

  sunglasses(ctx, p) {
    const lw = 0.52;
    const lh = 0.36;
    const cy = (p.eyeL.y + p.eyeR.y) / 2 + 0.02;
    ctx.lineWidth = 0.055;
    ctx.strokeStyle = '#111014';
    // gagang
    ctx.beginPath();
    ctx.moveTo(p.eyeL.x - lw / 2, cy - 0.08);
    ctx.lineTo(p.edgeL.x + 0.02, cy - 0.06);
    ctx.moveTo(p.eyeR.x + lw / 2, cy - 0.08);
    ctx.lineTo(p.edgeR.x - 0.02, cy - 0.06);
    ctx.stroke();
    // jembatan
    ctx.beginPath();
    ctx.moveTo(p.eyeL.x + lw / 2 - 0.02, cy - 0.06);
    ctx.quadraticCurveTo((p.eyeL.x + p.eyeR.x) / 2, cy - 0.15, p.eyeR.x - lw / 2 + 0.02, cy - 0.06);
    ctx.stroke();
    for (const e of [p.eyeL, p.eyeR]) {
      const x = e.x - lw / 2;
      const y = cy - lh / 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + lw, y);
      ctx.quadraticCurveTo(x + lw, y + lh, x + lw * 0.62, y + lh);
      ctx.lineTo(x + lw * 0.38, y + lh);
      ctx.quadraticCurveTo(x, y + lh, x, y);
      ctx.closePath();
      ctx.fillStyle = lg(ctx, 0, y, 0, y + lh, [[0, 'rgba(18, 16, 28, 0.96)'], [1, 'rgba(70, 40, 90, 0.92)']]);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.moveTo(x + lw * 0.15, y);
      ctx.lineTo(x + lw * 0.38, y);
      ctx.lineTo(x + lw * 0.05, y + lh);
      ctx.lineTo(x - lw * 0.18, y + lh);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  },

  heart_glasses(ctx, p) {
    const size = 0.58;
    const cy = (p.eyeL.y + p.eyeR.y) / 2 + 0.03;
    ctx.lineWidth = 0.05;
    ctx.strokeStyle = '#ff2d78';
    ctx.beginPath();
    ctx.moveTo(p.eyeL.x + size * 0.38, cy - 0.06);
    ctx.quadraticCurveTo((p.eyeL.x + p.eyeR.x) / 2, cy - 0.14, p.eyeR.x - size * 0.38, cy - 0.06);
    ctx.moveTo(p.eyeL.x - size * 0.55, cy - 0.06);
    ctx.lineTo(p.edgeL.x + 0.02, cy - 0.05);
    ctx.moveTo(p.eyeR.x + size * 0.55, cy - 0.06);
    ctx.lineTo(p.edgeR.x - 0.02, cy - 0.05);
    ctx.stroke();
    for (const e of [p.eyeL, p.eyeR]) {
      heartPath(ctx, e.x, cy, size);
      ctx.fillStyle = 'rgba(255, 90, 150, 0.5)';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(e.x - size * 0.2, cy - size * 0.18, size * 0.08, size * 0.045, -0.6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.fill();
    }
  },

  heart_eyes(ctx, p, t) {
    const pulse = 1 + Math.sin(t / 170) * 0.09;
    for (const e of [p.eyeL, p.eyeR]) drawHeart(ctx, e.x, e.y + 0.02, 0.44 * pulse);
    const hw = headWidth(p);
    for (let i = 0; i < 5; i++) {
      const phase = (t * 0.0003 + hash(i)) % 1;
      const x = (hash(i + 3) - 0.5) * hw * 1.6 + Math.sin(t * 0.002 + i * 2) * 0.06;
      const y = p.fore.y + 0.2 - phase * 1.1;
      ctx.save();
      ctx.globalAlpha *= Math.sin(phase * Math.PI) * 0.9;
      drawHeart(ctx, x, y, 0.16 + hash(i + 11) * 0.1);
      ctx.restore();
    }
  },

  blush(ctx, p) {
    for (const c of [p.cheekL, p.cheekR]) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, 0.28, 0, Math.PI * 2);
      ctx.fillStyle = rg(ctx, c.x, c.y, 0, 0.28, [[0, 'rgba(255, 92, 140, 0.55)'], [0.6, 'rgba(255, 120, 160, 0.25)'], [1, 'rgba(255, 120, 160, 0)']]);
      ctx.fill();
      ctx.lineWidth = 0.022;
      ctx.strokeStyle = 'rgba(255, 70, 120, 0.7)';
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(c.x + k * 0.08 + 0.03, c.y - 0.05);
        ctx.lineTo(c.x + k * 0.08 - 0.02, c.y + 0.05);
        ctx.stroke();
      }
    }
  },

  clown(ctx, p) {
    const { x, y } = p.nose;
    ctx.beginPath();
    ctx.arc(x, y, 0.2, 0, Math.PI * 2);
    ctx.fillStyle = rg(ctx, x, y, 0.01, 0.2, [[0, '#ff9a9a'], [0.35, '#f01818'], [1, '#8a0000']], x - 0.06, y - 0.07);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x - 0.07, y - 0.08, 0.05, 0.03, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.fill();
  },

  mustache(ctx, p) {
    const x = p.lipTop.x;
    const y = p.noseBottom.y * 0.45 + p.lipTop.y * 0.55;
    const W = Math.max(0.55, (p.mouthR.x - p.mouthL.x) * 1.3);
    const k = W / 0.94;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(side * k, k);
      ctx.beginPath();
      ctx.moveTo(0, -0.04);
      ctx.bezierCurveTo(0.1, -0.12, 0.25, -0.1, 0.33, -0.02);
      ctx.bezierCurveTo(0.38, 0.03, 0.45, 0.0, 0.47, -0.08);
      ctx.bezierCurveTo(0.5, 0.06, 0.38, 0.13, 0.26, 0.08);
      ctx.bezierCurveTo(0.16, 0.04, 0.06, 0.07, 0, 0.03);
      ctx.closePath();
      ctx.fillStyle = lg(ctx, 0, -0.12, 0, 0.12, [[0, '#5a3824'], [1, '#24140b']]);
      ctx.fill();
      ctx.restore();
    }
  },

  sparkle(ctx, p, t, s) {
    const hw = headWidth(p);
    const cy = (p.fore.y + p.chin.y) / 2 - 0.15;
    const rx = hw * 0.78;
    const ry = (p.chin.y - p.fore.y) * 0.72;
    ctx.save();
    ctx.shadowColor = 'rgba(255, 230, 140, 0.95)';
    ctx.shadowBlur = 0.12 * s;
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * 0.82 + (i / 8) * Math.PI * 1.36 + Math.sin(t * 0.0006 + i) * 0.05;
      const tw = 0.5 + 0.5 * Math.sin(t / 230 + i * 1.7);
      const r = 0.05 + 0.09 * tw;
      sparklePath(ctx, Math.cos(a) * rx, cy + Math.sin(a) * ry, r);
      ctx.fillStyle = i % 3 === 0 ? '#ffe27a' : '#fffbe8';
      ctx.fill();
    }
    ctx.restore();
  },
};

// Galeri dan kamera memakai ilustrasi yang sama dalam koordinat wajah.
export function drawEffect(ctx, id, points, time, scale) {
  if (!Object.hasOwn(DRAW, id)) return;
  ctx.save();
  try {
    DRAW[id](ctx, points, time, scale);
  } finally {
    ctx.restore();
  }
}
