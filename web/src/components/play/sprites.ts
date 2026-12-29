import type { VehicleType } from "@/lib/play/rules";
import { SIZE } from "@/lib/play/sim";

type G = CanvasRenderingContext2D;
const box = (g: G, x: number, y: number, w: number, h: number, r: number, fill: string) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); };
const CARS = ["#f2f0e9", "#f2f0e9", "#b9bec4", "#23272c", "#8f1d21", "#2f5b86", "#c9b48a", "#5a6b5d"];
const TRUCKS = [["#b3202a", "#ffc91f", "#1f8a5b"], ["#1f5fa8", "#ff8a1f", "#f2f0e9"], ["#0f7a4a", "#ffc91f", "#d8323a"], ["#7a2a6b", "#ffb21f", "#3fb6c9"]];

/** A vehicle from above, facing right, centred on 0,0. Units are the units of the road. */
export function vehicle(g: G, type: VehicleType, paint: number) {
  const [l, w] = SIZE[type];
  const x = -l / 2;
  const y = -w / 2;
  if (type === "car") {
    const c = CARS[paint % CARS.length];
    box(g, x + 0.5, y - 0.05, 0.9, w + 0.1, 0.2, "#15171a");
    box(g, x + l - 1.4, y - 0.05, 0.9, w + 0.1, 0.2, "#15171a");
    box(g, x, y, l, w, 0.75, c);
    box(g, x + 0.75, y + 0.22, l - 1.9, w - 0.44, 0.5, "#1d242b");
    box(g, x + 1.35, y + 0.3, l - 3.05, w - 0.6, 0.35, c);
    g.fillStyle = "rgba(255,255,255,.22)"; g.fillRect(x + 1.5, y + 0.42, l - 3.4, 0.22);
    box(g, x + l - 0.35, y + 0.2, 0.3, 0.45, 0.1, "#fff3c4"); box(g, x + l - 0.35, y + w - 0.65, 0.3, 0.45, 0.1, "#fff3c4");
    return;
  }
  if (type === "van") {
    const c = ["#f5f3ec", "#e9e4d6", "#d9dde0"][paint % 3];
    box(g, x, y, l, w, 0.5, c);
    box(g, x + l - 1.45, y + 0.2, 0.75, w - 0.4, 0.25, "#1d242b");
    box(g, x + 0.35, y + 0.3, l - 2.2, w - 0.6, 0.2, "#dcd8ca");
    g.strokeStyle = "#a59f8d"; g.lineWidth = 0.1; g.strokeRect(x + 0.7, y + 0.5, l - 2.9, w - 1);
    // luggage on the rack
    ["#7b4a2c", "#2f5b86", "#a33a2e"].forEach((k, i) => (paint >> i) % 2 && box(g, x + 0.85 + i * 0.85, y + 0.6 + (i % 2) * 0.35, 0.75, 0.6, 0.1, k));
    g.fillStyle = "#0f7a4a"; g.fillRect(x + 0.2, y + 0.08, l - 1.8, 0.14); g.fillRect(x + 0.2, y + w - 0.22, l - 1.8, 0.14);
    return;
  }
  if (type === "bus") {
    const [a, b, c] = TRUCKS[(paint + 1) % TRUCKS.length];
    box(g, x, y, l, w, 0.45, a);
    box(g, x + 0.3, y + 0.28, l - 1.6, w - 0.56, 0.3, "#f2f0e9");
    box(g, x + l - 1.15, y + 0.2, 0.65, w - 0.4, 0.2, "#1d242b");
    for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? b : c; g.beginPath(); const cx = x + 1 + i * 1.12; g.moveTo(cx, y + 0.55); g.lineTo(cx + 0.45, 0); g.lineTo(cx, -y - 0.55); g.lineTo(cx - 0.45, 0); g.fill(); }
    g.fillStyle = b; g.fillRect(x + 0.2, y + 0.06, l - 1.6, 0.16); g.fillRect(x + 0.2, -y - 0.22, l - 1.6, 0.16);
    return;
  }
  if (type === "truck" || type === "tanker") {
    const [a, b, c] = TRUCKS[paint % TRUCKS.length];
    box(g, x + 0.3, y + 0.15, l - 0.6, w - 0.3, 0.2, "#24272b");
    const back = l - 3;
    if (type === "truck") {
      box(g, x, y, back, w, 0.15, a);
      const load = ["#8a6b43", "#b98d4f", "#6d7a55", "#8d8f92"][(paint >> 2) % 4];
      box(g, x + 0.35, y + 0.38, back - 0.7, w - 0.76, 0.15, load);
      g.fillStyle = "rgba(0,0,0,.14)"; for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { g.beginPath(); g.ellipse(x + 1 + i * 1.05, -0.5 + j * 1, 0.5, 0.42, 0, 0, 7); g.fill(); }
    } else {
      const m = g.createLinearGradient(0, y, 0, -y);
      m.addColorStop(0, "#8b9198"); m.addColorStop(0.45, "#f4f5f4"); m.addColorStop(1, "#7c828a");
      g.beginPath(); g.roundRect(x, y + 0.1, back, w - 0.2, 1.1); g.fillStyle = m; g.fill();
      g.fillStyle = a; for (const k of [0.22, 0.52, 0.8]) g.fillRect(x + back * k, y + 0.1, 0.22, w - 0.2);
      for (const k of [0.36, 0.66]) { g.beginPath(); g.arc(x + back * k, 0, 0.36, 0, 7); g.fillStyle = "#5d636b"; g.fill(); }
    }
    // the painted edge of a Pakistani truck
    if (type === "truck") for (let i = 0; i < 11; i++) { g.fillStyle = i % 2 ? b : c; g.fillRect(x + 0.1 + i * 0.53, y + 0.05, 0.36, 0.24); g.fillRect(x + 0.1 + i * 0.53, -y - 0.29, 0.36, 0.24); }
    const cab = x + back + 0.25;
    box(g, cab, y + 0.05, 2.6, w - 0.1, 0.35, a);
    box(g, cab + 0.15, y - 0.02, 1, w + 0.04, 0.3, b); // the crown over the cab
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(cab + 0.65, y + 0.38 + i * 0.51, 0.18, 0, 7); g.fillStyle = i % 2 ? c : a; g.fill(); }
    box(g, cab + 1.45, y + 0.3, 0.55, w - 0.6, 0.15, "#1d242b");
    box(g, x + l - 0.35, y + 0.25, 0.25, 0.5, 0.1, "#fff3c4"); box(g, x + l - 0.35, -y - 0.75, 0.25, 0.5, 0.1, "#fff3c4");
    return;
  }
  if (type === "rickshaw") {
    const c = paint % 3 ? "#1f8a5b" : "#e8a51b";
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * 0.62, y); g.quadraticCurveTo(x + l, y + 0.25, x + l, 0); g.quadraticCurveTo(x + l, -y - 0.25, x + l * 0.62, -y); g.lineTo(x, -y); g.closePath(); g.fillStyle = c; g.fill();
    box(g, x + 0.12, y + 0.12, l * 0.6, w - 0.24, 0.25, "#ffc91f");
    box(g, x + 0.3, y + 0.3, l * 0.46, w - 0.6, 0.15, c);
    box(g, x + l * 0.68, y + 0.3, 0.35, w - 0.6, 0.15, "#1d242b");
    return;
  }
  // motorcycle, sometimes with a passenger
  g.strokeStyle = "#101214"; g.lineWidth = 0.34; g.lineCap = "round";
  g.beginPath(); g.moveTo(x + 0.2, 0); g.lineTo(-x - 0.2, 0); g.stroke();
  g.strokeStyle = ["#c4161c", "#23272c", "#2f5b86"][paint % 3]; g.lineWidth = 0.36; g.beginPath(); g.moveTo(-0.2, 0); g.lineTo(0.55, 0); g.stroke();
  g.strokeStyle = "#8d9299"; g.lineWidth = 0.13; g.beginPath(); g.moveTo(0.65, -0.52); g.lineTo(0.8, 0); g.lineTo(0.65, 0.52); g.stroke();
  const shirt = ["#d9cfb8", "#7fa3bf", "#4d5a66", "#c98a4b", "#f2f0e9"];
  const riders = paint % 5 < 2 ? 2 : 1;
  for (let i = riders - 1; i >= 0; i--) {
    g.fillStyle = shirt[(paint + i * 2) % shirt.length]; g.beginPath(); g.ellipse(0.05 - i * 0.68, 0, 0.36, 0.6, 0, 0, 7); g.fill();
    g.fillStyle = i ? "#2b1d16" : paint % 2 ? "#ffc91f" : "#2b1d16"; g.beginPath(); g.arc(0.15 - i * 0.68, 0, 0.29, 0, 7); g.fill();
  }
}

const CLOTHES = ["#e9e3d2", "#5f8f8a", "#b5523b", "#3f5f93", "#d9a441", "#7a4a72", "#d3d8da", "#3b6b4a"];
/** A person from above. `step` swings the feet, `child` is smaller and carries a school bag. */
export function person(g: G, look: number, step: number, child: boolean) {
  const k = child ? 0.86 : 1.06;
  g.save(); g.scale(k, k);
  g.fillStyle = "rgba(0,0,0,.28)"; g.beginPath(); g.ellipse(-0.1, 0.32, 0.72, 0.78, 0, 0, 7); g.fill();
  g.fillStyle = "#1d1a18";
  g.beginPath(); g.ellipse(step * 0.5, -0.3, 0.36, 0.19, 0, 0, 7); g.fill();
  g.beginPath(); g.ellipse(-step * 0.5, 0.3, 0.36, 0.19, 0, 0, 7); g.fill();
  const c = child ? (look % 2 ? "#a9c4dd" : "#f7f6f1") : CLOTHES[look % CLOTHES.length];
  g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, 0.48, 0.82, 0, 0, 7); g.fill();
  if (child) { g.beginPath(); g.roundRect(-0.72, -0.42, 0.52, 0.84, 0.16); g.fillStyle = ["#c4161c", "#1f5fa8", "#0f7a4a"][look % 3]; g.fill(); }
  const scarf = look % 3 === 0;
  g.fillStyle = scarf ? CLOTHES[(look + 3) % CLOTHES.length] : "#231a15"; g.beginPath(); g.arc(0.05, 0, scarf ? 0.47 : 0.38, 0, 7); g.fill();
  g.fillStyle = "#b98763"; g.beginPath(); g.ellipse(0.32, 0, 0.14, 0.22, 0, 0, 7); g.fill();
  g.restore();
}
