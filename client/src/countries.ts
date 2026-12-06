import data from "./country-data.json";
import type { Market } from "../../shared/types";

export const countries = [...data].sort((a, b) => a.name.localeCompare(b.name, "en"));
export const countryByIso = new Map(countries.map(country => [country.iso, country]));

function normalize(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’']/g, "").trim();
}

const terms = new Map(countries.map(c => [c.iso, [c.name, ...c.aliases].map(normalize)]));
export function countryMatches(iso: string, search: string) {
  const query = normalize(search);
  return !query || iso.toLowerCase() === query || countryByIso.get(iso)?.alpha2.toLowerCase() === query
    || Boolean(terms.get(iso)?.some(term => term.includes(query)));
}

export function marketMatches(market: Market, search: string) {
  const query = normalize(search);
  return countryMatches(market.country, query) || [market.name, market.exchange, market.indexName, market.symbol]
    .some(value => normalize(value).includes(query));
}
