/** The engine is filtered noise. Each lamp that goes by rings one soft note. */
export class DriveSound {
  private ctx = new AudioContext();
  private out = this.ctx.createGain();
  private hum = this.ctx.createGain();
  private low = this.ctx.createBiquadFilter();
  constructor() {
    const { ctx } = this, noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = noise.getChannelData(0);
    let v = 0;
    for (let i = 0; i < d.length; i++) { v = (v + (Math.random() * 2 - 1) * 0.05) / 1.02; d[i] = v * 3; }
    const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
    this.low.type = "lowpass"; this.low.frequency.value = 180;
    this.hum.gain.value = 0; this.out.gain.value = 0.5;
    src.connect(this.low).connect(this.hum).connect(this.out).connect(ctx.destination); src.start();
  }
  speed(share: number) {
    const now = this.ctx.currentTime;
    this.hum.gain.setTargetAtTime(share * 0.55, now, 0.25); this.low.frequency.setTargetAtTime(110 + share * 260, now, 0.25);
  }
  lamp(i: number) {
    const { ctx } = this, note = [293.7, 349.2, 392, 440, 523.3][i % 5], o = ctx.createOscillator(), g = ctx.createGain(), now = ctx.currentTime;
    o.type = "sine"; o.frequency.value = note; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(0.16, now + 0.02); g.gain.exponentialRampToValueAtTime(0.0008, now + 2.6);
    o.connect(g).connect(this.out); o.start(now); o.stop(now + 2.7);
  }
  close() { void this.ctx.close(); }
}
