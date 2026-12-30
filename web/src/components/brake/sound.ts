/** Engine, tyres and rain are filtered noise. The phone is two plain tones. */
export class BrakeSound {
  private ctx = new AudioContext();
  private out = this.ctx.createGain();
  private hum = this.ctx.createGain();
  private low = this.ctx.createBiquadFilter();
  private skid = this.ctx.createGain();
  private rain = this.ctx.createGain();
  private rung = 0;
  constructor() {
    const { ctx } = this, noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), white = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0), e = white.getChannelData(0);
    let v = 0;
    for (let i = 0; i < d.length; i++) { v = (v + (Math.random() * 2 - 1) * 0.05) / 1.02; d[i] = v * 3; }
    for (let i = 0; i < e.length; i++) e[i] = Math.random() * 2 - 1;
    const loop = (buffer: AudioBuffer) => { const s = ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.start(); return s; };
    const band = ctx.createBiquadFilter(), high = ctx.createBiquadFilter();
    band.type = "bandpass"; band.frequency.value = 950; band.Q.value = 3.5; high.type = "highpass"; high.frequency.value = 1800;
    this.low.type = "lowpass"; this.low.frequency.value = 150;
    for (const g of [this.hum, this.skid, this.rain]) g.gain.value = 0;
    this.out.gain.value = 0.5;
    loop(noise).connect(this.low).connect(this.hum).connect(this.out);
    loop(white).connect(band).connect(this.skid).connect(this.out);
    loop(white).connect(high).connect(this.rain).connect(this.out);
    this.out.connect(ctx.destination);
  }
  drive(share: number, slowing: number, wet: boolean, ringing: boolean) {
    const now = this.ctx.currentTime;
    this.hum.gain.setTargetAtTime(0.1 + share * 0.5, now, 0.12); this.low.frequency.setTargetAtTime(100 + share * 330, now, 0.12);
    this.skid.gain.setTargetAtTime(slowing > 2 && share > 0.06 ? 0.05 + share * 0.09 : 0, now, 0.05);
    this.rain.gain.setTargetAtTime(wet ? 0.035 : 0, now, 0.3);
    if (ringing && now - this.rung > 1.1) {
      this.rung = now;
      for (const [hz, at] of [[880, 0], [1108, 0.16], [880, 0.32], [1108, 0.48]]) {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.value = hz;
        g.gain.setValueAtTime(0, now + at); g.gain.linearRampToValueAtTime(0.12, now + at + 0.015); g.gain.exponentialRampToValueAtTime(0.001, now + at + 0.15);
        o.connect(g).connect(this.out); o.start(now + at); o.stop(now + at + 0.16);
      }
    }
  }
  /** Everything goes quiet at once. */
  hush() { const now = this.ctx.currentTime; for (const g of [this.hum, this.skid, this.rain]) { g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(0, now, 0.02); } }
  close() { void this.ctx.close(); }
}
