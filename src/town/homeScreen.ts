// Putting the site on a phone's home screen.
//
// On an iPhone the home screen version starts with nothing saved: it doesn't
// share what Safari remembers. Since iOS 17.2 it does get a copy of Safari's
// cookies at that moment, so the character and the invite travel in those.
// https://webkit.org/?p=14787

/** Everything the home screen version should start out with. */
const KEYS = ["cotu-online.me", "cotu-online.invite", "cotu-online.invite-before", "cotu-online.pass", "cotu-online.plans"];
const ASKED = "cotu-online.home-screen-tip";
/** Long enough to follow the steps. Cookies go along with every request, so not longer. */
const PACKED_FOR = 60 * 60;

export type Phone = "iphone" | "android";

/** Chrome's own offer to add the site, which it hands over for us to show. */
export type Offer = Event & { prompt: () => Promise<unknown>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const onHomeScreen = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

function whichPhone(): Phone | undefined {
  if (/Android/.test(navigator.userAgent)) return "android";
  // iPads say they are Macs, but no Mac has a touch screen.
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) return "iphone";
  return undefined;
}

/** The phone to give steps for, or nothing if there's no need to ask. */
export function phoneToAsk(): Phone | undefined {
  try {
    if (onHomeScreen() || localStorage.getItem(ASKED)) return undefined;
  } catch {
    return undefined;
  }
  return whichPhone();
}

export function dontAskAgain() {
  try {
    localStorage.setItem(ASKED, "yes");
  } catch {
    // Then it asks again next time.
  }
}

const cookie = (key: string, value: string, seconds: number) => {
  const path = window.location.pathname;
  document.cookie = `${key}=${value}; path=${path}; max-age=${seconds}; samesite=strict; secure`;
};

/** Gets what this browser remembers ready to move to an iPhone's home screen. */
export function packForHomeScreen() {
  try {
    for (const key of KEYS) {
      const saved = localStorage.getItem(key);
      if (saved) cookie(key, btoa(String.fromCharCode(...new TextEncoder().encode(saved))), PACKED_FOR);
    }
  } catch {
    // They can still make a character, or pick theirs from the list, over there.
  }
}

/** On the first visit from the home screen, puts back what was packed. */
export function unpackOnHomeScreen() {
  if (!onHomeScreen()) return;
  try {
    for (const key of KEYS) {
      const packed = document.cookie.split("; ").find((pair) => pair.startsWith(`${key}=`))?.slice(key.length + 1);
      if (!packed) continue;
      if (localStorage.getItem(key) === null) {
        localStorage.setItem(key, new TextDecoder().decode(Uint8Array.from(atob(packed), (letter) => letter.charCodeAt(0))));
      }
      cookie(key, "", 0);
    }
  } catch {
    // Nothing usable came along.
  }
}
