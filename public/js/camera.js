// getUserMedia tidak menerima AbortSignal. Lepaskan stream jika izin
// baru diberikan setelah aplikasi berhenti menunggu.
function requestStream(devices, audio, timeoutMs) {
  const video = { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } };
  const request = devices.getUserMedia({ video, audio });
  return new Promise((resolve, reject) => {
    let expired = false;
    const timer = setTimeout(() => {
      expired = true;
      reject(new Error('Kamera belum merespons. Periksa izin kamera situs ini, lalu coba lagi.'));
    }, timeoutMs);
    request.then((stream) => {
      clearTimeout(timer);
      if (expired) stream.getTracks().forEach((track) => track.stop());
      else resolve(stream);
    }, (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

export async function openCamera(devices, onVideoOnly, timeoutMs = 30000) {
  if (!devices?.getUserMedia) {
    throw new Error('Kamera tidak tersedia. Buka tautan HTTPS langsung di Safari atau Chrome.');
  }
  try {
    return await requestStream(devices, true, timeoutMs);
  } catch (error) {
    if (!['NotAllowedError', 'NotFoundError', 'NotReadableError', 'OverconstrainedError', 'AbortError'].includes(error.name)) throw error;
  }

  onVideoOnly();
  try {
    return await requestStream(devices, false, timeoutMs);
  } catch (error) {
    if (error.name === 'NotAllowedError') throw new Error('Izin kamera ditolak. Izinkan kamera untuk situs ini lalu coba lagi.');
    if (error.name === 'NotFoundError') throw new Error('Kamera tidak ditemukan di perangkat ini.');
    if (error.name === 'Error') throw error;
    throw new Error('Kamera tidak bisa dibuka. Tutup aplikasi lain yang memakai kamera lalu coba lagi.');
  }
}

export async function startPreview(video, timeoutMs = 10000) {
  let timer;
  let poll;
  try {
    await new Promise((resolve, reject) => {
      // Metadata bisa sudah dimuat sebelum play() selesai. Periksa frame
      // langsung, termasuk jika browser tidak mengirim event berikutnya.
      const check = () => {
        if (!video.paused && video.readyState >= 2 && video.videoWidth && video.videoHeight) resolve();
      };
      timer = setTimeout(() => reject(new Error(
        'Video kamera belum muncul. Tutup tab lain yang memakai kamera lalu coba lagi di browser utama.'
      )), timeoutMs);
      poll = setInterval(check, 100);
      video.play().then(check, () => reject(new Error(
        'Pratinjau kamera gagal diputar. Buka tautan langsung di Safari atau Chrome lalu coba lagi.'
      )));
    });
  } finally {
    clearTimeout(timer);
    clearInterval(poll);
  }
}
