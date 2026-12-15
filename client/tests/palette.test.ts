import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { steps, priceStep } from "../src/marketVisual";

const css = readFileSync(new URL("../src/tokens.css", import.meta.url), "utf8");
type Color = number[];
function tokens(light: boolean, alternate: boolean) {
  const result: Record<string, Color> = {};
  for (const [, selector, declarations] of css.matchAll(/(:root[^{}]*)\{([^{}]*)\}/g)) {
    if (selector.includes(light ? "dark" : "light") || selector.includes(alternate ? "standard" : "accessible")) continue;
    for (const [, name, hex] of declarations.matchAll(/--([\w-]+):\s*#([\da-f]+);/gi)) {
      const full = hex.length === 3 ? [...hex].map(c => c + c).join("") : hex;
      result[name] = full.match(/../g)!.map(pair => parseInt(pair, 16) / 255);
    }
    for (const [, name, alias] of declarations.matchAll(/--([\w-]+):\s*var\(--([\w-]+)\);/g)) {
      if (result[alias]) result[name] = result[alias];
    }
  }
  return result;
}
function linear(rgb: Color) {
  return rgb.map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
}
function luminance(rgb: Color) {
  const [r, g, b] = linear(rgb);
  return .2126 * r + .7152 * g + .0722 * b;
}
function check(fg: Color, bg: Color, minimum: number, label: string) {
  const a = luminance(fg), b = luminance(bg);
  const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  assert.ok(ratio >= minimum, label + " contrast " + ratio.toFixed(2));
}
function mix(fg: Color, bg: Color, fraction: number) {
  return bg.map((n, i) => n * (1 - fraction) + fg[i] * fraction);
}
for (const light of [false, true]) for (const alternate of [false, true]) {
  const name = (light ? "light" : "dark") + (alternate ? " blue/orange" : " green/red");
  test(name + " text, symbols and heatmap contrast", () => {
    const t = tokens(light, alternate);
    for (const bg of ["bg", "surface", "raised", "selection"]) {
      for (const fg of ["text", "secondary", "muted", "accent", "gain", "loss"]) {
        check(t[fg], t[bg], 4.5, fg + "/" + bg);
      }
      for (const fg of Object.keys(t).filter(k => /^(region-|status-)/.test(k))) {
        check(t[fg], t[bg], 3, fg + "/" + bg);
      }
    }
    for (const step of steps) {
      check(t["tile-ink"], t[step], 4.5, step);
      check(t["tile-ink"], mix(t["tile-ink"], t[step], .04), 4.5, "hatch/" + step);
    }
    for (const [direction, fill, fraction] of [["gain", "market-up-bg", .68], ["loss", "market-down-bg", .55]] as const) {
      check(t[direction], mix(t[fill], t.surface, fraction), 4.5, direction + " pill");
    }
    check(t["action-ink"], t.primary, 4.5, "primary button");
    check(t["action-ink"], t["primary-hover"], 4.5, "hovered primary button");
  });
}

// Machado et al., full severity, applied in linear RGB.
const simulations = [
  [[.152286,1.052583,-.204868],[.114503,.786281,.099216],[-.003882,-.048116,1.051998]],
  [[.367322,.860646,-.227968],[.280085,.672501,.047413],[-.011820,.04294,.968881]],
  [[1.255528,-.076749,-.178779],[-.078411,.930809,.147602],[.004733,.691367,.3039]],
];
function simulatedLab(rgb: Color, matrix: number[][]) {
  const channels = linear(rgb);
  const [r,g,b] = matrix.map(row => Math.max(0, Math.min(1, row.reduce((v,k,i) => v + k * channels[i], 0))));
  const [x,y,z] = [(.4124564*r+.3575761*g+.1804375*b)/.95047,
    .2126729*r+.7151522*g+.072175*b,(.0193339*r+.119192*g+.9503041*b)/1.08883
  ].map(v => v > .008856 ? Math.cbrt(v) : 7.787*v + 16/116);
  return [116*y-16, 500*(x-y), 200*(y-z)];
}
test("accessible palette separates opposite changes in three colour-vision simulations", () => {
  for (const light of [false, true]) {
    const t = tokens(light, true);
    for (const matrix of simulations) {
      const up = simulatedLab(t[priceStep(1)], matrix);
      const down = simulatedLab(t[priceStep(-1)], matrix);
      const deltaE = Math.hypot(...up.map((channel, i) => channel - down[i]));
      assert.ok(deltaE >= 12, "Simulated ±1% colour difference: " + deltaE);
    }
  }
});
test("globe and heatmap scale boundaries include ±1% and saturate at ±2%", () => {
  assert.deepEqual([-50,-2,-1,-.01,0,.01,1,2,50].map(priceStep),
    ["loss-strong",...steps,"gain-strong"]);
});
