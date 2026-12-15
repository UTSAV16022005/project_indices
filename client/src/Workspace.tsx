import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type KeyboardEvent,
} from "react";
import { Globe } from "./Globe";
import { Directory } from "./Directory";
import { MarketPeriod } from "./MarketPeriod";

type Layout = { split: number; mobileSplit: number };
const min = 32, max = 68;
const clamp = (value: number) => Math.max(min, Math.min(max, value));
const storageKey = "wmg.workspace.v1";
const narrow = "(max-width: 767px)";

function initialLayout(): Layout {
  const layout = { split: 62, mobileSplit: 50 };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
    for (const key of ["split", "mobileSplit"] as const) {
      if (Number.isFinite(saved[key])) layout[key] = clamp(saved[key]);
    }
  } catch {}
  return layout;
}

export function Workspace({ now, lastClose }: { now: number; lastClose: boolean }) {
  const [layout, setLayout] = useState(initialLayout);
  const [mobile, setMobile] = useState(() => matchMedia(narrow).matches);
  const panels = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const query = matchMedia(narrow);
    const resize = () => setMobile(query.matches);
    query.addEventListener("change", resize);
    return () => query.removeEventListener("change", resize);
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(layout));
    } catch {}
  }, [layout]);

  const key = mobile ? "mobileSplit" : "split";
  function move(value: number) {
    setLayout(old => ({ ...old, [key]: clamp(value) }));
  }
  function drag(event: PointerEvent<HTMLDivElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const rect = panels.current!.getBoundingClientRect();
    move(mobile
      ? 100 * (event.clientY - rect.top) / rect.height
      : 100 * (event.clientX - rect.left) / rect.width);
  }
  function arrows(event: KeyboardEvent) {
    const plus = mobile ? "ArrowDown" : "ArrowRight";
    const minus = mobile ? "ArrowUp" : "ArrowLeft";
    if (![plus, minus, "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "Home") move(min);
    else if (event.key === "End") move(max);
    else move(layout[key] + (event.key === plus ? 2 : -2));
  }

  return (
    <main
      className="workspace"
      style={
        {
          "--left-col": layout.split / 7 + "fr",
          "--right-col": (100 - layout.split) / 5 + "fr",
          "--split": layout.split + "%",
          "--mobile-split": layout.mobileSplit + "%",
        } as CSSProperties
      }
    >
      <MarketPeriod><div className="market-panels" ref={panels}>
        <Globe lastClose={lastClose} />
        <div
          className="splitter map-splitter"
          role="separator"
          tabIndex={0}
          aria-label="Resize market globe"
          aria-controls="market-globe market-directory"
          aria-orientation={mobile ? "horizontal" : "vertical"}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={Math.round(layout[key])}
          onKeyDown={arrows}
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.focus();
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={drag}
          onPointerUp={(e) => e.currentTarget.releasePointerCapture(e.pointerId)}
        />
        <Directory now={now} lastClose={lastClose} />
      </div></MarketPeriod>
    </main>
  );
}
