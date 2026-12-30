import { css, glow, noise, type RGB } from "@/components/drive/scene";
import { stopping, type Decoy, type Sim, type Thing } from "@/lib/brake";

/** Metres. The car keeps left: its two lanes run from -4.6 to 4.6, the other side starts at 10. */
const EDGE = 4.6, SEE = 420, BACK = 2.2;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: RGB, b: RGB, k: number) => a.map((v, i) => v + (b[i] - v) * k) as RGB;
const LAND: RGB = [17, 18, 21], MIST: RGB = [92, 97, 104];
type G = CanvasRenderingContext2D;
export type Extra = { clock: number; still: boolean; line: boolean; reaction: number };

export class BrakeScene {
  private g: G;
  private w = 1; private h = 1; private f = 1; private sky = 1;
  private white = glow(128, [[0, "rgb(255 255 255 / 1)"], [0.1, "rgb(236 242 255 / .85)"], [0.35, "rgb(200 214 240 / .2)"], [1, "rgb(200 214 240 / 0)"]]);
  private pool = glow(256, [[0, "rgb(255 236 196 / .8)"], [0.3, "rgb(255 226 176 / .42)"], [0.65, "rgb(255 220 170 / .12)"], [1, "rgb(255 220 170 / 0)"]]);
  private canvas: HTMLCanvasElement;
  private font: string;
  private nose = 0;

  constructor(canvas: HTMLCanvasElement, font: string) {
    this.canvas = canvas; this.font = font;
    this.g = canvas.getContext("2d", { alpha: false })!;
  }

  resize(w: number, h: number, low = 0.44) {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    this.w = w; this.h = h;
    this.canvas.width = Math.round(w * ratio); this.canvas.height = Math.round(h * ratio);
    this.g.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.f = Math.max(w * 0.9, h * 1.15);
    this.sky = Math.round(h * low);
  }

  draw(sim: Sim, { clock, still, line, reaction }: Extra) {
    // You sit a little behind the nose of the car.
    const { g, w, h, f } = this, { stretch } = sim, s = sim.s - BACK, light = sim.light + BACK;
    const rain = stretch.weather === "rain", fog = stretch.weather === "fog", eye = stretch.truck ? 2.5 : 1.35;
    // The nose goes down when you brake.
    this.nose += (clamp(sim.slowing / 8, -0.3, 1) - this.nose) * 0.12;
    const sky = this.sky - (still ? 0 : this.nose * h * 0.014) + (still || sim.v < 1 ? 0 : Math.sin(clock * 21) * 0.0007 * h * (sim.v / 30));

    // Gentle bends, only for the eye.
    const way = (m: number) => 7 * Math.sin(m / 190) + 3 * Math.sin(m / 83 + 1);
    const here = way(s), turn = (way(s + 1) - way(s - 1)) / 2;
    const lean = (z: number) => way(s + z) - here - turn * z;
    const X = (at: number, z: number) => w / 2 + ((at + lean(z) - sim.x) * f) / z;
    const Y = (up: number, z: number) => sky + ((eye - up) * f) / z;
    const lit = (z: number) => (z > light * 1.05 ? 0 : clamp((light * 1.05 - z) / (light * 0.1)) * (0.42 + 0.58 * (1 - z / light)) * clamp(0.45 + z / 14));
    const veil = (z: number) => (fog ? clamp((z / (light * 1.08)) ** 1.5) : 0);
    const tone = (c: RGB, z: number, k: number) => css(mix(c.map((v) => v * k) as RGB, MIST, veil(z) * 0.62));

    // Sky
    const air = g.createLinearGradient(0, 0, 0, sky);
    const set: [RGB, RGB, RGB] = fog ? [[34, 37, 42], [52, 56, 62], mix(MIST, [40, 42, 46], 0.42)] : rain ? [[10, 11, 14], [17, 19, 23], [34, 37, 43]] : [[11, 13, 18], [23, 26, 34], [58, 62, 72]];
    air.addColorStop(0, css(set[0])); air.addColorStop(0.62, css(set[1])); air.addColorStop(1, css(set[2]));
    g.fillStyle = air; g.fillRect(0, 0, w, h);
    const pan = turn * f * 0.6;
    if (!fog && !rain) {
      g.fillStyle = "#f4f1e6";
      for (let i = 0; i < 150; i++) {
        g.globalAlpha = (0.2 + 0.65 * noise(i + 500)) * (still ? 0.9 : 0.8 + 0.2 * Math.sin(clock * 2 + i));
        const big = noise(i + 900) > 0.9 ? 2.2 : 1.3;
        g.fillRect(noise(i) * w * 1.3 - w * 0.15 - pan * 0.4, noise(i + 300) * sky * 0.86, big, big);
      }
      g.globalAlpha = 1;
    }
    if (!fog) {
      // Far trees and a village
      g.fillStyle = css(LAND, rain ? 0.8 : 1.05); g.beginPath(); g.moveTo(-9, sky + 3);
      for (let i = -1; i <= 90; i++) { const px = (i / 90) * w * 1.4 - w * 0.2 - pan; g.lineTo(px, sky - 2 - noise(i + 12) * h * 0.016 - (noise(Math.floor(i / 5)) > 0.55 ? h * 0.014 : 0)); }
      g.lineTo(w + 9, sky + 3); g.fill();
      g.fillStyle = "#ffcf87";
      for (let i = 0; i < 16; i++) { g.globalAlpha = rain ? 0.25 : 0.5; g.fillRect(noise(i + 60) * w * 1.3 - w * 0.1 - pan, sky - 1 - noise(i + 70) * h * 0.006, 1.6, 1.6); }
      g.globalAlpha = 1;
    }

    // Land and road, far to near
    const near = (eye * f) / (h - sky + 8);
    if (fog) { const low = g.createLinearGradient(0, sky, 0, sky + h * 0.16); low.addColorStop(0, css(set[2])); low.addColorStop(1, css(mix(LAND, MIST, 0.35))); g.fillStyle = low; } else g.fillStyle = css(LAND);
    g.fillRect(0, sky, w, h - sky);
    const strip = (l: number, r: number, z1: number, z2: number, up = 0) => { g.beginPath(); g.moveTo(X(l, z2), Y(up, z2)); g.lineTo(X(r, z2), Y(up, z2)); g.lineTo(X(r, z1), Y(up, z1)); g.lineTo(X(l, z1), Y(up, z1)); g.closePath(); g.fill(); };
    const cuts: number[] = [];
    for (let z = near; z < SEE; z *= 1.07) cuts.push(z);
    cuts.push(SEE);
    const wet = rain ? 0.72 : 1;
    for (let i = cuts.length - 2; i >= 0; i--) {
      const z = cuts[i], z2 = cuts[i + 1] * 1.006, k = lit(z), spill = lit(z) * 0.55;
      if (fog && z > light * 1.08) continue;
      if (fog) g.globalAlpha = clamp(1.7 * (1 - z / (light * 1.08)));
      g.fillStyle = tone([46, 44, 36], z, 0.42 + spill * 1.1); strip(-30, -EDGE - 1, z, z2); strip(EDGE + 0.5, 10, z, z2);
      g.fillStyle = tone([66, 67, 69], z, (0.42 + k * 1.15) * wet); strip(-EDGE - 1, EDGE + 0.5, z, z2);
      g.fillStyle = tone([66, 67, 69], z, 0.42 + spill * 0.5); strip(10, 19, z, z2);
      const paint = 0.16 + k * 0.92;
      g.fillStyle = tone([251, 250, 246], z, paint); strip(-EDGE, -EDGE + 0.15, z, z2 * 1.01);
      g.fillStyle = tone([255, 201, 31], z, paint); strip(EDGE - 0.15, EDGE, z, z2 * 1.01); strip(10.1, 10.25, z, z2 * 1.01);
    }
    g.globalAlpha = 1;
    for (let m = Math.ceil((s + near) / 12) * 12; m < s + 200; m += 12) {
      const z = m - s; if (fog && z > light * 1.2) continue;
      g.fillStyle = tone([251, 250, 246], z, 0.16 + lit(z) * 0.92); strip(-0.07, 0.07, z, z + 4.5);
    }
    // The patch of road right in front of the car
    g.globalCompositeOperation = "lighter"; g.globalAlpha = fog ? 0.1 : 0.2;
    const reach = sky + (eye * f) / Math.min(light, 60);
    g.drawImage(this.pool, w * 0.5 - w * 0.62, reach - h * 0.03, w * 1.24, (h - reach) * 1.3);
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;

    // The lamps shine forward. The sides stay dark.
    if (!fog) for (const side of [0, 1]) {
      const dark = g.createLinearGradient(side ? w : 0, 0, side ? w * 0.56 : w * 0.44, 0);
      for (const [k, a] of [[0, 0.82], [0.3, 0.55], [0.55, 0.28], [0.78, 0.09], [1, 0]]) dark.addColorStop(k, `rgb(9 10 12 / ${a})`);
      g.fillStyle = dark; g.fillRect(side ? w * 0.56 : 0, sky, w * 0.44 + 1, h - sky);
    }

    // The help line: where you would stop
    let sign: (() => void) | null = null;
    if (line && sim.v > 1.5) {
      const z = stopping(sim.v, stretch.grip, reaction) + BACK, ok = z - BACK <= sim.clear + 1;
      if (z > near && z < 230) {
        const y = Y(0, z), thick = Math.max(3, (0.9 * f * eye) / (z * z) + 2.5), l = X(-EDGE, z), r = X(EDGE, z);
        g.fillStyle = ok ? "#ffc91f" : "#ff5a4d"; g.fillRect(l, y - thick / 2, r - l, thick);
        g.fillRect(l - 2, y - 13, 4, 13 + thick / 2); g.fillRect(r - 2, y - 13, 4, 13 + thick / 2);
        // Drawn last, so that trees never cover the words
        if (!sim.things.some((o) => o.seen && !o.gone && o.s > sim.s)) sign = () => {
          g.font = `800 ${clamp(w / 60, 15, 19)}px ${this.font}`; g.textAlign = "center";
          const words = ok ? "You would stop here" : "You would stop here, in the dark", wide = g.measureText(words).width + 18, mid = clamp((l + r) / 2, wide / 2 + 8, w - wide / 2 - 8);
          g.fillStyle = "#1f2226"; g.globalAlpha = 0.88; g.beginPath(); g.roundRect(mid - wide / 2, y - 45, wide, 27, 6); g.fill(); g.globalAlpha = 1;
          g.fillStyle = ok ? "#ffc91f" : "#ff8a80"; g.fillText(words, mid, y - 25);
        };
      }
    }

    // Everything standing up, far to near
    const all: { z: number; paint: () => void }[] = [];
    const add = (z: number, paint: (u: number, cx: number, base: number) => void, at: number) => { if (z > Math.max(1.1, near * 0.5) && z < SEE) all.push({ z, paint: () => paint(f / z, X(at, z), Y(0, z)) }); };
    const hide = (z: number, paint: () => void, least = 0) => {
      const a = Math.max(least, fog ? clamp(1.22 - (z / light) ** 2.4) : clamp((light * 1.05 - z) / (light * 0.07)));
      if (a <= 0) return; g.globalAlpha = a; paint(); g.globalAlpha = 1;
    };
    for (let m = Math.ceil((s + 2) / 11) * 11; m < s + 300; m += 11) {
      const r = noise(m); if (r > 0.62) continue;
      const at = noise(m + 1) < 0.5 ? -13 - noise(m + 2) * 30 : 24 + noise(m + 2) * 30, tall = 3 + noise(m + 3) * 5, z = m - s;
      add(z, (u, cx, base) => {
        if (fog && z > light * 1.3) return;
        g.fillStyle = tone([26, 31, 24], z, 0.62 + lit(z) * 1.3); g.beginPath();
        g.rect(cx - 0.12 * u, base - tall * 0.5 * u, 0.24 * u, tall * 0.5 * u);
        g.ellipse(cx, base - tall * 0.68 * u, tall * 0.36 * u, tall * 0.33 * u, 0, 0, 7); g.ellipse(cx + tall * 0.2 * u, base - tall * 0.55 * u, tall * 0.26 * u, tall * 0.22 * u, 0, 0, 7);
        g.fill();
      }, at);
    }
    for (let m = Math.ceil((s + 2) / 52) * 52; m < s + 300; m += 52) { const z = m - s; add(z, (u, cx) => {
      if (fog && z > light * 1.3) return;
      g.strokeStyle = tone([92, 96, 102], z, 0.35 + lit(z) * 0.9); g.lineWidth = Math.max(0.7, 0.16 * u);
      g.beginPath(); g.moveTo(cx, Y(0, z)); g.lineTo(cx, Y(8, z)); g.moveTo(cx - 1.1 * u, Y(7.3, z)); g.lineTo(cx + 1.1 * u, Y(7.3, z)); g.stroke();
    }, -11.5); }
    for (let m = Math.ceil((s + 2) / 200) * 200; m < s + 200; m += 200) { const z = m - s; add(z, (u, cx, b) => hide(z, () => {
      const r = 0.36 * u, k = 0.3 + lit(z) * 0.75;
      g.fillStyle = tone([251, 250, 246], z, k); g.beginPath(); g.moveTo(cx - r, b); g.lineTo(cx - r, b - 0.7 * u); g.arc(cx, b - 0.7 * u, r, Math.PI, 0); g.lineTo(cx + r, b); g.fill();
      g.fillStyle = tone([255, 201, 31], z, k); g.beginPath(); g.arc(cx, b - 0.7 * u, r, Math.PI, 0); g.fill();
    }), -6.2); }
    // The end of the stretch: a green board over the road
    { const z = sim.length - s; add(z, (u) => {
      if (z > 260 || (fog && z > light * 1.2)) return;
      const l = X(-6.2, z), r = X(5.8, z), top = Y(7.4, z), low = Y(5.2, z), k = 0.5 + lit(z) * 0.6;
      g.fillStyle = tone([120, 124, 130], z, k * 0.8); g.fillRect(l - 0.14 * u, top, 0.28 * u, Y(0, z) - top); g.fillRect(r - 0.14 * u, top, 0.28 * u, Y(0, z) - top);
      g.fillStyle = tone([0, 103, 63], z, k); g.beginPath(); g.roundRect(l + 0.5 * u, top, r - l - u, low - top, 0.22 * u); g.fill();
      g.strokeStyle = g.fillStyle = tone([255, 255, 255], z, k); g.lineWidth = Math.max(0.6, 0.07 * u); g.beginPath(); g.roundRect(l + 0.65 * u, top + 0.15 * u, r - l - 1.3 * u, low - top - 0.3 * u, 0.16 * u); g.stroke();
      if (u < 4) return;
      g.textAlign = "center"; g.font = `800 ${1.2 * u}px ${this.font}`; g.fillText("Arrived", (l + r) / 2, low - 0.68 * u);
    }, 0); }
    for (const d of sim.decoys) { const z = d.s - s; add(z, (u, cx, base) => hide(z, () => decoy(g, d, cx, base, u, (c, k = 1) => tone(c, z, (0.28 + lit(z) * 0.62) * k))), d.x); }
    for (const o of sim.things) {
      const z = o.s - s; if (o.gone) continue;
      add(z, (u, cx, base) => hide(z, () => thing(g, o, cx, base, u, (c, k = 1) => tone(c, z, (0.32 + lit(z) * 0.68) * k), clock, fog), o.seen && !fog ? 0.24 : 0), o.x);
    }
    for (const c of sim.convoys) if (c.on) c.cars.forEach((k) => { const z = k - s; add(z, (u) => {
      if (fog && z > 90) return;
      const y = Y(0.75, z), size = clamp(3 * u, 5, 210);
      if (z < 60) { g.fillStyle = css([30, 32, 36]); const l = X(12.2, z), r = X(14.1, z); g.beginPath(); g.roundRect(l, Y(1.5, z), r - l, Y(0.2, z) - Y(1.5, z), 0.3 * u); g.fill(); }
      g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.8;
      for (const o of [12.4, 13.9]) g.drawImage(this.white, X(o, z) - size / 2, y - size / 2, size, size);
      if (rain) { g.globalAlpha = 0.24; g.drawImage(this.white, X(13.1, z) - size * 0.4, Y(0, z) - size * 0.1, size * 0.8, size * 1.7); }
      g.globalAlpha = 0.1; const wide = size * 4; g.drawImage(this.white, X(13.1, z) - wide / 2, y - wide / 2, wide, wide);
      g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    }, 13); });
    all.sort((a, b) => b.z - a.z).forEach((o) => o.paint());
    (sign as (() => void) | null)?.();

    if (fog) {
      // The lamps light the fog itself.
      const haze = g.createLinearGradient(0, sky - h * 0.2, 0, h), a = clamp(1.25 - light / 60, 0.4, 0.8);
      haze.addColorStop(0, "rgb(120 126 134 / 0)"); haze.addColorStop(0.28, `rgb(138 143 150 / ${0.5 * a})`); haze.addColorStop(1, "rgb(120 126 134 / 0.02)");
      g.fillStyle = haze; g.fillRect(0, 0, w, h);
      if (!still) for (let i = 0; i < 5; i++) { const z = 9 + ((noise(i) * 60 - s * 0.9) % 60 + 60) % 60, size = (9 * f) / z; g.globalAlpha = 0.05 * clamp(z / 25); g.drawImage(this.white, X(noise(i + 4) * 16 - 8, z) - size, Y(1.4, z) - size / 2, size * 2, size); }
      g.globalAlpha = 1;
    }
    if (rain) this.rain(clock, sim.v, still);
    this.cabin(sim, clock, still);
  }

  private rain(clock: number, v: number, still: boolean) {
    const { g, w, h, sky } = this, n = still ? 40 : 130;
    g.strokeStyle = "rgb(206 216 230 / .3)"; g.lineWidth = 1.2; g.beginPath();
    for (let i = 0; i < n; i++) {
      const k = still ? noise(i + 5) : (noise(i + 5) + clock * (0.9 + noise(i) * 0.8)) % 1, a = noise(i + 20 + (still ? 0 : Math.floor(noise(i + 5) + clock * (0.9 + noise(i) * 0.8)))) * 6.283;
      const r = 30 + k * k * Math.hypot(w, h) * 0.62, long = 8 + k * (16 + v * 1.2), cx = w / 2, cy = sky - h * 0.04;
      g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.lineTo(cx + Math.cos(a) * (r + long), cy + Math.sin(a) * (r + long));
    }
    g.stroke();
    if (still) return;
    // The wipers
    const sweep = 0.5 - 0.5 * Math.cos(clock * 5.2), long = Math.min(w * 0.42, h * 0.62);
    g.strokeStyle = "rgb(8 9 11 / .82)"; g.lineWidth = Math.max(4, w * 0.005); g.lineCap = "round"; g.beginPath();
    for (const px of [w * 0.2, w * 0.62]) { const a = -0.18 - sweep * 1.75; g.moveTo(px, h + 6); g.lineTo(px + Math.cos(a) * long, h + 6 + Math.sin(a) * long); }
    g.stroke(); g.lineCap = "butt";
  }

  /** The bonnet, or the painted fringe over a truck's windscreen. */
  private cabin(sim: Sim, clock: number, still: boolean) {
    const { g, w, h } = this, y = h * 0.93;
    if (!sim.stretch.truck) {
      const hood = g.createLinearGradient(0, y - h * 0.03, 0, h);
      hood.addColorStop(0, "#33373d"); hood.addColorStop(0.35, "#1c1e22"); hood.addColorStop(1, "#111215");
      g.fillStyle = hood; g.beginPath(); g.moveTo(-9, h + 2); g.lineTo(-9, y + h * 0.045); g.quadraticCurveTo(w * 0.24, y - h * 0.012, w / 2, y - h * 0.012); g.quadraticCurveTo(w * 0.76, y - h * 0.012, w + 9, y + h * 0.045); g.lineTo(w + 9, h + 2); g.fill();
      return;
    }
    g.fillStyle = "#15171a"; g.fillRect(0, y + h * 0.02, w, h);
    g.fillStyle = "#7d1a20"; g.fillRect(0, y + h * 0.02, w, 5);
    const step = Math.max(26, w / 34), top = 0, n = Math.ceil(w / step);
    g.fillStyle = "#5e1318"; g.fillRect(0, top, w, 9);
    for (let i = 0; i <= n; i++) {
      const cx = i * step + step / 2, swing = still ? 0 : Math.sin(clock * 3 + i * 0.6) * 2.4 * (0.4 + sim.slowing / 8), k = 0.62;
      g.fillStyle = css(([[196, 22, 28], [255, 201, 31], [31, 138, 91], [47, 91, 134]] as RGB[])[i % 4], k);
      g.beginPath(); g.moveTo(cx - step * 0.48, 9); g.lineTo(cx + step * 0.48, 9); g.lineTo(cx + swing, 9 + step * 0.72); g.fill();
      g.beginPath(); g.arc(cx + swing * 1.2, 9 + step * 0.84, step * 0.13, 0, 7); g.fill();
    }
  }
}

type Tone = (c: RGB, k?: number) => string;
function wheel(g: G, x: number, y: number, r: number) { g.fillStyle = "#0b0c0e"; g.beginPath(); g.ellipse(x, y, r, r, 0, 0, 7); g.fill(); }
const RED: RGB = [176, 32, 42], GOLD: RGB = [255, 201, 31], GREEN: RGB = [31, 138, 91], BLUE: RGB = [47, 104, 158], CREAM: RGB = [240, 236, 222];

/** The back of a painted truck, seen from the road. */
function truckBack(g: G, cx: number, b: number, u: number, c: Tone) {
  const l = cx - 1.25 * u, w = 2.5 * u;
  for (const o of [-0.95, 0.95]) { g.fillStyle = "#0b0c0e"; g.fillRect(cx + (o - 0.28) * u, b - 0.95 * u, 0.56 * u, 0.95 * u); }
  g.fillStyle = c([40, 42, 46]); g.fillRect(l + 0.1 * u, b - 1.05 * u, w - 0.2 * u, 0.3 * u);
  g.fillStyle = c(RED); g.fillRect(l, b - 3.1 * u, w, 2.15 * u);
  g.fillStyle = c(CREAM); g.fillRect(l + 0.14 * u, b - 2.96 * u, w - 0.28 * u, 1.1 * u);
  for (let i = 0; i < 3; i++) { // three painted panels
    const px = l + (0.52 + i * 0.73) * u, py = b - 2.41 * u;
    g.fillStyle = c(i === 1 ? BLUE : GREEN); g.beginPath(); g.moveTo(px, py - 0.46 * u); g.lineTo(px + 0.32 * u, py); g.lineTo(px, py + 0.46 * u); g.lineTo(px - 0.32 * u, py); g.fill();
    g.fillStyle = c(GOLD); g.beginPath(); g.arc(px, py, 0.15 * u, 0, 7); g.fill();
  }
  for (let i = 0; i < 7; i++) { g.fillStyle = c(i % 2 ? GOLD : BLUE); g.fillRect(l + (0.1 + i * 0.335) * u, b - 1.74 * u, 0.29 * u, 0.24 * u); }
  g.fillStyle = c(GREEN); g.fillRect(l + 0.12 * u, b - 1.42 * u, w - 0.24 * u, 0.34 * u);
  // the crown
  g.fillStyle = c(GOLD); g.beginPath(); g.moveTo(l, b - 3.1 * u); g.quadraticCurveTo(cx - 0.6 * u, b - 3.2 * u, cx, b - 3.66 * u); g.quadraticCurveTo(cx + 0.6 * u, b - 3.2 * u, l + w, b - 3.1 * u); g.fill();
  g.strokeStyle = c([150, 150, 150], 0.8); g.lineWidth = Math.max(0.6, 0.03 * u); g.beginPath();
  for (let i = 0; i < 9; i++) { const px = l + (0.2 + i * 0.262) * u; g.moveTo(px, b - 0.95 * u); g.lineTo(px, b - 0.62 * u); } g.stroke();
}
/** Sugarcane on a trolley, wider than the wood it lies on. */
function trolleyBack(g: G, cx: number, b: number, u: number, c: Tone) {
  for (const o of [-0.85, 0.85]) { g.fillStyle = "#0b0c0e"; g.fillRect(cx + (o - 0.17) * u, b - 0.9 * u, 0.34 * u, 0.9 * u); }
  g.fillStyle = c([112, 104, 62]); g.beginPath(); g.moveTo(cx - 1.2 * u, b - 0.85 * u); g.quadraticCurveTo(cx - 1.75 * u, b - 2 * u, cx - 1.05 * u, b - 2.95 * u); g.quadraticCurveTo(cx, b - 3.35 * u, cx + 1.05 * u, b - 2.95 * u); g.quadraticCurveTo(cx + 1.75 * u, b - 2 * u, cx + 1.2 * u, b - 0.85 * u); g.fill();
  if (u > 5) for (let i = 0; i < 44; i++) { // cut ends of the cane
    const a = noise(i + 3) * 6.283, r = Math.sqrt(noise(i + 60));
    g.fillStyle = c(noise(i) > 0.5 ? [176, 164, 104] : [78, 84, 46]); g.beginPath(); g.arc(cx + Math.cos(a) * r * 1.2 * u, b - 1.98 * u + Math.sin(a) * r * 0.98 * u, 0.09 * u, 0, 7); g.fill();
  }
  g.fillStyle = c([96, 62, 38]); g.fillRect(cx - 1.2 * u, b - 1.15 * u, 2.4 * u, 0.32 * u);
  g.strokeStyle = c([112, 104, 62], 0.9); g.lineWidth = Math.max(0.6, 0.045 * u); g.beginPath();
  for (let i = 0; i < 9; i++) { const px = cx + (i - 4) * 0.33 * u; g.moveTo(px, b - 1.4 * u); g.lineTo(px + (i - 4) * 0.05 * u, b - 0.6 * u); } g.stroke();
}
function person(g: G, cx: number, b: number, u: number, c: Tone, step: number, look: number) {
  const cloth: RGB = look % 2 ? [196, 190, 172] : [122, 150, 158];
  g.strokeStyle = c(cloth, 0.8); g.lineWidth = 0.19 * u; g.lineCap = "round"; g.beginPath();
  g.moveTo(cx, b - 0.75 * u); g.lineTo(cx + step * 0.3 * u, b - 0.08 * u); g.moveTo(cx, b - 0.75 * u); g.lineTo(cx - step * 0.3 * u, b - 0.08 * u); g.stroke(); g.lineCap = "butt";
  g.fillStyle = c(cloth); g.beginPath(); g.moveTo(cx - 0.2 * u, b - 1.42 * u); g.lineTo(cx + 0.2 * u, b - 1.42 * u); g.lineTo(cx + 0.27 * u, b - 0.55 * u); g.lineTo(cx - 0.27 * u, b - 0.55 * u); g.fill();
  g.fillStyle = c([110, 66, 48]); g.beginPath(); g.moveTo(cx - 0.22 * u, b - 1.44 * u); g.lineTo(cx + 0.22 * u, b - 1.44 * u); g.lineTo(cx + 0.12 * u, b - 0.95 * u); g.lineTo(cx - 0.24 * u, b - 1.05 * u); g.fill();
  g.fillStyle = c([176, 128, 96]); g.beginPath(); g.arc(cx + 0.03 * u, b - 1.58 * u, 0.13 * u, 0, 7); g.fill();
  g.fillStyle = c([34, 26, 22]); g.beginPath(); g.arc(cx - 0.01 * u, b - 1.62 * u, 0.135 * u, 2.6, 6.4); g.fill();
}
function buffalo(g: G, cx: number, b: number, u: number, c: Tone, step: number) {
  const skin: RGB = [66, 62, 62];
  g.strokeStyle = c(skin, 0.8); g.lineWidth = 0.17 * u; g.beginPath();
  for (const [o, k] of [[-0.85, 1], [-0.62, -1], [0.5, 1], [0.72, -1]]) { g.moveTo(cx + o * u, b - 0.7 * u); g.lineTo(cx + (o + step * k * 0.13) * u, b); } g.stroke();
  g.fillStyle = c(skin); g.beginPath(); g.ellipse(cx - 0.08 * u, b - 0.98 * u, 1.06 * u, 0.44 * u, 0, 0, 7); g.fill();
  g.beginPath(); g.ellipse(cx + 1.12 * u, b - 1.16 * u, 0.36 * u, 0.2 * u, 0.42, 0, 7); g.fill();
  g.strokeStyle = c([150, 142, 126]); g.lineWidth = Math.max(0.7, 0.06 * u); g.beginPath(); g.arc(cx + 0.86 * u, b - 1.36 * u, 0.2 * u, 2.4, 5.4); g.stroke();
  g.strokeStyle = c(skin, 0.8); g.beginPath(); g.moveTo(cx - 1.1 * u, b - 1.1 * u); g.lineTo(cx - 1.2 * u, b - 0.5 * u); g.stroke();
  g.fillStyle = c([255, 240, 190], 1.1); g.beginPath(); g.arc(cx + 1.14 * u, b - 1.24 * u, Math.max(0.8, 0.04 * u), 0, 7); g.fill();
}
/** A rickshaw from the front, its one lamp dead. */
function rickshaw(g: G, cx: number, b: number, u: number, c: Tone) {
  for (const o of [-0.5, 0.5]) { g.fillStyle = "#0b0c0e"; g.fillRect(cx + (o - 0.07) * u, b - 0.42 * u, 0.14 * u, 0.42 * u); }
  wheel(g, cx, b - 0.2 * u, 0.1 * u); g.fillRect(cx - 0.07 * u, b - 0.44 * u, 0.14 * u, 0.44 * u);
  g.fillStyle = c(GREEN); g.beginPath(); g.roundRect(cx - 0.65 * u, b - 0.95 * u, 1.3 * u, 0.62 * u, 0.16 * u); g.fill();
  g.fillStyle = c(GOLD); g.beginPath(); g.roundRect(cx - 0.62 * u, b - 1.76 * u, 1.24 * u, 0.86 * u, [0.3 * u, 0.3 * u, 0.04 * u, 0.04 * u]); g.fill();
  g.fillStyle = c([44, 52, 60]); g.beginPath(); g.roundRect(cx - 0.5 * u, b - 1.6 * u, u, 0.62 * u, 0.1 * u); g.fill();
  g.fillStyle = c([176, 128, 96], 0.6); g.beginPath(); g.arc(cx, b - 1.24 * u, 0.13 * u, 0, 7); g.fill();
  g.fillStyle = c([150, 154, 158]); g.beginPath(); g.arc(cx, b - 0.72 * u, 0.13 * u, 0, 7); g.fill();
}
function turning(g: G, cx: number, b: number, u: number, c: Tone, t: number, red: (x: number, y: number) => void) {
  if (t < 4.4) { // side on, nose to the left
    const paint: RGB = [214, 212, 204];
    g.fillStyle = c(paint); g.beginPath(); g.moveTo(cx - 2.1 * u, b - 0.35 * u); g.lineTo(cx - 2.05 * u, b - 0.78 * u); g.lineTo(cx - 1.05 * u, b - 0.92 * u); g.lineTo(cx - 0.55 * u, b - 1.42 * u); g.lineTo(cx + 1.05 * u, b - 1.42 * u); g.lineTo(cx + 1.55 * u, b - 0.95 * u); g.lineTo(cx + 2.1 * u, b - 0.88 * u); g.lineTo(cx + 2.1 * u, b - 0.35 * u); g.fill();
    g.fillStyle = c([40, 48, 56]); g.beginPath(); g.moveTo(cx - 0.86 * u, b - 0.94 * u); g.lineTo(cx - 0.48 * u, b - 1.32 * u); g.lineTo(cx + 0.2 * u, b - 1.32 * u); g.lineTo(cx + 0.2 * u, b - 0.94 * u); g.fill(); g.beginPath(); g.moveTo(cx + 0.3 * u, b - 0.94 * u); g.lineTo(cx + 0.3 * u, b - 1.32 * u); g.lineTo(cx + u, b - 1.32 * u); g.lineTo(cx + 1.34 * u, b - 0.94 * u); g.fill();
    for (const o of [-1.3, 1.25]) { wheel(g, cx + o * u, b - 0.32 * u, 0.32 * u); g.fillStyle = c([140, 144, 148]); g.beginPath(); g.arc(cx + o * u, b - 0.32 * u, 0.17 * u, 0, 7); g.fill(); }
    return;
  }
  for (const o of [-0.68, 0.68]) { g.fillStyle = "#0b0c0e"; g.fillRect(cx + (o - 0.11) * u, b - 0.4 * u, 0.22 * u, 0.4 * u); }
  g.fillStyle = c([196, 195, 188]); g.beginPath(); g.roundRect(cx - 0.85 * u, b - 0.95 * u, 1.7 * u, 0.7 * u, 0.12 * u); g.fill();
  g.fillStyle = c([60, 62, 66]); g.beginPath(); g.roundRect(cx - 0.86 * u, b - 0.45 * u, 1.72 * u, 0.22 * u, 0.06 * u); g.fill();
  g.fillStyle = c([240, 238, 230]); g.fillRect(cx - 0.24 * u, b - 0.68 * u, 0.48 * u, 0.13 * u);
  g.strokeStyle = c([130, 130, 126]); g.lineWidth = Math.max(0.5, 0.012 * u); g.beginPath(); g.moveTo(cx - 0.6 * u, b - 0.94 * u); g.lineTo(cx - 0.55 * u, b - 0.5 * u); g.lineTo(cx + 0.55 * u, b - 0.5 * u); g.lineTo(cx + 0.6 * u, b - 0.94 * u); g.stroke();
  g.beginPath(); g.moveTo(cx - 0.74 * u, b - 0.92 * u); g.lineTo(cx - 0.56 * u, b - 1.42 * u); g.lineTo(cx + 0.56 * u, b - 1.42 * u); g.lineTo(cx + 0.74 * u, b - 0.92 * u); g.fill();
  g.fillStyle = c([40, 48, 56]); g.beginPath(); g.moveTo(cx - 0.62 * u, b - 0.96 * u); g.lineTo(cx - 0.48 * u, b - 1.34 * u); g.lineTo(cx + 0.48 * u, b - 1.34 * u); g.lineTo(cx + 0.62 * u, b - 0.96 * u); g.fill();
  red(cx - 0.68 * u, b - 0.76 * u); red(cx + 0.68 * u, b - 0.76 * u);
}
function thing(g: G, o: Thing, cx: number, b: number, u: number, c: Tone, clock: number, fog: boolean) {
  const step = Math.sin((o.t || clock) * 5.5);
  g.fillStyle = "rgb(0 0 0 / .4)"; g.beginPath(); g.ellipse(cx, b, (o.kind === "person" ? 0.4 : o.kind === "uturn" && o.t < 4.4 ? 2.2 : 1.3) * u, 0.07 * u + 1, 0, 0, 7); g.fill();
  if (o.kind === "truck") truckBack(g, cx, b, u, c);
  else if (o.kind === "trolley") trolleyBack(g, cx, b, u, c);
  else if (o.kind === "person") person(g, cx, b, u, c, step, o.id);
  else if (o.kind === "animal") buffalo(g, cx, b, u * (o.with === undefined ? 1 : 0.86), c, step);
  else if (o.kind === "rickshaw") rickshaw(g, cx, b, u, c);
  else turning(g, cx, b, u, c, o.t, (x, y) => { g.fillStyle = fog ? "#c8323a" : "#ff4a44"; g.fillRect(x - 0.13 * u, y - 0.07 * u, 0.26 * u, 0.14 * u); });
}
function decoy(g: G, d: Decoy, cx: number, b: number, u: number, c: Tone) {
  if (d.kind === "standing") return person(g, cx, b, u, c, 0.25, Math.round(d.s));
  if (d.kind === "parked") return truckBack(g, cx - 0.6 * u, b, u, c);
  for (const [o, k] of [[-1, 1], [0.5, 0.86]]) { // two goats
    const x = cx + o * u; g.strokeStyle = c([150, 132, 108], 0.8); g.lineWidth = 0.07 * u; g.beginPath();
    for (const q of [-0.28, -0.18, 0.18, 0.28]) { g.moveTo(x + q * u, b - 0.35 * u * k); g.lineTo(x + q * u, b); } g.stroke();
    g.fillStyle = c(o < 0 ? [168, 150, 124] : [96, 78, 64]); g.beginPath(); g.ellipse(x, b - 0.5 * u * k, 0.38 * u * k, 0.18 * u * k, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(x + 0.42 * u * k, b - 0.72 * u * k, 0.13 * u, 0.09 * u, 0.6, 0, 7); g.fill();
  }
}
