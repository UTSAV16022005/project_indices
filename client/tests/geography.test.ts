import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { countryLocator, countryAtlas } from "../src/globe/countries";
import { rad, xyz, type Country } from "../src/globe/geo";
import { Vector3, OrthographicCamera, Raycaster, Sphere, Vector2 } from "three";
import { countryView, globeRadius } from "../src/globe/framing";
import { geoOrthographic } from "d3-geo";
import { flagCode } from "../src/format";
import { markets } from "../../server/src/markets.config";
import { countries, countryMatches } from "../src/countries";

test("the directory includes 249 unique standard country and territory codes and common search names", () => {
  const standard = countries.filter(c => c.alpha2);
  assert.equal(standard.length, 249);
  assert.equal(new Set(standard.map(c => c.alpha2)).size, 249);
  assert.equal(new Set(countries.map(c => c.iso)).size, countries.length);
  for (const [iso, query] of [["TKL", "Tokelau"], ["GIB", "gi"], ["KOR", "South Korea"], ["CIV", "Cote d'Ivoire"], ["GBR", "UK"]])
    assert.ok(countryMatches(iso, query), query);
});

for (const scale of ["50m", "110m"]) {
  const features: Country[] = JSON.parse(readFileSync(new URL(`../public/maps/${scale}.json`, import.meta.url), "utf8")).features;
  const locate = countryLocator(features);
  test(`${scale} can frame every directory entry, including places without a market`, () => {
    assert.deepEqual(features.map(f => f.properties.iso).sort(), countries.map(c => c.iso).sort());
    for (const f of features) {
      const view = countryView(f, 360, 320);
      assert.ok(Number.isFinite(view.lat + view.lng + view.zoom), f.properties.iso);
    }
  });
  test(`${scale} has one polygon feature and a local flag for every registered jurisdiction`, () => {
    for (const iso of new Set(markets.map(m => m.country))) {
      assert.equal(features.filter(f => f.properties.iso === iso).length, 1, iso);
      assert.ok(readFileSync(new URL(`../public/flags/${flagCode[iso]}.svg`, import.meta.url), "utf8").includes("<svg"), iso);
    }
  });
  const sites: [number, number, string | null][] = [
    [28.05, -26.10, "ZAF"], [126.93, 37.52, "KOR"], [125.75, 39.03, "PRK"],
    [28.20, -29.50, "LSO"], [31.5, -26.5, "SWZ"], [24, -22, "BWA"],
    [77.2, 28.6, "IND"], [2.35, 48.86, "FRA"], [-47.9, -15.8, "BRA"],
    [175.6, -40.4, "NZL"], [0, 0, null], [-140, 0, null],
    [-53, 4, "GUF"], [-5.349, 36.138, "GIB"], [55.5, -21.1, "REU"],
    [15.5, 78.2, "SJM"], [105.63, -10.49, "CXR"], [-68.27, 12.17, "BES"],
    [-61.03, 14.65, "MTQ"], [3.38, -54.42, "BVT"], [45.15, -12.82, "MYT"],
  ];
  test(`${scale} picks the correct country through both projection paths`, () => {
    for (const [lng, lat, iso] of sites) {
      const camera = new OrthographicCamera(-180, 180, 100, -100, 0.1, 1500);
      camera.position.set(...xyz(lat + 12, lng - 20, 385));
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      const ndc = new Vector3(...xyz(lat, lng)).project(camera);
      const ray = new Raycaster();
      ray.setFromCamera(new Vector2(ndc.x, ndc.y), camera);
      const point = ray.ray.intersectSphere(new Sphere(new Vector3(), 100), new Vector3())!;
      assert.equal(locate(Math.atan2(point.x, point.z) / rad, Math.asin(point.y / 100) / rad), iso);
      const projection = geoOrthographic().rotate([-lng + 20, -lat - 12]);
      const coords = projection.invert!(projection([lng, lat])!)!;
      assert.equal(locate(...coords), iso);
    }
  });
  test(`${scale} centers and fits each market country's full outline on desktop and phone`, () => {
    const tracked = new Set(markets.map(m => m.country));
    for (const [width, height] of [[780, 400], [340, 310]]) {
      for (const f of features.filter(f => tracked.has(f.properties.iso))) {
        const v = countryView(f, width, height);
        const front = new Vector3(...xyz(v.lat, v.lng, 1));
        const projection = geoOrthographic().rotate([-v.lng, -v.lat]).scale(globeRadius(width, height) * v.zoom).translate([0, 0]);
        const polygons = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
        let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
        for (const [outer] of polygons) for (const [lng, lat] of outer) {
          const [x, y] = projection([lng, lat])!;
          assert.ok(front.dot(new Vector3(...xyz(lat, lng, 1))) >= 0, f.properties.iso);
          left = Math.min(left, x); right = Math.max(right, x);
          top = Math.min(top, y); bottom = Math.max(bottom, y);
        }
        assert.ok(Math.max(-left, right) < width * 0.41 && Math.max(-top, bottom) < height * 0.39, f.properties.iso);
        assert.ok(Math.abs(left + right) < 2 && Math.abs(top + bottom) < 2, f.properties.iso);
        assert.ok(right - left > width * 0.75 || bottom - top > height * 0.73, f.properties.iso);
      }
    }
  });
  test(`${scale} close-up tiles match polygon hits for Singapore and across the date line`, () => {
    for (const bounds of [[103.55, 1.12, 104.12, 1.56], [176, -20, 183, -15]] as [number, number, number, number][]) {
      const [w, s, e, n] = bounds, size = 96;
      const data = countryAtlas(features, size, size, bounds);
      for (let y = 0; y < size; y += 2) for (let x = 0; x < size; x += 2) {
        const lng = (w + (x + 0.5) * (e-w) / size + 540) % 360 - 180, lat = s + (y + 0.5) * (n-s) / size;
        assert.equal(features[data[y*size+x]-1]?.properties.iso ?? null, locate(lng, lat));
      }
    }
  });
  test(`${scale} rendered country IDs agree with polygon hits around the world`, () => {
    const width = 720, height = 360;
    const bytes = countryAtlas(features, width, height);
    for (let y = 0; y < height; y += 3) {
      for (let x = 0; x < width; x += 3) {
        const lng = (x + 0.5) * 360 / width - 180, lat = (y + 0.5) * 180 / height - 90;
        assert.equal(features[bytes[y * width + x] - 1]?.properties.iso ?? null, locate(lng, lat), `${lng},${lat}`);
      }
    }
  });
}
