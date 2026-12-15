import { useState } from "react";
import { Page } from "./Page";
import { number, shortName } from "./format";
import { Flag } from "./Directory";
import { ChangePill, Scale } from "./MarketMarks";
import { useStore } from "./state";
import { usePreferences, changePreferences } from "./preferences";
import { pages } from "./Navigation";
import { formats, timezones, type Preferences } from "../../shared/preferences";

export function SettingsPage() {
  const { light, accessible } = useStore(),
    prefs = usePreferences();
  const markets = useStore(s => s.markets);
  const [reset, setReset] = useState(false);
  return (
    <Page
      needsMarkets={false}
      subtitle="Display, formatting and workspace preferences."
    >
      <div className="settings-layout">
      <div className="preference-form">
        <label>
          Theme
          <select
            value={light ? "light" : "dark"}
            onChange={(e) =>
              changePreferences({ light: e.target.value === "light" })
            }
          >
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </label>
        <label>
          Price direction colours
          <select
            value={accessible ? "accessible" : "standard"}
            onChange={(e) =>
              changePreferences({ accessible: e.target.value === "accessible" })
            }
          >
            <option value="standard">Green / red</option>
            <option value="accessible">Blue / orange</option>
          </select>
        </label>
        <label>
          Market detail time zone
          <select
            value={prefs.timezone}
            onChange={(e) =>
              changePreferences({
                timezone: e.target.value as Preferences["timezone"],
              })
            }
          >
            {timezones.map((t) => (
              <option key={t} value={t}>
                {t === "exchange"
                  ? "Exchange local"
                  : t === "local"
                    ? "Device local"
                    : "UTC"}
              </option>
            ))}
          </select>
        </label>
        <label>
          Number format
          <select
            value={prefs.numberFormat}
            onChange={(e) =>
              changePreferences({
                numberFormat: e.target.value as Preferences["numberFormat"],
              })
            }
          >
            {formats.map((f) => (
              <option value={f} key={f}>
                {(1234567.89).toLocaleString(f)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Default landing page
          <select
            value={prefs.landing}
            onChange={(e) =>
              changePreferences({
                landing: e.target.value as Preferences["landing"],
              })
            }
          >
            {pages.map(([url, name]) => (
              <option key={url} value={url}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <div>
          <span>Globe panels and navigation pin</span>
          <button
            onClick={() => {
              for (const k of ["wmg.workspace.v1", "wmg.rail", "wmg.projection"])
                localStorage.removeItem(k);
              window.dispatchEvent(new Event("layout-reset"));
              setReset(true);
            }}
          >
            Reset layout
          </button>
        </div>
      </div>
      <aside className="preview">
        <h2>Display preview</h2>
        <p className="note">Price scale and number format</p>
        <Scale/>
        {["usa","ind","jpn","gbr"].map(id => {
          const m = markets.find(m => m.id === id);
          return m && <div key={id}>
            <Flag m={m}/><span>{shortName(m)}</span>
            <span className="num">{number(m.quote?.level)}</span>
            {m.quote ? <ChangePill value={m.quote.percent}/> : "—"}
          </div>;
        })}
      </aside>
      </div>
      <p role="status" className="note">
        {reset && "Layout restored to defaults. "}
        {prefs.message || "Preferences are saved on this device."}
      </p>
    </Page>
  );
}
