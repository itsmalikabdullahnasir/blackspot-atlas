import type { FixId } from "@/lib/play/rules";

const T = "#44484e", W = "#fbfaf6", Y = "#ffc91f", R = "#c4161c", K = "#1f2226", G = "#00673f";
const zebra = [6, 13, 20, 27, 34].map((y) => <rect key={y} x="14" y={y} width="16" height="3.6" fill={W} />);
const ART: Record<FixId, React.ReactNode> = {
  raised: <><path d="M9 4h26v36H9z" fill="#a8473a" />{zebra}</>,
  island: <>{zebra.filter((_, i) => i !== 2)}<rect x="8" y="17.5" width="28" height="9" rx="4.5" fill={W} /><rect x="11" y="20" width="22" height="4" rx="2" fill={R} /></>,
  humps: <>{[4, 10, 16, 22, 28, 34].map((y, i) => <g key={y}><rect x="11" y={y} width="7" height="6" fill={i % 2 ? K : Y} /><rect x="26" y={y} width="7" height="6" fill={i % 2 ? K : Y} /></g>)}</>,
  zone: <><path d="M22 6 39 36H5Z" fill={R} /><path d="M22 14 32 32H12Z" fill={W} /><circle cx="19" cy="22" r="2" fill={K} /><circle cx="25" cy="24" r="1.7" fill={K} /><path d="M17.5 25h3.4v6h-3.4zM23.6 26.5h3v4.5h-3z" fill={K} /></>,
  fence: <><path d="M4 15h36M4 28h36" stroke={W} strokeWidth="3" />{[7, 14, 21, 28, 35].map((x) => <path key={x} d={`M${x} 9v25`} stroke={W} strokeWidth="3" />)}</>,
  barrier: <><path d="M9 20v16M22 20v16M35 20v16" stroke="#8d9299" strokeWidth="4" /><rect x="3" y="12" width="38" height="11" rx="3" fill="#dfe3e6" /><path d="M3 17.5h38" stroke="#8d9299" strokeWidth="2.4" /><path d="M20 12h5v11h-5z" fill={R} /></>,
  median: <><path d="M4 9h36M4 35h36" stroke={W} strokeWidth="2" strokeDasharray="6 4" /><rect x="2" y="18" width="40" height="8" rx="3" fill={W} />{[6, 18, 30].map((x) => <rect key={x} x={x} y="18" width="6" height="8" fill={K} />)}</>,
  rumble: <><path d="M4 12h36" stroke={W} strokeWidth="2.4" /><path d="M4 26h36" stroke={W} strokeWidth="13" strokeDasharray="3 3.6" /></>,
  lines: <><path d="M4 11h36M4 33h36" stroke={W} strokeWidth="3.4" /><path d="M4 22h36" stroke={W} strokeWidth="3" strokeDasharray="8 6" />{[10, 22, 34].map((x) => <g key={x}><rect x={x - 2.5} y="8.5" width="5" height="5" fill="#ff8a1f" /><rect x={x - 2.5} y="30.5" width="5" height="5" fill="#ff8a1f" /></g>)}</>,
  skid: <><rect x="4" y="6" width="36" height="32" fill="#a8473a" />{Array.from({ length: 28 }, (_, i) => <circle key={i} cx={8 + (i % 7) * 4.7} cy={11 + Math.floor(i / 7) * 7.4 + (i % 2) * 2} r="1.1" fill="#f0c7a8" />)}</>,
  shoulder: <><rect y="25" width="44" height="13" fill="#7b8188" /><path d="M2 25h40" stroke={W} strokeWidth="3" /><path d="M13 32h15m-5-4 5 4-5 4" stroke={W} strokeWidth="2.6" fill="none" /></>,
  bikelane: <><rect y="22" width="44" height="17" fill={G} /><path d="M2 21h40" stroke={W} strokeWidth="2.6" strokeDasharray="7 4" /><circle cx="14" cy="32" r="4" fill="none" stroke={W} strokeWidth="2.2" /><circle cx="29" cy="32" r="4" fill="none" stroke={W} strokeWidth="2.2" /><path d="m14 32 5-6h7l3 6" fill="none" stroke={W} strokeWidth="2.2" /></>,
  bay: <><path d="M0 24h7l6 13h18l6-13h7V6H0Z" fill="#6a7077" /><rect x="11" y="25.5" width="22" height="9" rx="2" fill={Y} /><path d="M15 28h11" stroke={K} strokeWidth="3" strokeDasharray="4 2" /></>,
  pocket: <><path d="M10 38V17a9.5 9.5 0 0 1 19 0v10" fill="none" stroke={W} strokeWidth="5" /><path d="m20.5 25 8.5 11 8.5-11z" fill={W} /></>,
  camera: <><rect x="19" y="26" width="6" height="14" fill="#8d9299" /><rect x="8" y="8" width="28" height="19" rx="4" fill={Y} /><circle cx="22" cy="17.5" r="6.5" fill={K} /><circle cx="22" cy="17.5" r="2.6" fill="#7fb6d6" /></>,
  lights: <><path d="M10 40V9q0-4 4-4h14" fill="none" stroke="#c7ccd1" strokeWidth="3.6" /><path d="M23 9h15L44 34H16Z" fill={Y} opacity=".45" /><rect x="23" y="4" width="14" height="6" rx="3" fill="#fff3c4" /></>,
};
export function FixIcon({ id, className = "size-11" }: { id: FixId; className?: string }) {
  return <svg viewBox="0 0 44 44" className={`${className} shrink-0 rounded-md`} aria-hidden="true"><rect width="44" height="44" rx="6" fill={T} />{ART[id]}</svg>;
}
