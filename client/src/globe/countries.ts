import type { Country } from "./geo";

type Ring = [number, number][];
function polygons(feature: Country): Ring[][] {
  return feature.geometry.type === "Polygon"
    ? [feature.geometry.coordinates as Ring[]]
    : feature.geometry.coordinates as Ring[][];
}

// The map assets split rings at the antimeridian. Test each polygon separately
// so overseas territories and holes (e.g. Lesotho) retain their own identities.
export function countryLocator(features: Country[]) {
  const parts = features.flatMap(feature => polygons(feature).map(rings => {
    let west = 180, east = -180, south = 90, north = -90;
    for (const [x, y] of rings[0]) {
      west = Math.min(west, x);
      east = Math.max(east, x);
      south = Math.min(south, y);
      north = Math.max(north, y);
    }
    return { iso: feature.properties.iso, rings, west, east, south, north };
  })).reverse();
  return (lng: number, lat: number) => {
    for (const part of parts) {
      if (lng < part.west || lng > part.east || lat < part.south || lat > part.north) continue;
      let inside = false;
      for (const ring of part.rings) {
        for (let i = 1; i < ring.length; i++) {
          const [x1, y1] = ring[i - 1], [x2, y2] = ring[i];
          if ((y1 > lat) !== (y2 > lat) && lng < x1 + (lat - y1) * (x2 - x1) / (y2 - y1)) inside = !inside;
        }
      }
      if (inside) return part.iso;
    }
    return null;
  };
}

// Store discrete IDs at texel centres. Canvas antialiasing can blend two IDs
// into a third, unrelated country. Only the separate outline texture is smoothed.
export function countryAtlas(features: Country[], width: number, height: number,
  [west, south, east, north]: [number, number, number, number] = [-180, -90, 180, 90]) {
  if (features.length > 255) throw Error("Country palette exceeds its texture format");
  const data = new Uint8Array(width * height);
  features.forEach((feature, index) => {
    for (const rings of polygons(feature)) {
      const crossings = new Map<number, number[]>();
      for (const ring of rings) {
        for (let i = 1; i < ring.length; i++) {
          const [x1, y1] = ring[i - 1], [x2, y2] = ring[i];
          const start = Math.max(0, Math.ceil((Math.min(y1,y2) - south) * height / (north - south) - 0.5));
          const end = Math.min(height, Math.ceil((Math.max(y1,y2) - south) * height / (north - south) - 0.5));
          for (let row = start; row < end; row++) {
            const lat = south + (row + 0.5) * (north - south) / height;
            const lng = x1 + (lat - y1) * (x2 - x1) / (y2 - y1);
            let rowCuts = crossings.get(row);
            if (!rowCuts) crossings.set(row, rowCuts = []);
            rowCuts.push(lng);
          }
        }
      }
      for (const [row, cuts] of crossings) {
        cuts.sort((a, b) => a - b);
        for (let i = 1; i < cuts.length; i += 2) {
          // A detail tile can straddle the date line.
          const shift = 360 * Math.ceil((west - cuts[i]) / 360);
          for (let dx = shift; cuts[i - 1] + dx < east; dx += 360) {
            const a = Math.max(0, Math.ceil((cuts[i - 1] + dx - west) * width / (east - west) - 0.5));
            const b = Math.min(width, Math.ceil((cuts[i] + dx - west) * width / (east - west) - 0.5));
            if (a < b) data.fill(index + 1, row * width + a, row * width + b);
          }
        }
      }
    }
  });
  return data;
}
