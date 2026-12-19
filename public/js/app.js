import { Signaling } from './signaling.js';
import { ClockSync } from './clock.js';
import { PhotoLink } from './photo-link.js';
import { PeerLink } from './rtc.js';
import { Booth } from './booth.js';
import { composeStrip, canvasToBlob, composePairThumb } from './strip.js';
import { THEMES } from './frames.js';
import { FILTERS } from './filters.js';
import { LAYOUTS, layoutsFor } from './layouts.js';
import { FACE_EFFECTS } from './face.js';
import { initGallery } from './gallery.js';
import { SettingsStore, COUNTDOWN_OPTIONS, DEFAULTS } from './settings.js';
import { openCamera } from './camera.js';
import { VideoPipeline } from './pipeline.js';
import { StickerEditor, STICKER_PALETTE, COLOR_OPTIONS } from './editor.js';
import { playBeep, playShutter, prepareAudio, setSoundEnabled } from './audio.js';

const $ = (id) => document.getElementById(id);
const VIEWS = ['lobby', 'waiting', 'booth', 'result'];

const state = {
  config: null,
  signaling: null,
  link: null,
  booth: null,
  pipeline: new VideoPipeline(),
  face: 'none',
  cameraStream: null,
  micEnabled: true,
  settings: null,
  clock: new ClockSync(),
  isHost: true,
  code: null,
  view: 'lobby',
  lastPairs: null,
  resultTheme: 'pastel',
  resultLayout: 'strip',
  resultTitle: '',
  showDate: true,
  editor: null,
  selectedTextColor: '#ffffff',
  entering: false,
};

const ERRORS = {
  'invalid-code': 'Kode sesi tidak valid. Periksa lagi (6 karakter).',
  'not-found': 'Sesi tidak ditemukan. Mungkin kodenya salah atau sesi sudah berakhir.',
  'room-full': 'Sesi ini sudah berisi 2 orang.',
  'no-partner': 'Temanmu belum terhubung.',
  busy: 'Sesi foto sedang berjalan.',
};

function show(view) {
  if (state.view !== view) {
    $('gallery').close();
    window.scrollTo(0, 0);
  }
  state.view = view;
  if (view === 'waiting') setLobbyPending(false);
  for (const v of VIEWS) $(`view-${v}`).hidden = v !== view;
}

let statusTimer = null;
function setStatus(message, kind = 'info', autoDismiss = (kind === 'ok' || kind === 'info')) {
  const el = $('status');
  clearTimeout(statusTimer);
  if (!message) {
    el.hidden = true;
    el.textContent = '';
    return;
  }
  el.hidden = false;
  el.dataset.kind = kind;
  el.textContent = message;
  if (autoDismiss) {
    statusTimer = setTimeout(() => {
      el.hidden = true;
    }, 4000);
  }
}

function updateConnectionBadge(connected, text = 'Terhubung') {
  const badge = $('connection-badge');
  const label = $('connection-text');
  if (!badge) return;
  badge.hidden = !connected;
  if (label) label.textContent = text;
}

function updateRoomBadge(code) {
  const pill = $('room-badge-pill');
  const label = $('room-badge-code');
  if (!pill) return;
  if (code) {
    pill.hidden = false;
    if (label) label.textContent = code;
  } else {
    pill.hidden = true;
  }
}

/* ---------- Kamera & Pipeline ---------- */

async function startCamera() {
  if (state.cameraStream) return state.pipeline.stream;
  setStatus('Menunggu izin kamera dan mikrofon…', 'info', false);
  state.cameraStream = await openCamera(navigator.mediaDevices, () => {
    setStatus('Mencoba kamera tanpa mikrofon…', 'info', false);
  });
  setStatus('Membuka pratinjau kamera…', 'info', false);
  state.cameraStream.getAudioTracks().forEach((track) => (track.enabled = state.micEnabled));

  // Hook status MediaPipe FaceLandmarker
  state.pipeline.onFaceStatus = (status) => {
    const badge = $('face-status-badge');
    if (!badge) return;
    badge.className = `tab-ai-pill ${status}`;
    if (status === 'ready') badge.textContent = 'AI ✨';
    else if (status === 'loading') badge.textContent = 'AI ⏳';
    else if (status === 'failed') {
      badge.textContent = 'AI ❌';
      if (state.face !== 'none') setStatus('Efek wajah gagal dimuat. Pilih efek lagi untuk mencoba ulang.', 'error');
    }
    else badge.textContent = 'AI';
  };

  state.pipeline.setFilter('none');
  selectFace(preset?.face || 'none');
  await state.pipeline.start(state.cameraStream);
  $('video-local').srcObject = state.pipeline.stream;
  $('video-local-wait').srcObject = state.pipeline.stream;
  updateMicButton();
  return state.pipeline.stream;
}

function stopCamera() {
  state.pipeline.stop();
  state.cameraStream?.getTracks().forEach((t) => t.stop());
  state.cameraStream = null;
  $('video-local').srcObject = null;
  $('video-local-wait').srcObject = null;
  updateMicButton();
}

function updateMicButton() {
  const btn = $('btn-mic');
  if (!btn) return;
  const tracks = state.cameraStream?.getAudioTracks() || [];
  const active = tracks.length > 0 && state.micEnabled;
  btn.disabled = !tracks.length;
  btn.querySelector('.btn-text').textContent = active ? 'Mic nyala' : 'Mic mati';
  btn.classList.toggle('active', active);
  btn.setAttribute('aria-pressed', String(active));
}

function getOutgoingStream() {
  const outgoing = new MediaStream();
  state.pipeline.stream.getVideoTracks().forEach((track) => outgoing.addTrack(track));
  state.cameraStream?.getAudioTracks().forEach((track) => outgoing.addTrack(track));
  return outgoing;
}

/* ---------- UI Pengaturan / Kontrol ---------- */

function initTabs() {
  const tabs = document.querySelectorAll('.deck-tab');
  tabs.forEach((tab, index) => {
    tab.setAttribute('aria-controls', tab.dataset.tab);
    tab.tabIndex = index === 0 ? 0 : -1;
    tab.addEventListener('keydown', (event) => {
      const targets = {
        ArrowRight: (index + 1) % tabs.length,
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      };
      const next = tabs[targets[event.key]];
      if (!next) return;
      event.preventDefault();
      next.focus();
      next.click();
    });
    tab.addEventListener('click', () => {
      const targetId = tab.dataset.tab;
      tabs.forEach((t) => {
        const active = t === tab;
        t.tabIndex = active ? 0 : -1;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      document.querySelectorAll('.tab-pane').forEach((pane) => {
        const active = pane.id === targetId;
        pane.classList.toggle('active', active);
        pane.hidden = !active;
      });
    });
  });
}

// Efek melekat pada kamera lokal, termasuk saat teman mengubah pengaturan sesi.
function selectFace(id) {
  state.face = Object.hasOwn(FACE_EFFECTS, id) ? id : 'none';
  state.pipeline.setFaceEffect(state.face);
  renderControlsUI(state.settings?.values);
}

function initControlButtons() {
  // 1. Tema frame
  const themeContainer = $('theme-options');
  themeContainer.innerHTML = '';
  Object.entries(THEMES).forEach(([id, item]) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.dataset.theme = id;
    btn.setAttribute('role', 'radio');
    btn.innerHTML = `<span class="swatch-dot"></span><span>${item.label}</span>`;
    btn.firstElementChild.style.background = item.swatch;
    btn.addEventListener('click', () => state.settings?.request({ theme: id }));
    themeContainer.append(btn);
  });

  // Tema frame di layar Hasil
  const resultThemeContainer = $('result-theme-options');
  resultThemeContainer.innerHTML = '';
  Object.entries(THEMES).forEach(([id, item]) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.dataset.resultTheme = id;
    btn.setAttribute('role', 'radio');
    btn.innerHTML = `<span class="swatch-dot"></span><span>${item.label}</span>`;
    btn.firstElementChild.style.background = item.swatch;
    btn.addEventListener('click', () => {
      state.resultTheme = id;
      state.settings?.request({ theme: id });
      renderResultStrip(id, state.resultLayout);
    });
    resultThemeContainer.append(btn);
  });

  // 2. Filter warna
  const filterContainer = $('filter-options');
  filterContainer.innerHTML = '';
  Object.entries(FILTERS).forEach(([id, item]) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.dataset.filter = id;
    btn.setAttribute('role', 'radio');
    btn.textContent = item.label;
    btn.addEventListener('click', () => state.settings?.request({ filter: id }));
    filterContainer.append(btn);
  });

  // 3. Efek wajah AI
  const faceContainer = $('face-options');
  faceContainer.innerHTML = '';
  Object.entries(FACE_EFFECTS).forEach(([id, item]) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.dataset.face = id;
    btn.setAttribute('role', 'radio');
    btn.innerHTML = `${item.emoji ? `<span>${item.emoji}</span> ` : ''}<span>${item.label}</span>`;
    btn.addEventListener('click', () => selectFace(id));
    faceContainer.append(btn);
  });

  // 4. Layout
  const layoutContainer = $('layout-options');
  layoutContainer.innerHTML = '';
  Object.entries(LAYOUTS).forEach(([id, item]) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.dataset.layout = id;
    btn.setAttribute('role', 'radio');
    btn.textContent = `${item.label} (${item.hint || ''})`;
    btn.addEventListener('click', () => state.settings?.request({ layout: id }));
    layoutContainer.append(btn);
  });

  // 5. Poses (1..6)
  const posesContainer = $('poses-options');
  posesContainer.innerHTML = '';
  [1, 2, 3, 4, 5, 6].forEach((n) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.dataset.poses = String(n);
    btn.setAttribute('role', 'radio');
    btn.textContent = `${n} Pose`;
    btn.addEventListener('click', () => state.settings?.request({ poses: n }));
    posesContainer.append(btn);
  });

  // 6. Countdown timer (3, 5, 10)
  const countdownContainer = $('countdown-options');
  countdownContainer.innerHTML = '';
  COUNTDOWN_OPTIONS.forEach((sec) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.dataset.countdown = String(sec);
    btn.setAttribute('role', 'radio');
    btn.textContent = `${sec} Detik`;
    btn.addEventListener('click', () => state.settings?.request({ countdownSec: sec }));
    countdownContainer.append(btn);
  });
}

function renderControlsUI(vals) {
  if (!vals) return;
  // Update tema di booth
  $('theme-options').querySelectorAll('.chip').forEach((btn) => {
    const active = btn.dataset.theme === vals.theme;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  });

  // Update tema di layar hasil
  $('result-theme-options').querySelectorAll('.chip').forEach((btn) => {
    const active = btn.dataset.resultTheme === (state.resultTheme || vals.theme);
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  });

  // Update filter
  $('filter-options').querySelectorAll('.chip').forEach((btn) => {
    const active = btn.dataset.filter === vals.filter;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  });

  // Update efek wajah
  const faceContainer = $('face-options');
  if (faceContainer) {
    faceContainer.querySelectorAll('.chip').forEach((btn) => {
      const active = btn.dataset.face === state.face;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', String(active));
    });
  }

  // Update layout di booth
  $('layout-options').querySelectorAll('.chip').forEach((btn) => {
    const active = btn.dataset.layout === vals.layout;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  });

  // Update poses di booth
  const layoutDef = LAYOUTS[vals.layout];
  const isFixed = Boolean(layoutDef?.fixedPoses);
  const minP = layoutDef?.minPoses || 1;
  const maxP = layoutDef?.maxPoses || 6;

  $('poses-options').querySelectorAll('.chip').forEach((btn) => {
    const count = Number(btn.dataset.poses);
    const active = count === vals.poses;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
    btn.disabled = isFixed || count < minP || count > maxP;
  });

  // Update countdown
  $('countdown-options').querySelectorAll('.chip').forEach((btn) => {
    const sec = Number(btn.dataset.countdown);
    const active = sec === vals.countdownSec;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  });
}

/* ---------- Sesi & koneksi ---------- */

function teardownLink() {
  stopRouteCheck();
  clearTimeout(fallbackTimer);
  peerPhotoKey = null;
  invitationSent = false;
  state.entering = false;
  $('photo-mode').hidden = true;
  $('btn-photo-mode').disabled = false;
  $('btn-photo-mode').textContent = 'Gunakan Mode Foto';
  $('photo-remote').hidden = true;
  $('photo-remote').width = 0;
  $('video-remote').hidden = false;
  $('btn-mic').hidden = false;
  state.booth?.abort();
  state.booth = null;
  state.link?.close();
  state.link = null;
  $('video-remote').srcObject = null;
  updateConnectionBadge(false);
}

function resetToLobby(message, kind = 'info') {
  teardownLink();
  const signaling = state.signaling;
  state.signaling = null;
  signaling?.close();
  setLobbyPending(false);
  state.lastPairs = null;
  state.settings = null;
  $('editor-text-input').value = '';
  $('input-artist').value = '';
  state.editor?.clear();
  state.resultTitle = $('input-strip-title').value = '';
  $('strip-preview').width = 0;
  $('retake-options').replaceChildren();
  stopCamera();
  state.code = null;
  state.entering = false;
  updateRoomBadge(null);
  show('lobby');
  setStatus(message, kind);
}

let fallbackTimer;
let routeTimer;

function stopRouteCheck() {
  clearTimeout(routeTimer);
  $('peer-route').textContent = '';
}

async function checkRoute(link) {
  // Sebagian browser baru menyediakan pasangan kandidat setelah video aktif.
  const route = await link.route().catch(() => null);
  if (state.link !== link) return;
  $('peer-route').textContent = route ? '· ' + route : '';
  routeTimer = setTimeout(() => checkRoute(link), 10000);
}

let peerPhotoKey;
let invitationSent = false;

function showPhotoOption() {
  if (!state.link || state.link instanceof PhotoLink || state.booth?.running) return;
  if (state.view !== 'waiting' && state.view !== 'booth') return;
  const panel = $('photo-mode');
  if (state.view === 'booth') {
    $('booth-controls').before(panel);
    $('btn-start').disabled = true;
  }
  else $('share-block').after(panel);
  panel.hidden = false;
  $('photo-mode-title').textContent = peerPhotoKey
    ? 'Temanmu memilih Mode Foto'
    : 'Video belum terhubung';
  if (state.view === 'waiting') $('waiting-title').textContent = 'Pilih cara terhubung';
}

function createLink(turn = []) {
  state.cameraStream.getAudioTracks().forEach((track) => { track.enabled = state.micEnabled; });
  // Mode Foto tetap tersedia jika browser tidak berhasil membangun jalur ICE.
  fallbackTimer = setTimeout(showPhotoOption, 12000);
  const link = new PeerLink({
    sendSignal: (data) => {
      if (state.link === link) state.signaling.send('signal', { data });
    },
    iceServers: [...state.config.iceServers, ...turn],
    isHost: state.isHost,
    stream: getOutgoingStream(),
    onRemoteStream: (stream) => {
      if (state.link === link) $('video-remote').srcObject = stream;
    },
    onConnectionState: (status) => {
      if (state.link === link) onLinkState(status);
    },
    onPhoto: (index, bitmap) => {
      if (state.link === link) state.booth?.receiveRemote(index, bitmap);
    },
  });
  state.link = link;
}

function onLinkState(connectionState) {
  if (connectionState === 'connected') {
    clearTimeout(fallbackTimer);
    if (peerPhotoKey) return showPhotoOption();
    stopRouteCheck();
    routeTimer = setTimeout(checkRoute, 1000, state.link);
    $('photo-mode').hidden = true;
    if (state.booth) {
      if (!state.booth.running) $('btn-start').disabled = false;
      updateConnectionBadge(true, 'Teman terhubung');
      setStatus('Video terhubung kembali.', 'ok');
    } else enterBooth();
  } else if (connectionState === 'failed' || connectionState === 'retrying') {
    updateConnectionBadge(false);
    showPhotoOption();
    setStatus(connectionState === 'retrying'
      ? 'Mencoba lagi koneksi video…'
      : 'Video gagal terhubung. Coba Mode Foto di kedua perangkat.');
  } else if (connectionState === 'disconnected') {
    updateConnectionBadge(false);
    setStatus('Koneksi tidak stabil… menyambungkan ulang', 'info');
  }
}

async function connectPhotos() {
  const link = state.link;
  if (!(link instanceof PhotoLink) || !peerPhotoKey || !invitationSent) return;
  invitationSent = false;
  try {
    await link.connect(peerPhotoKey);
    if (state.link !== link) return;
    $('photo-mode').hidden = true;
    $('waiting-title').textContent = 'Menyinkronkan kamera…';
    await enterBooth();
  } catch {
    if (state.link === link) resetToLobby('Mode Foto gagal terhubung. Buka kembali sesi di kedua perangkat.', 'error');
  }
}

function receiveSignal(data) {
  if (!state.link || !data) return;
  if (typeof data.photoKey === 'string' && data.photoKey.length === 88) {
    if (peerPhotoKey) return;
    peerPhotoKey = data.photoKey;
    if (state.link instanceof PhotoLink) connectPhotos();
    else showPhotoOption();
  } else if (state.link instanceof PhotoLink) {
    if (data.photoPart) state.link.receive(data.photoPart);
  } else {
    state.link.handleSignal(data);
  }
}

$('btn-photo-mode').addEventListener('click', async () => {
  if (!state.link || state.link instanceof PhotoLink || state.booth?.running) return;
  clearTimeout(fallbackTimer);
  stopRouteCheck();
  $('btn-photo-mode').disabled = true;
  $('btn-photo-mode').textContent = 'Menunggu persetujuan teman…';
  $('waiting-title').textContent = 'Mode Foto';
  state.booth?.abort();
  state.booth = null;
  state.entering = false;
  state.link.close();
  $('video-remote').srcObject = null;
  $('video-remote').hidden = true;
  const remote = $('photo-remote');
  remote.width = 0;
  remote.hidden = false;
  state.cameraStream.getAudioTracks().forEach((track) => { track.enabled = false; });
  $('btn-mic').hidden = true;
  updateConnectionBadge(false);
  show('waiting');
  $('share-block').after($('photo-mode'));
  setStatus('');
  const preview = document.createElement('canvas');
  const link = new PhotoLink({
    send: (data) => state.signaling.send('signal', { data }),
    preview: () => {
      if (state.view !== 'booth' || document.hidden || state.signaling.bufferedAmount > 64000) return null;
      return state.pipeline.preview(preview);
    },
    onPreview: (image) => {
      if (!remote.width && state.booth && !state.booth.running) {
        $('btn-start').disabled = false;
        $('progress').textContent = 'Mode Foto siap. Tekan Mulai foto untuk hitung mundur.';
      }
      remote.width = image.width;
      remote.height = image.height;
      remote.getContext('2d').drawImage(image, 0, 0);
    },
    onPhoto: (index, bitmap) => state.booth?.receiveRemote(index, bitmap),
    onError: (message) => setStatus(message, 'error'),
  });
  state.link = link;
  try {
    await link.invite();
    if (state.link !== link) return;
    invitationSent = true;
    await connectPhotos();
  } catch {
    if (state.link === link) resetToLobby('Mode Foto memerlukan HTTPS dan browser yang mendukung Web Crypto.', 'error');
  }
});

async function enterBooth() {
  if (state.entering || state.booth) return;
  const link = state.link;
  const photos = link instanceof PhotoLink;
  state.entering = true;
  try {
    await state.clock.sync(state.signaling);
    if (link !== state.link || (!photos && peerPhotoKey)) return;
    state.booth = new Booth({
      signaling: state.signaling,
      clock: state.clock,
      link: state.link,
      localVideo: $('video-local'),
      remoteVideo: photos ? $('photo-remote') : $('video-remote'),
      pipeline: state.pipeline,
      isHost: () => state.isHost,
      ui: boothUi,
    });
    $('stage').dataset.role = state.isHost ? 'host' : 'guest';
    $('btn-start').disabled = false;
    $('booth-controls').querySelectorAll('button').forEach((b) => (b.disabled = false));
    renderControlsUI(state.settings.values);
    $('progress').textContent = 'Siap berfoto? Tekan "Mulai Foto" untuk hitung mundur.';
    if (state.isHost) {
      state.settings.sendFull();
    }
    if (photos && !$('photo-remote').width) {
      $('btn-start').disabled = true;
      $('progress').textContent = 'Menunggu pratinjau teman. Biarkan kedua layar tetap terbuka.';
    }
    updateConnectionBadge(true, photos ? 'Mode Foto' : 'Teman terhubung');
    show('booth');
    setStatus(photos ? 'Mode Foto aktif. Mikrofon dinonaktifkan.' : 'Terhubung! Kalian bisa mulai berfoto bersama.', 'ok');
  } finally {
    if (link === state.link) state.entering = false;
  }
}

function renderRetakeBar(pairs) {
  const container = $('retake-options');
  if (!container || !pairs) return;
  container.innerHTML = '';

  for (let i = 0; i < pairs.length; i++) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'retake-thumb-card';
    card.setAttribute('aria-label', `Ulangi pose ke-${i + 1}`);

    const canvasBox = document.createElement('div');
    canvasBox.className = 'thumb-canvas-box';
    const thumbCanvas = composePairThumb(pairs[i], 96, 60);
    canvasBox.append(thumbCanvas);

    const hoverIcon = document.createElement('div');
    hoverIcon.className = 'thumb-hover-icon';
    hoverIcon.append($('btn-again').querySelector('svg').cloneNode(true));
    canvasBox.append(hoverIcon);

    const label = document.createElement('span');
    label.className = 'thumb-label';
    label.textContent = `Pose ${i + 1}`;

    card.append(canvasBox, label);

    card.addEventListener('click', () => {
      if (!state.link || !state.booth) {
        setStatus('Koneksi tidak aktif untuk retake.', 'error');
        return;
      }
      const vals = state.settings?.values || {};
      state.signaling?.send('start-session', {
        retake: i,
        countdownMs: (vals.countdownSec || 3) * 1000,
        layout: vals.layout,
        theme: vals.theme,
      });
      show('booth');
    });

    container.append(card);
  }
}

function renderResultLayoutOptions(posesCount) {
  const container = $('result-layout-options');
  if (!container) return;
  container.innerHTML = '';
  const compatible = layoutsFor(posesCount);

  compatible.forEach((layoutId) => {
    const def = LAYOUTS[layoutId];
    if (!def) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip' + (layoutId === state.resultLayout ? ' active' : '');
    btn.dataset.resultLayout = layoutId;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(layoutId === state.resultLayout));
    btn.textContent = def.label;
    btn.addEventListener('click', () => {
      state.resultLayout = layoutId;
      container.querySelectorAll('.chip').forEach((c) => {
        const active = c.dataset.resultLayout === layoutId;
        c.classList.toggle('active', active);
        c.setAttribute('aria-checked', String(active));
      });
      renderResultStrip(state.resultTheme, layoutId);
    });
    container.append(btn);
  });
}

function renderResultStrip(theme, layout) {
  if (!state.lastPairs) return;
  state.resultTheme = theme || state.resultTheme;
  state.resultLayout = layout || state.resultLayout;
  const music = state.resultTheme === 'spotify';
  $('artist-group').hidden = !music;
  $('strip-title-label').textContent = music ? 'Judul lagu' : 'Judul strip';
  $('input-strip-title').placeholder = THEMES[state.resultTheme].title.text;

  const canvas = composeStrip({
    pairs: state.lastPairs,
    theme: state.resultTheme,
    layout: state.resultLayout,
    title: state.resultTitle,
    artist: $('input-artist').value,
    showDate: state.showDate,
    // Pratinjau lebih ringan. Ekspor tetap memakai ukuran penuh.
    scale: 0.65,
    animate: true,
  });
  canvas.id = 'strip-preview';
  canvas.className = 'strip-image';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Hasil foto berdua dengan bingkai ' + THEMES[state.resultTheme].label);
  $('strip-preview').replaceWith(canvas);

  renderControlsUI(state.settings?.values);
}

const boothUi = {
  onStart(opts) {
    $('gallery').close();
    show('booth');
    $('btn-start').disabled = true;
    $('booth-controls').querySelectorAll('button').forEach((b) => (b.disabled = true));
    setStatus('');
    if (opts?.retake !== undefined) {
      $('progress').textContent = `Mengulang pose ${opts.retake + 1}…`;
    }
  },
  onOverlay(text) {
    const overlay = $('overlay');
    const span = $('overlay-text');
    if (text === null) {
      overlay.hidden = true;
      span.textContent = '';
      return;
    }
    if (span.textContent !== text) {
      span.textContent = text;
      const clone = span.cloneNode(true);
      span.replaceWith(clone);

      if (/^\d+$/.test(text)) {
        playBeep(text === '1' ? 880 : 440, 0.1);
      } else {
        playBeep(320, 0.15);
      }
    }
    overlay.hidden = false;
  },
  onProgress(current, total, isRetake) {
    if (isRetake) {
      $('progress').textContent = `Mengulang Pose ${current} dari ${total} — Pasang senyum terbaikmu!`;
    } else {
      $('progress').textContent = `Pose ${current} dari ${total} — Senyum!`;
    }
  },
  onFlash() {
    playShutter();
    $('flash').animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' });
  },
  onWaiting() {
    $('progress').textContent = 'Foto selesai! Menyusun strip foto…';
  },
  async onFinished(pairs, options = {}) {
    state.lastPairs = pairs;
    const retake = options.retake !== undefined;
    const finalTheme = (retake && state.resultTheme) || options.theme || state.settings?.values.theme || 'pastel';
    const finalLayout = (retake && state.resultLayout) || options.layout || state.settings?.values.layout || 'strip';
    state.resultTheme = finalTheme;
    state.resultLayout = finalLayout;

    renderRetakeBar(pairs);
    renderResultLayoutOptions(pairs.length);
    renderResultStrip(finalTheme, finalLayout);
    if (state.lastPairs === pairs && state.view === 'booth') show('result');
  },
};

async function connectSignaling() {
  const signaling = new Signaling();
  state.signaling = signaling;

  state.settings = new SettingsStore({
    isHost: () => state.isHost,
    send: (data) => signaling.send('settings', { data }),
  });

  state.settings.subscribe((vals, info) => {
    renderControlsUI(vals);
    state.pipeline.setFilter(vals.filter);
    if (info.by === 'peer' && info.changed.length > 0) {
      const labels = {
        theme: 'Tema Frame',
        filter: 'Filter Warna',
        layout: 'Format Strip',
        poses: 'Jumlah Pose',
        countdownSec: 'Waktu Countdown',
      };
      const changedNames = info.changed.map((k) => labels[k] || k).join(', ');
      setStatus(`Temanmu mengubah: ${changedNames}`, 'info');
    }
  });

  signaling.on('room-created', ({ code }) => {
    state.code = code;
    state.isHost = true;
    if (preset) state.settings.request(preset); // sanitizePatch hanya meneruskan pilihan bersama.
    updateRoomBadge(code);
    showWaiting(true);
  });

  signaling.on('room-joined', ({ code, turn }) => {
    state.code = code;
    state.isHost = false;
    updateRoomBadge(code);
    showWaiting(false);
    createLink(turn);
  });

  signaling.on('peer-joined', ({ turn }) => {
    createLink(turn);
    const link = state.link;
    link.start().catch(() => {
      if (state.link === link) onLinkState('failed');
    });
    $('waiting-title').textContent = 'Menghubungkan video…';
    $('share-block').hidden = true;
    document.querySelector('.waiting-header p').hidden = true;
  });

  signaling.on('signal', ({ data }) => receiveSignal(data));
  signaling.on('settings', ({ data }) => state.settings?.receive(data));

  signaling.on('start', (msg) => {
    state.booth?.run(msg).catch((err) => console.error(err));
  });

  signaling.on('peer-left', () => {
    const inResult = state.view === 'result';
    teardownLink();
    state.isHost = true;
    if (inResult) {
      setStatus('Temanmu telah keluar dari sesi.', 'info');
    } else {
      showWaiting(true);
      setStatus('Temanmu keluar. Menunggu teman lain bergabung…', 'info');
    }
  });

  signaling.on('error', ({ code }) => {
    if (state.signaling !== signaling) return;
    const message = ERRORS[code] ?? 'Terjadi kesalahan.';
    if (state.view === 'lobby') resetToLobby(message, 'error');
    else setStatus(message, 'error');
  });
  signaling.on('close', () => {
    if (state.signaling === signaling) {
      resetToLobby('Koneksi ke server terputus.', 'error');
    }
  });

  setStatus('Menghubungkan ke sesi…', 'info', false);
  await signaling.connect(15000);
  return signaling;
}

function shareLink(code) {
  return `${location.origin}${location.pathname}?room=${code}`;
}

function showWaiting(asHost) {
  setStatus('');
  $('share-block').hidden = !asHost;
  document.querySelector('.waiting-header p').hidden = !asHost;
  $('waiting-title').textContent = asHost ? 'Menunggu teman bergabung…' : 'Menghubungkan ke sesi teman…';
  if (asHost && state.code) {
    $('room-code').textContent = state.code;
    $('room-link').value = shareLink(state.code);
    $('btn-share').hidden = typeof navigator.share !== 'function';
  }
  show('waiting');
}

/* ---------- Aksi pengguna ---------- */

$('help').addEventListener('click', () => $('guide').showModal());
$('sound').addEventListener('click', () => {
  const enabled = $('sound').getAttribute('aria-pressed') !== 'true';
  $('sound').setAttribute('aria-pressed', String(enabled));
  setSoundEnabled(enabled);
  if (enabled) playBeep();
  setStatus(enabled ? 'Efek suara kamera aktif' : 'Efek suara kamera mati');
});

let roomTimer;
function setLobbyPending(pending) {
  clearTimeout(roomTimer);
  $('view-lobby').setAttribute('aria-busy', String(pending));
  $('btn-create').disabled = pending;
  $('join-form').querySelector('button').disabled = pending;
  $('join-code').readOnly = pending;
}

function clearCodeError() {
  $('code-error').hidden = true;
  $('join-code').removeAttribute('aria-invalid');
}

$('join-code').addEventListener('input', clearCodeError);

async function loadConfig() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch('/api/config', { signal: controller.signal });
    if (!response.ok) throw new Error();
    return await response.json();
  } catch {
    throw new Error('Pengaturan sesi gagal dimuat. Periksa jaringan dan pastikan tautan masih aktif.');
  } finally {
    clearTimeout(timer);
  }
}

async function begin(action) {
  if ($('btn-create').disabled) return;
  setLobbyPending(true);
  clearCodeError();
  prepareAudio();
  try {
    // Minta kamera langsung dari ketukan pengguna sebelum menunggu jaringan.
    await startCamera();
    if (!state.config) {
      setStatus('Memuat pengaturan sesi…', 'info', false);
      state.config = await loadConfig();
    }
    const signaling = await connectSignaling();
    if (state.signaling !== signaling) return;
    roomTimer = setTimeout(() => {
      resetToLobby('Server belum mengonfirmasi sesi. Silakan coba lagi.', 'error');
    }, 10000);
    action(signaling);
  } catch (err) {
    resetToLobby(err.message, 'error');
  }
}

$('btn-create').addEventListener('click', () => begin((s) => s.send('create-room')));

$('join-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const code = $('join-code').value.trim().toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) {
    setStatus('');
    $('code-error').textContent = 'Gunakan 6 huruf atau angka, tanpa I, O, 0, dan 1.';
    $('code-error').hidden = false;
    $('join-code').setAttribute('aria-invalid', 'true');
    $('join-code').focus();
    return;
  }
  begin((s) => s.send('join-room', { code }));
});

$('btn-copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('room-link').value);
    setStatus('Link sesi berhasil disalin ke clipboard! ✨', 'ok');
  } catch {
    $('room-link').select();
    setStatus('Tekan Ctrl+C untuk menyalin link.', 'info');
  }
});

$('room-code').addEventListener('click', async () => {
  if (!state.code) return;
  try {
    await navigator.clipboard.writeText(state.code);
    setStatus(`Kode sesi ${state.code} berhasil disalin! ✨`, 'ok');
  } catch {
    setStatus(`Kode sesi: ${state.code}`, 'info');
  }
});

const roomBadgePill = $('room-badge-pill');
if (roomBadgePill) {
  roomBadgePill.addEventListener('click', async () => {
    if (!state.code) return;
    try {
      await navigator.clipboard.writeText(shareLink(state.code));
      setStatus(`Link sesi (${state.code}) disalin ke clipboard! ✨`, 'ok');
    } catch {
      setStatus(`Kode sesi: ${state.code}`, 'info');
    }
  });
}

$('btn-share').addEventListener('click', () => {
  navigator.share({ title: 'Photobooth Berdua', text: 'Yuk foto bareng di Photobooth Online!', url: shareLink(state.code) }).catch(() => {});
});

$('btn-cancel').addEventListener('click', () => resetToLobby(''));
$('btn-leave').addEventListener('click', () => resetToLobby(''));
$('btn-exit').addEventListener('click', () => resetToLobby(''));

$('btn-start').addEventListener('click', () => {
  const vals = state.settings?.values || {};
  state.signaling?.send('start-session', {
    poses: vals.poses,
    countdownMs: (vals.countdownSec || 3) * 1000,
    layout: vals.layout,
    theme: vals.theme,
  });
});

$('btn-mic').addEventListener('click', () => {
  const tracks = state.cameraStream?.getAudioTracks() || [];
  if (tracks.length === 0) return;
  state.micEnabled = !state.micEnabled;
  tracks.forEach((t) => (t.enabled = state.micEnabled));
  updateMicButton();
});

$('input-artist').addEventListener('input', () => renderResultStrip(state.resultTheme, state.resultLayout));

// Custom title & date toggle
const titleInput = $('input-strip-title');
if (titleInput) {
  titleInput.addEventListener('input', (e) => {
    state.resultTitle = e.target.value;
    renderResultStrip(state.resultTheme, state.resultLayout);
  });
}

const showDateCheck = $('check-show-date');
if (showDateCheck) {
  showDateCheck.addEventListener('change', (e) => {
    state.showDate = e.target.checked;
    renderResultStrip(state.resultTheme, state.resultLayout);
  });
}

function initEditor() {
  const container = $('editor-overlay');
  if (!container) return;

  state.editor = new StickerEditor({
    container,
    onChange: (_items, selected) => {
      const controls = $('editor-selected-controls');
      if (!controls) return;
      if (selected) {
        controls.hidden = false;
        $('slider-size').value = selected.size || 10;
        $('slider-rotate').value = selected.rotation || 0;
      } else {
        controls.hidden = true;
      }
    },
  });

  // Palette emoji chips
  const palette = $('editor-palette');
  if (palette) {
    palette.innerHTML = '';
    STICKER_PALETTE.forEach((emoji) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.textContent = emoji;
      btn.setAttribute('aria-label', `Tambah stiker ${emoji}`);
      btn.addEventListener('click', () => state.editor?.addEmoji(emoji));
      palette.append(btn);
    });
  }

  // Color options
  const colorContainer = $('editor-color-options');
  if (colorContainer) {
    colorContainer.innerHTML = '';
    COLOR_OPTIONS.forEach(({ id, hex }, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'color-dot' + (idx === 0 ? ' active' : '');
      btn.dataset.color = id;
      btn.style.backgroundColor = hex;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(idx === 0));
      btn.setAttribute('aria-label', `Pilih warna ${id}`);
      btn.addEventListener('click', () => {
        state.selectedTextColor = hex;
        colorContainer.querySelectorAll('.color-dot').forEach((dot) => {
          dot.classList.toggle('active', dot === btn);
          dot.setAttribute('aria-checked', String(dot === btn));
        });
        if (state.editor?.selectedItem?.type === 'text') {
          state.editor.updateSelected({ color: hex });
        }
      });
      colorContainer.append(btn);
    });
  }

  // Tambah teks
  const addTextAction = () => {
    const input = $('editor-text-input');
    const val = input.value.trim();
    if (!val) return;
    const font = $('editor-font-select').value;
    state.editor?.addText(val, { color: state.selectedTextColor || '#ffffff', font });
    input.value = '';
  };

  $('btn-add-text').addEventListener('click', addTextAction);
  $('editor-text-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addTextAction();
    }
  });

  // Slider ukuran & rotasi
  $('slider-size').addEventListener('input', (e) => {
    state.editor?.updateSelected({ size: Number(e.target.value) });
  });

  $('slider-rotate').addEventListener('input', (e) => {
    state.editor?.updateSelected({ rotation: Number(e.target.value) });
  });

  // Hapus item
  $('btn-delete-item').addEventListener('click', () => {
    state.editor?.removeSelected();
  });
}

$('btn-again').addEventListener('click', () => {
  setStatus('');
  if (state.link && state.booth) {
    $('btn-start').disabled = false;
    $('booth-controls').querySelectorAll('button').forEach((b) => (b.disabled = false));
    renderControlsUI(state.settings.values);
    $('progress').textContent = 'Siap berfoto? Tekan "Mulai Foto" untuk hitung mundur.';
    show('booth');
  } else {
    showWaiting(true);
    setStatus('Temanmu sudah keluar. Menunggu teman lain bergabung…');
  }
});

$('btn-download').addEventListener('click', async () => {
  if (!state.lastPairs) return;
  const canvas = composeStrip({
    pairs: state.lastPairs,
    theme: state.resultTheme || state.settings?.values.theme,
    layout: state.resultLayout || state.settings?.values.layout,
    title: state.resultTitle,
    artist: $('input-artist').value,
    showDate: state.showDate,
    overlays: state.editor?.items || [],
  });
  const blob = await canvasToBlob(canvas, 'image/png');
  const url = URL.createObjectURL(blob);
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const name = `photobooth-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.png`;
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
$('btn-download-all').addEventListener('click', async () => {
  if (!state.lastPairs) return;
  const pairs = state.lastPairs;
  const theme = state.resultTheme || state.settings?.values.theme;
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const prefix = `photobooth-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;

  for (let i = 0; i < pairs.length && state.lastPairs === pairs; i++) {
    const canvas = composeStrip({
      pairs: [pairs[i]],
      theme: theme,
      layout: 'single',
      title: state.resultTitle,
      artist: $('input-artist').value,
      showDate: state.showDate,
    });
    const blob = await canvasToBlob(canvas, 'image/png');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${prefix}-pose${i + 1}.png`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    await sleep(400);
  }
});

window.addEventListener('beforeunload', () => state.signaling?.send('leave'));

// Pilihan lobi berlaku saat membuat sesi. Tamu mengikuti pengaturan host.
const browse = initGallery();
let preset = null;

function browseLobby(category = 'theme') {
  browse({
    category,
    values: preset || { ...DEFAULTS, face: 'none', theme: 'about_you', layout: 'square', poses: 1 },
    action: 'Simpan pilihan',
    apply(values) {
      preset = values;
      $('browse-lobby').querySelector('span').textContent =
        [THEMES[values.theme].label, LAYOUTS[values.layout].label, values.poses + ' pose'].join(' · ');
      setStatus('Efekmu siap. Buat sesi untuk memakai bingkai ini atau gabung sesi teman.', 'ok');
    },
  });
}

$('browse-lobby').onclick = () => browseLobby();
for (const button of document.querySelectorAll('[data-browse]')) {
  button.onclick = () => browseLobby(button.dataset.browse);
}
$('browse-booth').onclick = () => {
  const activeTab = document.querySelector('.deck-tab.active').dataset.tab.slice(4);
  const initial = state.settings.values;
  browse({
    category: activeTab === 'poses' ? 'layout' : activeTab,
    side: state.isHost ? 0 : 1,
    values: { ...initial, face: state.face },
    action: 'Terapkan pilihan',
    apply({ theme, layout, filter, face, poses }) {
      selectFace(face);
      // Jangan menimpa perubahan teman selama galeri terbuka.
      const patch = {};
      if (theme !== initial.theme) patch.theme = theme;
      if (filter !== initial.filter) patch.filter = filter;
      if (layout !== initial.layout || poses !== initial.poses) Object.assign(patch, { layout, poses });
      state.settings.request(patch);
    },
  });
};
$('browse-result').onclick = () => {
  browse({
    values: { ...state.settings.values, theme: state.resultTheme, layout: state.resultLayout, poses: state.lastPairs.length },
    pairs: state.lastPairs,
    details: { title: state.resultTitle, artist: $('input-artist').value, showDate: state.showDate },
    action: 'Terapkan ke hasil',
    apply({ theme, layout }) {
      state.resultLayout = layout;
      renderResultLayoutOptions(state.lastPairs.length);
      state.settings.request({ theme });
      renderResultStrip(theme, layout);
    },
  });
};

// Inisialisasi tabs, kontrol & editor
initTabs();
initControlButtons();
initEditor();

// Link undangan: ?room=KODE
const invited = new URLSearchParams(location.search).get('room');
if (invited) {
  $('join-code').value = invited.toUpperCase().slice(0, 6);
  setStatus('Kamu diundang ke sesi foto! Tekan "Gabung" untuk bergabung.', 'ok');
  $('join-code').focus();
}
