import { useEffect, useRef } from "react";
import type { Market } from "../../shared/types";
import { direction, signed } from "./format";
import { steps, sessionLabels } from "./marketVisual";

export function Scale({ map = false, limit = 2 }: {map?:boolean;limit?:number}) {
  return <span className="price-scale" aria-label={"Seven price-change steps from minus to plus " + limit + " percent"}>
    <span>−{limit}%</span><span className="swatches">{steps.map((step) => <i key={step} style={{ background: map ? "var(--key-" + step + ", var(--" + step + "))" : "var(--" + step + ")" }} />)}</span><span>+{limit}%</span>
  </span>;
}
export function ChangePill({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef(value);
  useEffect(() => {
    const changed = previous.current !== value;
    previous.current = value;
    if (changed && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      ref.current?.animate([{ backgroundColor: "color-mix(in srgb, currentColor 28%, transparent)" }, {}], 160);
  }, [value]);
  return <span ref={ref} className={"change-pill " + direction(value)}>{signed(value)}%</span>;
}
export function SessionBadge({ status }: { status: Market["status"] }) {
  return <span className="session-mark" data-session={status}><i aria-hidden="true"/>{sessionLabels[status]}</span>;
}
