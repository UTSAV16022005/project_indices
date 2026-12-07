import { pageTitle, path } from "./Navigation";
import { Heatmap } from "./Heatmap";
import { Screener } from "./Screener";
import { Compare } from "./Compare";
import { Calendar } from "./Calendar";
import { Hours } from "./Hours";
import { DataStatus } from "./DataStatus";
import { SettingsPage } from "./SettingsPage";
import { Watchlist } from "./Watchlist";
import "./tables.css";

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
      return <Compare />;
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
