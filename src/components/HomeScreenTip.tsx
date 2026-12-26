"use client";

import { useEffect, useState } from "react";
import { type Offer, type Phone, dontAskAgain, packForHomeScreen, phoneToAsk } from "../town/homeScreen";
import "./HomeScreenTip.css";

/** Suggests keeping the town on the home screen. Shows up once, on phones only. */
export function HomeScreenTip({ shown }: { shown: boolean }) {
  const [phone, setPhone] = useState<Phone>();
  const [offer, setOffer] = useState<Offer>();

  useEffect(() => {
    setPhone(phoneToAsk());
    const keep = (event: Event) => {
      event.preventDefault();
      setOffer(event as Offer);
    };
    const done = () => {
      dontAskAgain();
      setPhone(undefined);
    };
    window.addEventListener("beforeinstallprompt", keep);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", keep);
      window.removeEventListener("appinstalled", done);
    };
  }, []);

  const visible = shown && phone !== undefined;
  useEffect(() => {
    if (visible && phone === "iphone") packForHomeScreen();
  }, [visible, phone]);

  if (!visible) return null;

  const close = () => {
    dontAskAgain();
    setPhone(undefined);
  };
  const add = async () => {
    await offer?.prompt();
    close();
  };

  return (
    <aside className="home-tip" aria-label="Add to your home screen">
      <h2>Keep COTU on your home screen</h2>
      {phone === "iphone" ? (
        <p>
          By the web address, tap <LinesIcon /> or <DotsIcon />, then Share <ShareIcon />. If you can already see Share, start there.{" "}
          <b>Add to Home Screen</b> is in that list, or under View More.
        </p>
      ) : offer ? (
        <p>It opens full screen, like an app.</p>
      ) : (
        <p>
          Tap your browser’s three dots, then <b>Add to home screen</b>. It opens full screen, like an app.
        </p>
      )}
      <div className="picker-end">
        {offer && <button type="button" className="gold" onClick={add}>Add it</button>}
        <button type="button" onClick={close}>{offer ? "No thanks" : "Got it"}</button>
      </div>
    </aside>
  );
}

// Safari's menu has moved around: three lines from iOS 27, three dots in iOS 26,
// and some layouts show Share by itself.
const LinesIcon = () => (
  <svg viewBox="0 0 24 24" role="img" aria-label="(three lines)">
    <path d="M4 7h16M4 12h16M4 17h10" />
  </svg>
);

const DotsIcon = () => (
  <svg viewBox="0 0 24 24" role="img" aria-label="(three dots)">
    <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="4" />
  </svg>
);

/** The square with an arrow that iPhones use for sharing. */
const ShareIcon = () => (
  <svg viewBox="0 0 24 24" role="img" aria-label="(a square with an arrow pointing up)">
    <path d="M8 9.5H5.500v11h13v-11H16M12 15V3M8 6.5 12 2.7l4 3.800" />
  </svg>
);
