export interface MarketList {
  id: string;
  name: string;
  markets: string[];
}
export const defaultList = (markets: string[] = []): MarketList => ({
  id: "default",
  name: "Saved markets",
  markets,
});
