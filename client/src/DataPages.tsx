import { pageTitle, path } from "./Navigation";
import { Heatmap } from "./Heatmap";
import { Screener } from "./Screener";
import { lazy, Suspense } from "react";
import { Calendar } from "./Calendar";
import { Hours } from "./Hours";
import { DataStatus } from "./DataStatus";
import { SettingsPage } from "./SettingsPage";
import { Watchlist } from "./Watchlist";
import "./tables.css";

const Compare = lazy(() => import("./Compare").then(m => ({default: m.Compare})));

export function DataPages({ now }: { now: number }) {
  switch (path) {
    case "/watchlist":
      return <Watchlist />;
    case "/settings":
      return <SettingsPage />;
    case "/status":
      return <DataStatus />;
    case "/hours":
      return <Hours now={now} />;
    case "/calendar":
      return <Calendar />;
    case "/compare":
      return <Suspense fallback={<main className="data-page" role="status">Loading comparison tools…</main>}><Compare /></Suspense>;
    case "/heatmap":
      return <Heatmap />;
    case "/screener":
      return <Screener now={now} />;
    default:
      return (
        <main className="data-page">
          <h1>{pageTitle}</h1>
          <a href="/">Return to globe</a>
        </main>
      );
  }
}
