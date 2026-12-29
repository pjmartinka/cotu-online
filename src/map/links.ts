// What a place's card says besides its name: a sentence, its website and its
// Wikipedia page. Websites come from scripts/update-links.mjs.
import type { Spot } from "../vouches/vouches";
import { BLURBS } from "./blurbs";
import { type LngLat, metersApart } from "./ground";
import { onDemand } from "./onDemand";
import wikipedia from "./wikipedia.json";

/** One website for a name, or each website and where its place is, over and over. */
type Sites = Map<string, string | (string | number)[]>;
export type Link = { text: string; url: string };

const REACH = 250; // Meters between a tapped place and where the list has it.

// The map data isn't consistent about its apostrophes.
const plain = (name: string) => name.replace(/’/g, "'");
const byPlainName = <T>(list: Record<string, T>) => new Map(Object.entries(list).map(([name, value]) => [plain(name), value]));
const blurbs = byPlainName(BLURBS);
const pages = byPlainName<string>(wikipedia);

export const loadSites = onDemand("links.json", (list: Record<string, string | (string | number)[]>): Sites => byPlainName(list));

function siteOf({ name, at }: Spot, sites?: Sites): string | undefined {
  const site = sites?.get(plain(name));
  if (!Array.isArray(site)) return site;
  const spots = Array.from({ length: site.length / 3 }, (_, i) => ({ url: String(site[i * 3]), away: metersApart(at, [site[i * 3 + 1], site[i * 3 + 2]] as LngLat) }));
  return spots.filter(({ away }) => away < REACH).sort((a, b) => a.away - b.away)[0]?.url;
}

export const blurbOf = ({ name }: Spot) => blurbs.get(plain(name));

export function linksOf(spot: Spot, sites?: Sites): Link[] {
  const site = siteOf(spot, sites);
  const page = pages.get(plain(spot.name));
  return [
    ...(site ? [{ text: new URL(site).hostname.replace(/^www\./, ""), url: site }] : []),
    ...(page ? [{ text: "Wikipedia", url: `https://en.wikipedia.org/wiki/${encodeURIComponent(page)}` }] : []),
  ];
}
