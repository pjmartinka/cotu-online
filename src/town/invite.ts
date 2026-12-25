// The invite link opens the real town. It holds the address of the Google Sheet's
// script and a secret word, so neither is ever in this public code.

export type Invite = { script: string; word: string };

const KEY = "cotu-online.invite";

function read(text: string | null): Invite | undefined {
  const [, script, word] = /^([\w-]{20,200})\.(.{1,200})$/.exec(text ?? "") ?? [];
  return script ? { script, word } : undefined;
}

function inAddress(): Invite | undefined {
  const { hash } = window.location;
  if (!hash.startsWith("#join=")) return undefined;
  try {
    return read(decodeURIComponent(hash.slice(6)));
  } catch {
    return undefined;
  }
}

/**
 * The invite this visitor came with, or used here before. It's taken out of the
 * address bar, so sharing the page later doesn't hand it out by accident.
 */
export function takeInvite(): Invite | undefined {
  const fresh = inAddress();
  if (window.location.hash.startsWith("#join=")) window.history.replaceState(window.history.state, "", window.location.pathname);
  try {
    if (fresh) localStorage.setItem(KEY, `${fresh.script}.${fresh.word}`);
    return fresh ?? read(localStorage.getItem(KEY));
  } catch {
    return fresh;
  }
}

export function forgetInvite() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // It was never saved, then.
  }
}

/** Opening an invite in a tab that's already on this page only changes the end of the address. */
export function reloadOnInvite(): () => void {
  const check = () => {
    if (inAddress()) window.location.reload();
  };
  window.addEventListener("hashchange", check);
  return () => window.removeEventListener("hashchange", check);
}
