import type { Route, Way } from "@/lib/drive";

/** Metres. The car keeps left: its own two lanes are around x = 0, the other side is to the right. */
const EYE = 1.9, HALF = 4.6, SEE = 330;
const POST = -7.2;
export type RGB = [number, number, number];
const SKY: { at: number; top: RGB; mid: RGB; low: RGB; land: RGB; far: RGB }[] = [
  { at: 0, top: [44, 47, 58], mid: [112, 78, 80], low: [226, 122, 66], land: [24, 25, 28], far: [66, 52, 58] },
  { at: 0.1, top: [22, 24, 29], mid: [40, 42, 50], low: [112, 84, 82], land: [20, 21, 24], far: [52, 50, 60] },
  { at: 0.2, top: [15, 17, 22], mid: [33, 37, 46], low: [78, 86, 100], land: [19, 20, 23], far: [50, 56, 68] },
  { at: 0.84, top: [15, 17, 22], mid: [33, 37, 46], low: [80, 88, 102], land: [19, 20, 23], far: [50, 56, 68] },
  { at: 0.94, top: [48, 58, 70], mid: [108, 104, 112], low: [214, 142, 104], land: [27, 28, 31], far: [72, 70, 80] },
  { at: 1, top: [112, 142, 160], mid: [214, 186, 160], low: [255, 209, 134], land: [48, 48, 46], far: [122, 116, 120] },
];
export const css = (c: RGB, k = 1) => `rgb(${c.map((v) => Math.round(Math.min(255, v * k))).join(" ")})`;
export const noise = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

export function glow(size: number, stops: [number, string][]) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!, r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, colour] of stops) r.addColorStop(at, colour);
  g.fillStyle = r;
  g.fillRect(0, 0, size, size);
  return c;
}

export class NightDrive {
  private g: CanvasRenderingContext2D;
  private w = 1; private h = 1; private f = 1; private sky = 1;
  private bend: Float32Array;
  private warm = glow(128, [[0, "rgb(255 250 232 / 1)"], [0.08, "rgb(255 226 160 / .95)"], [0.25, "rgb(255 190 92 / .32)"], [1, "rgb(255 170 60 / 0)"]]);
  private pool = glow(256, [[0, "rgb(255 236 196 / .8)"], [0.3, "rgb(255 226 176 / .42)"], [0.65, "rgb(255 220 170 / .12)"], [1, "rgb(255 220 170 / 0)"]]);
  private white = glow(128, [[0, "rgb(255 255 255 / 1)"], [0.1, "rgb(236 242 255 / .85)"], [0.35, "rgb(200 214 240 / .2)"], [1, "rgb(200 214 240 / 0)"]]);

  constructor(private canvas: HTMLCanvasElement, private route: Route, private way: Way, private name: string, private font: string) {
    this.g = canvas.getContext("2d", { alpha: false })!;
    // How sharply the drawn road turns every 10 m, from the way the real road points.
    const n = Math.ceil((way.length + SEE) / 10) + 2, raw = new Float32Array(n);
    const heading = (km: number) => { const i = Math.min(route.heading.length - 1.001, Math.max(0, km / route.step)), a = Math.floor(i); return route.heading[a] + (route.heading[a + 1] - route.heading[a]) * (i - a); };
    for (let i = 0; i < n; i++) raw[i] = Math.max(-0.0042, Math.min(0.0042, (heading(way.toKm(i * 10 + 40)) - heading(way.toKm(i * 10 - 40))) * 0.0052));
    this.bend = raw.map((_, i) => { let sum = 0, c = 0; for (let k = -5; k <= 5; k++) if (i + k >= 0 && i + k < n) { sum += raw[i + k]; c++; } return sum / c; });
  }

  resize(w: number, h: number) {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    this.w = w; this.h = h;
    this.canvas.width = Math.round(w * ratio); this.canvas.height = Math.round(h * ratio);
    this.g.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.f = Math.max(w * 0.74, h * 0.82);
    this.sky = Math.round(h * 0.5);
  }

  private tone(p: number) {
    let i = 1;
    while (i < SKY.length - 1 && SKY[i].at < p) i++;
    const a = SKY[i - 1], b = SKY[i], k = Math.min(1, Math.max(0, (p - a.at) / (b.at - a.at)));
    const mix = (x: RGB, y: RGB) => x.map((v, j) => v + (y[j] - v) * k) as RGB;
    return { top: mix(a.top, b.top), mid: mix(a.mid, b.mid), low: mix(a.low, b.low), land: mix(a.land, b.land), far: mix(a.far, b.far) };
  }

  /** Draw the road at `s` metres, `t` seconds after the start. */
  draw(s: number, t: number) {
    const { g, w, h, f, sky, route, way } = this;
    const p = s / way.length, km = way.toKm(s), c = this.tone(p), night = Math.min(1, Math.max(0, Math.min((p - 0.05) / 0.12, (0.97 - p) / 0.1)));

    // The way the road runs from here to as far as we see.
    const shift = new Float32Array(SEE / 5 + 1);
    let turn = 0, x = 0;
    for (let i = 1; i < shift.length; i++) {
      turn += this.bend[Math.floor((s + i * 5) / 10)] * 5;
      x += turn * 5;
      shift[i] = x;
    }
    const lean = (z: number) => { const i = Math.min(shift.length - 1.001, Math.max(0, z / 5)), a = Math.floor(i); return shift[a] + (shift[a + 1] - shift[a]) * (i - a); };
    const X = (at: number, z: number) => w * 0.5 + ((at + lean(z) - 0.9) * f) / z;
    const Y = (up: number, z: number) => sky + ((EYE - up) * f) / z;

    // Sky and stars
    const air = g.createLinearGradient(0, 0, 0, sky);
    air.addColorStop(0, css(c.top)); air.addColorStop(0.62, css(c.mid)); air.addColorStop(1, css(c.low));
    g.fillStyle = air; g.fillRect(0, 0, w, sky + 2);
    const facing = route.heading[Math.min(route.heading.length - 1, Math.floor(km / route.step))];
    if (night > 0.02) {
      g.fillStyle = "#f4f1e6";
      for (let i = 0; i < 190; i++) {
        const a = ((((noise(i) * 6.283 - facing) % 6.283) + 9.425) % 6.283) - 3.1416;
        if (Math.abs(a) > 1) continue;
        g.globalAlpha = night * (0.25 + 0.7 * noise(i + 500)) * (0.8 + 0.2 * Math.sin(t * 2 + i));
        const big = noise(i + 900) > 0.9 ? 2.2 : 1.3;
        g.fillRect(w / 2 + Math.tan(a) * f, noise(i + 300) * sky * 0.86, big, big);
      }
      g.globalAlpha = 1;
    }

    if (night > 0.02) { // the moon, always in the south
      const m = ((((3.4 - facing) % 6.283) + 9.425) % 6.283) - 3.1416;
      if (Math.abs(m) < 0.9) { const mx = w / 2 + Math.tan(m) * f, my = sky * 0.3; g.globalAlpha = night; g.drawImage(this.white, mx - 90, my - 90, 180, 180); g.fillStyle = "#f4f1e6"; g.beginPath(); g.arc(mx, my, 17, 0, 7); g.fill(); g.globalAlpha = 1; }
    }

    // The real skyline. Low hills are drawn twice as tall, or nobody would see them.
    const at = Math.min(route.near.length - 1.001, Math.max(0, km / route.step / 3)), a = Math.floor(at), k = at - a;
    const taller = this.name === "N-35" ? 1.05 : 2.1, most = sky * 0.84;
    for (const [rows, colour] of [[route.far, css(c.far)], [route.near, css([(c.far[0] + c.land[0] * 2) / 3, (c.far[1] + c.land[1] * 2) / 3, (c.far[2] + c.land[2] * 2) / 3])]] as const) {
      const slope = g.createLinearGradient(0, sky * 0.12, 0, sky);
      slope.addColorStop(0, css(rows === route.far ? c.far : c.land, rows === route.far ? 2.1 : 2.3)); slope.addColorStop(1, colour);
      g.fillStyle = slope;
      g.beginPath(); g.moveTo(-20, sky + 2);
      const n = rows[a].length, up = Array.from({ length: n }, (_, i) => {
        const deg = (rows[a][i] + (rows[a + 1][i] - rows[a][i]) * k) / 10, px = Math.tan((deg * Math.PI) / 180) * f * taller;
        return most * (1 - Math.exp(-px / most));
      });
      const edge = (i: number) => w / 2 + Math.tan(((i * 4 - 56) * Math.PI) / 180) * f;
      for (let i = 0; i < n - 1; i++) for (let q = 0; q < 4; q++) {
        // Small jags between the measured points, so it looks like rock and not like a chart.
        const y = up[i] + ((up[i + 1] - up[i]) * q) / 4;
        g.lineTo(edge(i + q / 4), sky + 1 - y * (1 + (noise(i * 4 + q + (rows === route.far ? 70 : 0)) - 0.5) * 0.16));
      }
      g.lineTo(edge(n - 1), sky + 1 - up[n - 1]); g.lineTo(edge(n - 1), sky + 2); g.closePath(); g.fill();
    }

    // Land and road, far to near
    g.fillStyle = css(c.land); g.fillRect(0, sky, w, h - sky);
    const strip = (l: number, r: number, z1: number, z2: number, up = 0) => {
      g.beginPath(); g.moveTo(X(l, z2), Y(up, z2)); g.lineTo(X(r, z2), Y(up, z2)); g.lineTo(X(r, z1), Y(up, z1)); g.lineTo(X(l, z1), Y(up, z1)); g.closePath(); g.fill();
    };
    const near = (EYE * f) / (h - sky + 6);
    const cuts: number[] = [];
    for (let z = near; z < SEE; z *= 1.09) cuts.push(z);
    cuts.push(SEE - 1);
    const day = Math.max(0, 1 - night);
    for (let i = cuts.length - 2; i >= 0; i--) {
      const z = cuts[i], z2 = cuts[i + 1], light = Math.exp(-z / 34) * (1 - day * 0.6);
      const road = 38 + day * 26 + light * 46;
      g.fillStyle = css([road, road * 1.02, road * 1.05]); strip(-HALF - 0.9, HALF + 0.5, z, z2 * 1.004); strip(9.4, 18.4, z, z2 * 1.004);
      const paint = 0.34 + light * 0.75 + day * 0.2;
      g.fillStyle = css([251, 250, 246], paint); strip(-HALF, -HALF + 0.17, z, z2 * 1.02);
      g.fillStyle = css([255, 201, 31], paint); strip(HALF - 0.17, HALF, z, z2 * 1.02); strip(10, 10.17, z, z2 * 1.02);
    }
    for (let m = Math.ceil((s + near) / 12) * 12; m < s + 150; m += 12) {
      const z = m - s; if (z < near) continue;
      g.fillStyle = css([251, 250, 246], 0.34 + Math.exp(-z / 34) * 0.7 + day * 0.2); strip(-0.08, 0.08, z, z + 4.5); strip(13.9, 14.06, z, z + 4.5);
    }
    // Headlights on the ground
    g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.24 * (0.25 + night * 0.75);
    g.drawImage(this.pool, w * 0.5 - w * 0.6, sky - h * 0.03, w * 1.2, (h - sky) * 1.15);
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;

    // Everything that stands beside the road, far to near
    const things: { z: number; paint: () => void }[] = [];
    const add = (m: number, paint: (z: number, u: number, lit: number) => void, reach = SEE - 10) => {
      const z = m - s; if (z < 3 || z > reach) return;
      things.push({ z, paint: () => paint(z, f / z, Math.exp(-z / 42)) });
    };
    const high = route.height[Math.min(route.height.length - 1, Math.round(km / route.step))];
    for (let m = Math.ceil((s + 3) / 9) * 9; m < s + SEE - 10; m += 9) {
      const r = noise(m), left = noise(m + 1) < 0.5;
      if (r > (high > 2200 ? 0.35 : 0.72)) continue;
      const side = left ? -13 - noise(m + 2) * 38 : 24 + noise(m + 2) * 38, tall = 3 + noise(m + 3) * 5;
      add(m, (z, u, lit) => {
        const cx = X(side, z), base = Y(0, z), shade = 0.75 + lit * 1.6 + day * 0.35;
        g.fillStyle = css([c.land[0] + 6, c.land[1] + 10, c.land[2] + 5], shade);
        g.beginPath();
        if (high > 1500) { // rock
          g.moveTo(cx - tall * 0.5 * u, base); g.lineTo(cx - tall * 0.25 * u, base - tall * 0.34 * u); g.lineTo(cx + tall * 0.12 * u, base - tall * 0.42 * u); g.lineTo(cx + tall * 0.55 * u, base);
        } else {
          g.rect(cx - 0.12 * u, base - tall * 0.5 * u, 0.24 * u, tall * 0.5 * u);
          g.ellipse(cx, base - tall * 0.68 * u, tall * 0.36 * u, tall * 0.33 * u, 0, 0, 7);
          g.ellipse(cx + tall * 0.2 * u, base - tall * 0.55 * u, tall * 0.26 * u, tall * 0.22 * u, 0, 0, 7);
        }
        g.fill();
      });
    }
    for (let m = Math.ceil((s + 3) / 52) * 52; m < s + SEE; m += 52) add(m, (z, u, lit) => {
      if (z < 15) return; // it would cross the numbers in the corner
      g.strokeStyle = css([96, 100, 106], 0.5 + lit * 1.1 + day * 0.4); g.lineWidth = Math.max(0.7, 0.16 * u);
      const cx = X(-11.5, z); g.beginPath(); g.moveTo(cx, Y(0, z)); g.lineTo(cx, Y(8, z)); g.moveTo(cx - 1.1 * u, Y(7.3, z)); g.lineTo(cx + 1.1 * u, Y(7.3, z)); g.stroke();
    });
    // Kilometre stones
    for (let m = Math.ceil((s + 3) / 115) * 115 + 40; m < s + 170; m += 115) {
      if (way.at.some((v) => m > v - 25 && m < v + 60)) continue;
      const left = Math.round(route.km - way.toKm(m));
      add(m, (z, u, lit) => {
        const cx = X(-6.6, z), b = Y(0, z), r = 0.62 * u, k = 0.42 + lit * 0.7 + day * 0.2;
        g.fillStyle = css([251, 250, 246], k); g.beginPath(); g.moveTo(cx - r, b); g.lineTo(cx - r, b - 1.05 * u); g.arc(cx, b - 1.05 * u, r, Math.PI, 0); g.lineTo(cx + r, b); g.fill();
        g.fillStyle = css([255, 201, 31], k); g.beginPath(); g.arc(cx, b - 1.05 * u, r, Math.PI, 0); g.fill();
        if (u < 15) return;
        g.fillStyle = "#1f2226"; g.textAlign = "center"; g.font = `800 ${0.36 * u}px ${this.font}`; g.fillText(this.name, cx, b - 1.14 * u);
        g.font = `700 ${0.24 * u}px ${this.font}`; g.fillText(route.to.split(" ")[0], cx, b - 0.72 * u);
        g.font = `900 ${0.46 * u}px ${this.font}`; g.fillText(String(left), cx, b - 0.24 * u);
      });
    }
    // District boards over the road
    for (const b of way.borders) add(b.s, (z, u, lit) => {
      const l = X(-6.4, z), r = X(6, z), top = Y(7.2, z), low = Y(5, z), k = 0.55 + lit * 0.8;
      g.fillStyle = css([120, 124, 130], k * 0.8); g.fillRect(l - 0.14 * u, top, 0.28 * u, Y(0, z) - top); g.fillRect(r - 0.14 * u, top, 0.28 * u, Y(0, z) - top);
      g.fillStyle = css([0, 103, 63], k); g.beginPath(); g.roundRect(l + 0.6 * u, top, r - l - 1.2 * u, low - top, 0.22 * u); g.fill();
      g.strokeStyle = css([255, 255, 255], k); g.lineWidth = Math.max(0.6, 0.07 * u); g.beginPath(); g.roundRect(l + 0.75 * u, top + 0.15 * u, r - l - 1.5 * u, low - top - 0.3 * u, 0.16 * u); g.stroke();
      if (u < 5) return;
      g.fillStyle = css([255, 255, 255], k); g.textAlign = "center"; g.font = `800 ${1.25 * u}px ${this.font}`; g.fillText(b.name, (l + r) / 2, low - 0.68 * u, r - l - 2 * u);
    });
    // The warning sign before each crash, and one lamp for each person killed
    way.at.forEach((m) => add(m, (z, u, lit) => {
      const cx = X(POST - 1.1, z), cy = Y(2.7, z), r = 0.95 * u, k = 0.5 + lit * 0.7 + day * 0.15;
      g.fillStyle = css([130, 134, 140], k); g.fillRect(cx - 0.07 * u, cy, 0.14 * u, Y(0, z) - cy);
      g.fillStyle = css([255, 201, 31], k); g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r, cy); g.fill();
      g.strokeStyle = g.fillStyle = "#1f2226"; g.lineWidth = Math.max(0.6, 0.07 * u); const q = r * 0.86; g.beginPath(); g.moveTo(cx, cy - q); g.lineTo(cx + q, cy); g.lineTo(cx, cy + q); g.lineTo(cx - q, cy); g.closePath(); g.stroke();
      g.beginPath(); g.arc(cx, cy, r * 0.32, 0, 7); g.fill();
    }));
    way.lamps.forEach((lamp, i) => add(lamp.s, (z, u) => {
      const cx = X(POST, z), y = Y(1.15, z), size = Math.max(9, 3.9 * u) * (0.96 + 0.05 * Math.sin(t * 7 + i * 1.7));
      g.fillStyle = css([150, 140, 120], 0.8); g.fillRect(cx - 0.045 * u, y, 0.09 * u, Y(0, z) - y);
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.3; g.drawImage(this.warm, cx - size * 0.9, Y(0, z) - size * 0.16, size * 1.8, size * 0.32);
      g.globalAlpha = 1; g.drawImage(this.warm, cx - size / 2, y - size / 2, size, size);
      g.globalCompositeOperation = "source-over";
    }));
    // Lights coming the other way
    for (let i = 0; i < 6; i++) {
      const z = ((((noise(i + 40) * 900 - t * (46 + noise(i) * 26) - s) % 900) + 900) % 900); if (z < 5 || z > SEE - 20) continue;
      add(s + z, (_, u) => {
        const size = Math.min(150, Math.max(4, 3.2 * u)); g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.35 + night * 0.5;
        for (const o of [11.6, 13]) g.drawImage(this.white, X(o, z) - size / 2, Y(0.8, z) - size / 2, size, size);
        g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
      });
    }
    things.sort((p, q) => q.z - p.z).forEach((o) => o.paint());
    this.mirror(s, c.low, c.land);
  }

  /** The mirror: every lamp already passed is still there. */
  private mirror(s: number, low: RGB, land: RGB) {
    const { g, w } = this, small = w < 640, wide = small ? w * 0.6 : 290, tall = wide * 0.235, x = w / 2 - wide / 2, y = small ? 74 : Math.max(10, this.h * 0.022), sky = y + tall * 0.42;
    g.fillStyle = "#101114"; if (!small) g.fillRect(w / 2 - 4, 0, 8, y + 4);
    g.beginPath(); g.roundRect(x - 5, y - 5, wide + 10, tall + 10, tall * 0.42); g.fill();
    g.save(); g.beginPath(); g.roundRect(x, y, wide, tall, tall * 0.36); g.clip();
    g.fillStyle = css(low, 0.62); g.fillRect(x, y, wide, tall); g.fillStyle = css(land, 1.15); g.fillRect(x, sky, wide, tall);
    g.fillStyle = css([52, 54, 58]); g.beginPath(); g.moveTo(w / 2, sky); g.lineTo(w / 2 + tall * 1.1, y + tall); g.lineTo(w / 2 - tall * 0.7, y + tall); g.fill();
    g.globalCompositeOperation = "lighter";
    const passed = this.way.lamps.filter((lamp) => lamp.s < s - 2);
    for (const [i, lamp] of passed.entries()) {
      // The last lamps are where they stand. Older ones keep their place in the line and never go out.
      const z = Math.min(s - lamp.s, 14 + (passed.length - i) * 7), near = 16 / (14 + z), size = 4.5 + near * 24;
      g.globalAlpha = 0.3 + 0.7 * Math.min(1, near * 3);
      g.drawImage(this.warm, w / 2 - 5 - near * wide * 0.6 - noise(lamp.s) * 9 - size / 2, sky + near * tall * 0.4 - size / 2, size, size);
    }
    g.restore(); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  }
}
