/** Up to three warning signs, filled for each one earned. */
export function Diamonds({ n, className = "size-7" }: { n: number; className?: string }) {
  return (
    <span className="inline-flex gap-1" role="img" aria-label={`${n} of 3 signs earned`}>
      {[0, 1, 2].map((i) => <svg key={i} viewBox="0 0 40 40" className={className} aria-hidden="true"><path d="M20 3 37 20 20 37 3 20Z" fill={i < n ? "#ffc91f" : "none"} stroke={i < n ? "#ffc91f" : "#8d9299"} strokeWidth="3" strokeLinejoin="round" />{i < n && <path d="m13 20 5 5 9-10" fill="none" stroke="#1f2226" strokeWidth="4" />}</svg>)}
    </span>
  );
}
