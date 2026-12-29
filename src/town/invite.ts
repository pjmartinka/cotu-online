// The invite link opens the real town. It holds the address of the Google Sheet's
// script and a secret word, so neither is ever in this public code.

// A friend's own link works the same way, with a code in place of the word.
//
// Whoever makes a character gets a key, and from then on the key is what lets this
// device in. A private link carries it to another device.

export type Invite = {
  script: string;
  word: string;
  /** What this device used before it opened a newer invite. */
  old?: string;
};
export type Pass = { id: string; key: string };

const KEY = "cotu-online.invite";
const BEFORE = "cotu-online.invite-before";
const PASS = "cotu-online.pass";

function read(text: string | null): Invite | undefined {
  const [, script, word] = /^([\w-]{20,200})\.(.{1,200})$/.exec(text ?? "") ?? [];
  return script ? { script, word } : undefined;
}

/** Whatever follows the # in the address, if it starts with this. */
function inAddress(start: string): string | undefined {
  const { hash } = window.location;
  if (!hash.startsWith(start)) return undefined;
  try {
    return decodeURIComponent(hash.slice(start.length));
  } catch {
    return undefined;
  }
}

const JOIN = "#join=";
const ME = "#me=";

const here = () => window.location.href.split("#")[0];
export const joinLink = ({ script }: Invite, code: string) => `${here()}${JOIN}${script}.${code}`;
export const privateLink = ({ script }: Invite, { id, key }: Pass) => `${here()}${ME}${script}.${id}.${key}`;

// Also kept here, for private windows that refuse to save anything.
let pass: Pass | undefined;

export function loadPass(): Pass | undefined {
  try {
    const { id, key } = JSON.parse(localStorage.getItem(PASS) ?? "{}") as Record<string, unknown>;
    if (typeof id === "string" && typeof key === "string") pass = { id, key };
  } catch {
    // The one from earlier will do.
  }
  return pass;
}

export function savePass(next?: Pass) {
  pass = next;
  try {
    if (next) localStorage.setItem(PASS, JSON.stringify(next));
    else localStorage.removeItem(PASS);
  } catch {
    // It holds until the tab closes.
  }
}

/**
 * The invite this visitor came with, or used here before. It's taken out of the
 * address bar, so sharing the page later doesn't hand it out by accident.
 */
export function takeInvite(): Invite | undefined {
  const [, script, id, key] = /^([\w-]{20,200})\.([\w-]{8,40})\.([\w-]{20,40})$/.exec(inAddress(ME) ?? "") ?? [];
  // The word isn't needed by someone with a key, but it can't be empty.
  const fresh = script ? { script, word: "-" } : read(inAddress(JOIN) ?? null);
  if (script) savePass({ id, key });
  if (/^#(join|me)=/.test(window.location.hash)) window.history.replaceState(window.history.state, "", window.location.pathname);
  try {
    const known = read(localStorage.getItem(KEY));
    if (fresh) {
      localStorage.setItem(KEY, `${fresh.script}.${fresh.word}`);
      if (known && known.word !== fresh.word) localStorage.setItem(BEFORE, known.word);
    }
    const now = fresh ?? known;
    return now && { ...now, old: localStorage.getItem(BEFORE) ?? undefined };
  } catch {
    return fresh;
  }
}

export function forgetInvite() {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(BEFORE);
  } catch {
    // It was never saved, then.
  }
}

/** Opening an invite in a tab that's already on this page only changes the end of the address. */
export function reloadOnInvite(): () => void {
  const check = () => {
    if (inAddress(JOIN) || inAddress(ME)) window.location.reload();
  };
  window.addEventListener("hashchange", check);
  return () => window.removeEventListener("hashchange", check);
}
