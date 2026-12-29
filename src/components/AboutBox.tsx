import { useEffect } from "react";
import { Rose } from "./Rose";
import "./AboutBox.css";

type Entry = { what: string; from: [name: string, link?: string][]; spec: string };

// What the "?" button says: everything the site draws on, then the thanks. When
// a source changes, change it here too. The site is public, so nothing private
// goes in, like the invite link or anyone's address.
const TITLE = "Technical spec";
const SOURCES: { heading: string; entries: Entry[] }[] = [
  {
    heading: "The map",
    entries: [
      {
        what: "Streets, water, parks, buildings",
        from: [["OpenStreetMap", "https://www.openstreetmap.org/copyright"], ["OpenMapTiles", "https://www.openmaptiles.org/"], ["OpenFreeMap", "https://openfreemap.org"]],
        spec: "Vector tiles, fetched as you move. Building heights come with them. ODbL.",
      },
      {
        what: "River bridges, place names",
        from: [["OpenStreetMap", "https://www.openstreetmap.org/copyright"]],
        spec: "13 crossings and the search index, saved with the site. Bridges and landmarks are modeled by hand.",
      },
      {
        what: "Trees",
        from: [["City of Portland", "https://www.portlandmaps.com/"]],
        spec: "Street and park tree inventories, about 295,000 trees. Species sets the color, trunk or listed height sets the size. Public domain.",
      },
      {
        what: "House roofs",
        from: [["City of Portland", "https://www.portlandmaps.com/"]],
        spec: "Guessed from each building’s type, use and year built. The city’s list has no roof shapes.",
      },
      {
        what: "Cars, bikes and walkers",
        from: [["City of Portland", "https://www.portlandmaps.com/"]],
        spec: "Real stop signs, traffic lights and bikeways. Everyone obeying them is made up. Public domain.",
      },
      {
        what: "Addresses",
        from: [["City of Portland", "https://www.portlandmaps.com/"]],
        spec: "Street centerlines for house numbers, usually good to 100 meters. The building list for offices and shops.",
      },
      {
        what: "Websites on place cards",
        from: [["Overture Maps", "https://overturemaps.org/"], ["OpenStreetMap", "https://www.openstreetmap.org/copyright"], ["Wikipedia", "https://en.wikipedia.org/"]],
        spec: "Matched by name and distance, about 4,200 of them, and saved with the site. Some will be out of date. The sentences are ours.",
      },
      {
        what: "City limits",
        from: [["Metro Data Resource Center"], ["City of Portland", "https://www.portlandmaps.com/"]],
        spec: "Decides what search covers. The clouds are our own line.",
      },
    ],
  },
  {
    heading: "Live",
    entries: [
      {
        what: "Weather",
        from: [["Open-Meteo", "https://open-meteo.com/"]],
        spec: "Temperature, sky, wind, and whether the sun is up in central Portland, every 15 minutes. CC BY 4.0.",
      },
      {
        what: "Buses and MAX",
        from: [["TriMet", "https://developer.trimet.org/"]],
        spec: "Vehicle positions, every 20 seconds, with an invite. Otherwise made up, along real routes.",
      },
      {
        what: "Planes",
        from: [["adsb.lol", "https://www.adsb.lol/"]],
        spec: "Aircraft within 15 nautical miles, every 20 seconds, with an invite. Made-up ones fill the gaps. ODbL.",
      },
      {
        what: "Boats",
        from: [["Nobody"]],
        spec: "All made up.",
      },
    ],
  },
  {
    heading: "The town",
    entries: [
      {
        what: "Events",
        from: [["A shared Google Calendar"]],
        spec: "The next six weeks, read only, with an invite. Otherwise made up.",
      },
      {
        what: "Characters, speech bubbles, who’s going, vouches, who knows whom",
        from: [["A Google Sheet"]],
        spec: "Shared with an invite, and otherwise kept only in your browser. Homes are saved as a rough circle, never the spot you tapped, and only reach people you both say you know. Vouches reach friends and their friends.",
      },
    ],
  },
  {
    heading: "Drawing",
    entries: [
      { what: "Map engine", from: [["MapLibre", "https://maplibre.org"]], spec: "The pencil, paper and clouds are our own shaders on top." },
      { what: "Lettering", from: [["Macondo Swash Caps"], ["Cinzel Decorative"]], spec: "By John Vargas Beltrán, and Natanael Gama for the title." },
    ],
  },
];
const THANKS =
  "COTU Online owes a deep gratitude to COTU, a weekly pizza night hosted by Peter's friends Bret and Lisa down in Sunnyvale for the last thirty-odd years";

export function AboutBox({ onRequest, onClose }: { onRequest: () => void; onClose: () => void }) {
  useEffect(() => {
    const close = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);

  return (
    <section className="popup about" role="dialog" aria-label={TITLE}>
      <Rose className="about-rose" />
      <h2>{TITLE}</h2>
      {/* Can be focused, so the arrow keys scroll it. */}
      <div className="about-text" tabIndex={0} role="group" aria-label="Where everything comes from">
        {SOURCES.map(({ heading, entries }) => (
          <section key={heading}>
            <h3>{heading}</h3>
            <dl>
              {entries.map(({ what, from, spec }) => (
                <div key={what}>
                  <dt>{what}</dt>
                  <dd className="about-from">
                    {from.map(([name, link], i) => (
                      <span key={name}>
                        {i > 0 && ", "}
                        {link ? <a href={link} target="_blank" rel="noopener noreferrer">{name}</a> : name}
                      </span>
                    ))}
                  </dd>
                  <dd>{spec}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <p className="about-thanks">{THANKS}</p>
      </div>
      <div className="popup-end">
        <button type="button" className="about-request" onClick={onRequest}>
          <svg className="bulb" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 17c0-2.4-3.4-3.6-3.4-7.6a6.4 6.4 0 0 1 12.8 0c0 4-3.4 5.2-3.4 7.6z" />
            <path d="M9.4 20h5.2M10.6 22.6h2.8" />
          </svg>
          Request a feature
        </button>
        <button type="button" autoFocus onClick={onClose}>Close</button>
      </div>
    </section>
  );
}
