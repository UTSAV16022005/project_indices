import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Market } from "../../shared/types";
import { mapTransform, focusBounds } from "../src/globe/atlas";
import { countryLocator } from "../src/globe/countries";
import { color, preferred, type MapColors } from "../src/globe/geo";

test("overview labels and hit testing use the same projection after a zoom or pan", () => {
  const countries = JSON.parse(readFileSync(new URL("../public/maps/50m.json",import.meta.url),"utf8"));
  const find = countryLocator(countries.features);
  for (const view of [{lng:0,lat:14,zoom:1},{lng:127,lat:37,zoom:26}]) {
    const map = mapTransform(816,431,view);
    for (const [lng,lat,iso] of [[24,-29,"ZAF"],[128,36,"KOR"],[79,22,"IND"],[-101,39,"USA"],[-53,-12,"BRA"]] as const) {
      const [x,y] = map.pixel(lng,lat);
      assert.equal(find(...map.location(x,y)!),iso);
    }
    assert.equal(map.location(-100000, 20000),null);
  }
});

test("a distant island across the date line cannot recenter a mainland view", () => {
  const west = {left:-2,right:-1,top:-1,bottom:-.5};
  const east = {left:2.1,right:2.15,top:-1,bottom:-.9};
  const near = {left:-1.6,right:-1.5,top:-.5,bottom:-.38};
  assert.deepEqual(focusBounds([east,west,near]),{...west,bottom:-.38});
});

test("the map chooses the largest usable move for the selected period and scales its legend", () => {
  const a = {id:"a",country:"IND",quote:{percent:3}} as Market;
  const b = {id:"b",country:"IND",quote:{percent:-1}} as Market;
  const metric = {period:"1M" as const, limit:10, returns:new Map([["a",1],["b",-5]])};
  const visible = new Set(["a","b"]);
  const palette = {"no-quote":"missing","loss-mid":"medium","gain-low":"low"} as MapColors;
  assert.equal(preferred([a,b],visible,metric).get("IND"),b);
  assert.equal(color(a,true,false,palette,metric),"low");
  assert.equal(color(b,true,false,palette,metric),"medium");
  metric.returns.delete("b");
  assert.equal(color(b,true,false,palette,metric),"missing");
  assert.equal(preferred([a,b],visible,metric).get("IND"),a);
});
