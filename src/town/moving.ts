// The move from pjmartinka.github.io/cotu-online to cotu.online.
//
// Browsers keep what a site saved under its address, so at the new one everybody
// would be a stranger. GitHub forwards the old address, so nothing runs there any
// more, but other pages of pjmartinka.github.io can still read what it saved. One
// of them, old-address/index.html, hands it over: the first visit here goes there
// and straight back, with everything after the # in the address.

const NEW_HOST = "cotu.online";
const OLD_ADDRESS = "https://pjmartinka.github.io/cotu-move/";
const MOVED = "#moved=";
/** Set once the old address was asked, so it's only ever asked once. */
const UNPACKED = "cotu-online.unpacked";
/** What followed the # before the trip, like an invite. */
const WAS_HERE_FOR = "cotu-online.was-here-for";

const answers = (url: string, mode?: RequestMode) =>
  fetch(url, { method: "HEAD", mode, cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(4000) }).then(
    ({ ok, type }) => ok || type === "opaque",
    () => false,
  );

function unpack(text: string) {
  const box: unknown = JSON.parse(decodeURIComponent(text));
  const all = Object.entries(box ?? {});
  // Someone who started over here, before this could reach the old address, gets their
  // own character back. Otherwise, whatever is here already stays.
  const wins = all.some(([key]) => key === "cotu-online.me");
  for (const [key, value] of all) {
    if (key.startsWith("cotu-online.") && typeof value === "string" && (wins || localStorage.getItem(key) === null)) localStorage.setItem(key, value);
  }
}

/**
 * "here" once whatever this visitor had is in place. "leaving" when the page is on
 * its way elsewhere. "early" until the new address has its certificate: a character
 * made before that would be lost, since http and https count as two addresses.
 */
export async function moveIn(): Promise<"here" | "leaving" | "early"> {
  const { hostname, protocol, pathname, hash } = window.location;
  if (hostname !== NEW_HOST) return "here";
  if (protocol === "http:") {
    if (!(await answers(`https://${NEW_HOST}/`, "no-cors"))) return "early";
    window.location.replace(`https://${NEW_HOST}/${hash}`);
    return "leaving";
  }
  try {
    const settled = localStorage.getItem(UNPACKED);
    if (hash.startsWith(MOVED)) {
      const before = sessionStorage.getItem(WAS_HERE_FOR) ?? "";
      sessionStorage.removeItem(WAS_HERE_FOR);
      window.history.replaceState(window.history.state, "", pathname + before);
      if (!settled) {
        localStorage.setItem(UNPACKED, "yes");
        unpack(hash.slice(MOVED.length));
      }
      return "here";
    }
    // Without the page at the old address, carry on and ask again next time.
    if (settled || !(await answers(OLD_ADDRESS))) return "here";
    sessionStorage.setItem(WAS_HERE_FOR, hash);
  } catch {
    // A browser that won't save anything has nothing to bring.
    return "here";
  }
  window.location.replace(OLD_ADDRESS);
  return "leaving";
}
