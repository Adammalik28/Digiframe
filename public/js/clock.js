const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Estimasi selisih jam device terhadap jam server (gaya NTP).
 * Dari beberapa sampel ping, dipakai sampel dengan RTT terkecil karena paling akurat.
 */
export class ClockSync {
  #offset = 0;

  get offset() {
    return this.#offset;
  }

  /** Waktu server saat ini (ms epoch) menurut estimasi. */
  now() {
    return Date.now() + this.#offset;
  }

  async sync(signaling, samples = 7) {
    let best = null;
    for (let id = 0; id < samples; id++) {
      const t0 = Date.now();
      signaling.send('time-ping', { t0, id });
      let pong;
      try {
        pong = await signaling.waitFor('time-pong', (m) => m.id === id && m.t0 === t0, 2000);
      } catch {
        continue;
      }
      const t1 = Date.now();
      const rtt = t1 - t0;
      const offset = pong.serverTime - (t0 + rtt / 2);
      if (!best || rtt < best.rtt) best = { rtt, offset };
      await sleep(60);
    }
    if (best) this.#offset = best.offset;
    return best;
  }
}
