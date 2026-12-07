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
import { Timeline } from "./Timeline";

type Layout = { split: number; mobileSplit: number; timeline: number; collapsed: boolean };
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const storageKey = "wmg.workspace.v1";
const narrow = "(max-width: 760px)";
function initialLayout(): Layout {
  const defaults = {
    split: 58,
    mobileSplit: 44,
    timeline: 24,
    collapsed: true,
  };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
    for (const key of ["split", "mobileSplit", "timeline"] as const) {
      if (Number.isFinite(saved[key]))
        defaults[key] = clamp(
          saved[key],
          key === "timeline" ? 16 : 32,
          key === "timeline" ? 50 : 68,
        );
    }
    if (typeof saved.collapsed === "boolean") defaults.collapsed = saved.collapsed;
  } catch {}
  if (location.hash === "#timeline") defaults.collapsed = false;
  return defaults;
}

export function Workspace({ now, lastClose }: { now: number; lastClose: boolean }) {
  const [layout, setLayout] = useState(initialLayout);
  const [mobile, setMobile] = useState(() => matchMedia(narrow).matches);
  const workspace = useRef<HTMLElement>(null);
  const upper = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const query = matchMedia(narrow);
    const resize = () => setMobile(query.matches);
    const reveal = () => {
      if (location.hash === "#timeline") setLayout((old) => ({ ...old, collapsed: false }));
    };
    query.addEventListener("change", resize);
    window.addEventListener("hashchange", reveal);
    return () => {
      query.removeEventListener("change", resize);
      window.removeEventListener("hashchange", reveal);
    };
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(layout));
    } catch {}
  }, [layout]);
  const handle = (timeline: boolean) => {
    const key = timeline ? "timeline" : mobile ? "mobileSplit" : "split";
    const min = timeline ? 16 : 32,
      max = timeline ? 50 : 68;
    const move = (value: number) => setLayout((old) => ({ ...old, [key]: clamp(value, min, max) }));
    function drag(event: PointerEvent<HTMLDivElement>) {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
      const rect = (timeline ? workspace : upper).current!.getBoundingClientRect();
      move(
        timeline
          ? (100 * (rect.bottom - event.clientY)) / rect.height
          : mobile
            ? (100 * (event.clientY - rect.top)) / rect.height
            : (100 * (event.clientX - rect.left)) / rect.width,
      );
    }
    function arrows(event: KeyboardEvent) {
      const plus = timeline ? "ArrowUp" : mobile ? "ArrowDown" : "ArrowRight";
      const minus = timeline ? "ArrowDown" : mobile ? "ArrowUp" : "ArrowLeft";
      if (![plus, minus, "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      move(
        event.key === "Home"
          ? min
          : event.key === "End"
            ? max
            : layout[key] + (event.key === plus ? 2 : -2),
      );
    }
    return (
      <div
        className={timeline ? "splitter timeline-splitter" : "splitter map-splitter"}
        role="separator"
        tabIndex={0}
        aria-label={timeline ? "Resize timeline" : "Resize market globe"}
        aria-controls={timeline ? "timeline" : "market-globe"}
        aria-orientation={timeline || mobile ? "horizontal" : "vertical"}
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
    );
  };
  return (
    <main
      ref={workspace}
      className="workspace"
      style={
        {
          "--left-col": layout.split / 7 + "fr",
          "--right-col": (100 - layout.split) / 5 + "fr",
          "--split": layout.split + "%",
          "--mobile-split": layout.mobileSplit + "%",
          "--timeline": layout.collapsed ? "var(--timeline-bar)" : layout.timeline + "%",
        } as CSSProperties
      }
    >
      <div className="upper" ref={upper}>
        <Globe lastClose={lastClose} />
        {handle(false)}
        <Directory now={now} lastClose={lastClose} />
      </div>
      <div className="lower">
        {!layout.collapsed && handle(true)}
        <Timeline
          now={now}
          collapsed={layout.collapsed}
          toggle={() => setLayout((old) => ({ ...old, collapsed: !old.collapsed }))}
        />
      </div>
    </main>
  );
}
