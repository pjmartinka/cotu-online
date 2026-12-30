// The shared town, kept in a Google Sheet. This runs inside the Sheet, not on
// the website. The README says how to set it up.

/** The name of the Google Calendar whose events show on the map. */
const CALENDAR = "P Town";
const SITE = "https://pjmartinka.github.io/cotu-online/";

const PEOPLE = "People";
const INVITE = "Invite link";
const TRIMET_ID = "B7"; // Where the TriMet app ID goes on that tab.
const REQUESTS = "Feature requests";
const REQUEST_COLUMNS = ["Sent", "From", "Request"];
const MOST_REQUESTS = 1000;
const REQUEST_LENGTH = 500;
const GOING = "Going";
const GOING_COLUMNS = ["Event", "When", "Who", "Since", "Event ID", "Person ID"];
const MOST_GOING = 2000;
const VOUCHES = "Vouches";
const VOUCH_COLUMNS = ["Place", "Kind", "Where", "Who", "Since", "Person ID"];
const MOST_VOUCHES = 5000;
const VOUCHES_AT_ONCE = 50;
const PLACE_LENGTH = 100;
const COLUMNS = ["Name", "Near home", "Favorite place", "Look", "ID", "Last changed", "Says", "Key", "Invited by"];
// Who knows whom. Groups has a checkbox for everyone in each group, and the word at
// the top of a column is what people see. Connections has one pair to a row, and wins.
// The same pair can have a few rows there, for a few words.
const GROUPS = "Groups";
const GROUP_WORDS = ["buddies", "soccer", "work", "school", "neighbors", "roommates", "family"];
const CONNECTIONS = "Connections";
const CONNECTION_COLUMNS = ["Person", "Knows", "From where", "Said by", "Since", "Person ID", "Knows ID"];
const MOST_CONNECTIONS = 10000;
const TIES_AT_ONCE = 60;
// Offered to people along with the words at the top of Groups.
const MORE_WORDS = ["apps", "dinners", "happenstance"];
const WORDS_LENGTH = 60; // It can be several, with commas between them.
const MOST_WORDS = 3;
const NOT_REALLY = "don't know each other";
const APART = "keep apart";
const BOTH = "Both";
// Everyone's own links for bringing in a friend.
const INVITES = "Invites";
const INVITE_COLUMNS = ["Code", "From", "Since", "Joined", "Stop", "Person ID"];
const INVITE_DAYS = 14;
const INVITE_JOINS = 10;
// Someone may still be busy with their character when a link wears out.
const EXTRA_DAYS = 1;
const EXTRA_JOINS = 5;
const MOST_PEOPLE = 300;
const DAYS_AHEAD = 42;
const NAME_LENGTH = 16;
const SAYS_LENGTH = 80;
// Roughly Portland: west, south, east, north. Homes have to be in it. Events don't.
const AREA = [-122.9, 45.4, -122.4, 45.7];

/** Run this once by hand. It makes the tabs and checks the calendar. */
function setUp() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  peopleTab(book);
  if (!book.getSheetByName(INVITE)) {
    const invite = book.insertSheet(INVITE, 0);
    const word = Utilities.getUuid().replace(/-/g, "").slice(0, 12);
    // Plain text first, or a word like 12e34 would turn into a number.
    invite.getRange("B1:B2").setNumberFormat("@").setBackground("#fff3cf");
    invite.getRange("A1:B3").setValues([
      ["Paste the web app link here", ""],
      ["Secret word", word],
      ["Send this link to friends", ""],
    ]);
    invite.getRange("B3").setFormula(
      '=IFERROR("' + SITE + '#join=" & REGEXEXTRACT(B1, "/s/([^/]+)/exec") & "." & ENCODEURL(TRIM(B2)), "Waiting for the web app link above")',
    );
    invite.getRange("A5").setValue("To replace the link, change the secret word. The old link stops working right away.");
    invite.getRange("A7:A8").setValues([["TriMet app ID"], ["For live buses and MAX trains. It's free from developer.trimet.org/appid/registration"]]);
    invite.getRange(TRIMET_ID).setNumberFormat("@").setBackground("#fff3cf");
    invite.setColumnWidth(1, 220).setColumnWidth(2, 700);
  }
  requestsTab(book);
  goingTab(book);
  vouchesTab(book);
  groupsTab(book);
  connectionsTab(book);
  invitesTab(book);
  // Anyone who moved in before there were groups.
  readPeople(book.getSheetByName(PEOPLE)).forEach(({ id, name }) => listInGroups(book, id, name));
  const found = readCalendar(new Date()).length;
  console.log("All set. Found " + found + " upcoming events in " + CALENDAR + ".");
}

function peopleTab(book) {
  const tab = book.getSheetByName(PEOPLE) || book.insertSheet(PEOPLE);
  // An older script had fewer columns.
  if (String(tab.getRange(1, COLUMNS.length).getValue()) !== COLUMNS[COLUMNS.length - 1]) {
    // Plain text, or Sheets turns some names and spots into numbers and dates.
    tab.getRange(1, 1, tab.getMaxRows(), COLUMNS.length).setNumberFormat("@");
    tab.getRange(1, 1, 1, COLUMNS.length).setValues([COLUMNS]).setFontWeight("bold");
    tab.setFrozenRows(1);
  }
  return tab;
}

/** Feature requests, who's going to what, and who vouches for which place. */
const requestsTab = (book) => listTab(book, REQUESTS, REQUEST_COLUMNS, [160, 120, 600]);
const goingTab = (book) => listTab(book, GOING, GOING_COLUMNS, [260, 160, 120, 160, 260, 260]);
const vouchesTab = (book) => listTab(book, VOUCHES, VOUCH_COLUMNS, [260, 100, 160, 120, 160, 260]);
const groupsTab = (book) => listTab(book, GROUPS, ["Name", ...GROUP_WORDS, "ID"], [120]);
const connectionsTab = (book) => listTab(book, CONNECTIONS, CONNECTION_COLUMNS, [150, 150, 150, 120, 160, 260, 260]);
const invitesTab = (book) => listTab(book, INVITES, INVITE_COLUMNS, [120, 120, 160, 80, 80, 260]);

/** A tab that's only ever added to by the website. Made the first time it's needed. */
function listTab(book, name, columns, widths) {
  const kept = book.getSheetByName(name);
  if (kept) return kept;
  const tab = book.insertSheet(name, book.getNumSheets());
  tab.getRange(1, 1, tab.getMaxRows(), columns.length).setNumberFormat("@").setWrap(true);
  tab.getRange(1, 1, 1, columns.length).setValues([columns]).setFontWeight("bold");
  tab.setFrozenRows(1);
  widths.forEach((width, i) => tab.setColumnWidth(i + 1, width));
  return tab;
}

/** What you see when you open the web app link yourself. */
function doGet() {
  return ContentService.createTextOutput("COTU Online is running. Paste this page's address into the Invite link tab of your Sheet.");
}

/** The website asks for everything here. */
function doPost(request) {
  let answer;
  try {
    answer = reply(JSON.parse(request.postData.contents));
  } catch (error) {
    console.error(error);
    answer = { error: "broken" };
  }
  return ContentService.createTextOutput(JSON.stringify(answer)).setMimeType(ContentService.MimeType.JSON);
}

function reply(asked) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const who = letIn(book, asked);
  if (who.error) return who;
  // A page from before friends had links of their own, which would show everyone's homes.
  if (!asked.v && !who.master) return { error: "broken" };
  if (asked.live) return { moving: whatsMoving(String(book.getSheetByName(INVITE).getRange(TRIMET_ID).getValue()).trim()) };
  if (asked.request) return saveRequest(book, asked.request);
  if (asked.invite) return who.me ? inviteFrom(book, who.me) : { error: "broken" };
  const sheet = peopleTab(book);
  if (asked.save) {
    const problem = savePerson(book, sheet, asked.save, who);
    if (problem) return { error: problem };
  }
  const people = readPeople(sheet);
  const me = people.find(({ id }) => id === (who.me ? who.me.id : asked.save && asked.save.id));
  const isTheirs = ({ person }) => (me ? person === me.id : who.master);
  const events = upcomingEvents();
  if (asked.going && isTheirs(asked.going)) saveGoing(book, asked.going, people, events || []);
  if (asked.vouch && isTheirs(asked.vouch)) saveVouches(book, asked.vouch, people);
  // Whoever came with a friend's link knows that friend, unless they say otherwise.
  if (who.invite && me) saveTies(book, [{ who: who.invite.person, how: GROUP_WORDS[0], unlessKnown: true }], me, people);
  if (asked.ties && me) saveTies(book, asked.ties, me, people);
  const going = readGoing(book, events || []);
  const vouches = readVouches(book);
  // A page from before people had connections needs everything the old way.
  if (!asked.v) return { people: people.map(({ key, invitedBy, ...person }) => person), events, going, vouches };
  if (me && !me.key) giveKey(sheet, me, asked.me && asked.me.key);
  return { ...whatTheySee(book, me, who, people, going, vouches), events };
}

/**
 * Who is asking. "me" is someone in town, known by the key their device holds.
 * "master" is whoever has the link on the Invite link tab, who can be anyone, so
 * people who lose their device can get back in. "invite" is a friend's own link.
 */
function letIn(book, asked) {
  const cache = CacheService.getScriptCache();
  const pass = asked.me && asked.me.key ? "in " + asked.me.id + asked.me.key : "";
  // The buses ask three times a minute, so they skip looking through everything.
  if (asked.live && pass && cache.get(pass)) return {};
  const words = [asked.word, asked.old].filter(Boolean).map(String);
  const word = String(book.getSheetByName(INVITE).getRange("B2").getValue()).trim();
  const master = word !== "" && words.includes(word);
  if (asked.live && master) return { master };
  const mine = asked.me && readPeople(peopleTab(book)).find(({ id }) => id === asked.me.id);
  const me = mine && (master || (mine.key && mine.key === asked.me.key)) ? mine : undefined;
  if (me && pass) cache.put(pass, "yes", 1200);
  if (me || master) return { me, master };
  const invites = readInvites(book).filter(({ code }) => words.includes(code));
  const invite = invites.find((one) => isFresh(one, EXTRA_DAYS, EXTRA_JOINS));
  return invite ? { invite } : { error: invites.length ? "worn" : "link" };
}

function readPeople(sheet) {
  const rows = sheet.getLastRow() - 1;
  if (rows < 1) return [];
  return sheet
    .getRange(2, 1, rows, COLUMNS.length)
    .getValues()
    .map(readRow)
    .filter(Boolean);
}

/** One person, or nothing if the row was edited into something unreadable. */
function readRow([name, home, favorite, look, id, , says, key, invitedBy]) {
  try {
    const person = { id: String(id), name: String(name).trim(), home: readSpot(home), favorite: readSpot(favorite), look: JSON.parse(look), says: String(says).slice(0, SAYS_LENGTH), key: String(key), invitedBy: String(invitedBy) };
    return person.id && person.name && person.home && person.favorite ? person : null;
  } catch (error) {
    return null;
  }
}

// Spots are written latitude first, so they can be pasted into Google Maps.
const readSpot = (text) => tidySpot(String(text).split(",").map(Number).reverse());
const writeSpot = ([longitude, latitude]) => latitude.toFixed(4) + ", " + longitude.toFixed(4);

function tidySpot(spot) {
  if (!Array.isArray(spot) || spot.length !== 2 || !spot.every(Number.isFinite)) return null;
  const [longitude, latitude] = spot;
  const [west, south, east, north] = AREA;
  return longitude >= west && longitude <= east && latitude >= south && latitude <= north ? [longitude, latitude] : null;
}

// Text that starts with one of these would become a formula.
const plainText = (text, longest) => String(text || "").replace(/^[\s=+\-@']+/, "").trim().slice(0, longest);
const TIME = "MMM d yyyy, h:mm a";
const timeNow = () => Utilities.formatDate(new Date(), "America/Los_Angeles", TIME);

/** Adds a feature request to the bottom of its tab. */
function saveRequest(book, asked) {
  const text = plainText(asked.text, REQUEST_LENGTH);
  if (!text) return { error: "broken" };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const tab = requestsTab(book);
    const row = tab.getLastRow() + 1;
    if (row > MOST_REQUESTS) return { error: "full" };
    tab.getRange(row, 1, 1, REQUEST_COLUMNS.length).setNumberFormat("@").setValues([[timeNow(), plainText(asked.from, NAME_LENGTH), text]]);
    SpreadsheetApp.flush();
    return { noted: true };
  } finally {
    lock.releaseLock();
  }
}

/** Notes that someone is going to an event, or takes that back. */
function saveGoing(book, asked, people, events) {
  const event = events.find(({ id }) => id === asked.event);
  const person = people.find(({ id }) => id === asked.person);
  if (!event || !person) return;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const tab = goingTab(book);
    const known = goingRows(tab).findIndex(([eventId, personId]) => eventId === event.id && personId === person.id);
    if (asked.yes && known < 0) {
      // Makes room by letting go of the oldest.
      if (tab.getLastRow() > MOST_GOING) tab.deleteRows(2, 200);
      const when = Utilities.formatDate(new Date(event.start), "America/Los_Angeles", event.allDay ? "MMM d yyyy" : "MMM d yyyy, h:mm a");
      tab
        .getRange(tab.getLastRow() + 1, 1, 1, GOING_COLUMNS.length)
        .setNumberFormat("@")
        .setValues([[plainText(event.title, 200), when, plainText(person.name, NAME_LENGTH), timeNow(), event.id, person.id]]);
    } else if (!asked.yes && known >= 0) tab.deleteRows(known + 2, 1);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

/** Every event ID and person ID on the Going tab. */
function goingRows(tab) {
  const rows = tab.getLastRow() - 1;
  return rows < 1 ? [] : tab.getRange(2, GOING_COLUMNS.indexOf("Event ID") + 1, rows, 2).getValues().map((pair) => pair.map(String));
}

/** The same, for events that are still to come. */
function readGoing(book, events) {
  const tab = book.getSheetByName(GOING);
  const ids = new Set(events.map(({ id }) => id));
  return tab ? goingRows(tab).filter(([eventId]) => ids.has(eventId)) : [];
}

/** Notes which places someone vouches for, or no longer does. */
function saveVouches(book, asked, people) {
  const person = people.find(({ id }) => id === asked.person);
  if (!person || !Array.isArray(asked.places)) return;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const tab = vouchesTab(book);
    for (const place of asked.places.slice(0, VOUCHES_AT_ONCE)) {
      const name = plainText(place.name, PLACE_LENGTH);
      const at = tidySpot(place.at);
      if (!name || !at) continue;
      const kind = /^[a-z]{1,20}$/.test(place.kind) ? place.kind : "";
      const known = vouchRows(tab).findIndex((row) => row[0] === name && row[2] === writeSpot(at) && row[5] === person.id);
      if (place.yes && known < 0) {
        // Makes room by letting go of the oldest.
        if (tab.getLastRow() > MOST_VOUCHES) tab.deleteRows(2, 200);
        tab
          .getRange(tab.getLastRow() + 1, 1, 1, VOUCH_COLUMNS.length)
          .setNumberFormat("@")
          .setValues([[name, kind, writeSpot(at), plainText(person.name, NAME_LENGTH), timeNow(), person.id]]);
      } else if (!place.yes && known >= 0) tab.deleteRows(known + 2, 1);
    }
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

/** Every row of the Vouches tab, in the order of its columns. */
function vouchRows(tab) {
  const rows = tab.getLastRow() - 1;
  return rows < 1 ? [] : tab.getRange(2, 1, rows, VOUCH_COLUMNS.length).getValues().map((row) => row.map(String));
}

/** Each one as name, kind, spot and person ID. Rows edited into something unreadable are skipped. */
function readVouches(book) {
  const tab = book.getSheetByName(VOUCHES);
  if (!tab) return [];
  return vouchRows(tab)
    .map(([name, kind, where, , , id]) => [name, kind, readSpot(where), id])
    .filter(([name, , at, id]) => name && at && id);
}

/** Adds someone, or updates them. Says what's wrong if it can't. */
function savePerson(book, sheet, asked, { me, master, invite }) {
  const id = String(asked.id);
  const name = plainText(asked.name, NAME_LENGTH);
  const home = tidySpot(asked.home);
  const favorite = tidySpot(asked.favorite);
  const choices = Object.entries(asked.look || {}).filter(([key, value]) => /^[a-zA-Z]{1,30}$/.test(key) && Number.isInteger(value) && value >= 0 && value < 1000);
  if (!/^[\w-]{8,40}$/.test(id) || !name || !home || !favorite || choices.length > 100) return "broken";

  // One at a time, or two friends saving together could land on the same row.
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const rows = sheet.getLastRow() - 1;
    const kept = rows > 0 ? sheet.getRange(2, 1, rows, COLUMNS.length).getValues() : [];
    const known = kept.findIndex((row) => String(row[COLUMNS.indexOf("ID")]) === id);
    const before = kept[known] || [];
    const key = String(before[COLUMNS.indexOf("Key")] || "");
    // Only they can change themselves. Sending the same new person twice is fine.
    if (known >= 0 && !master && !(me && me.id === id) && !(key && key === asked.key)) return "broken";
    if (known < 0 && !master && !invite) return "link";
    if (known < 0 && kept.length >= MOST_PEOPLE) return "full";
    const row = known < 0 ? sheet.getLastRow() + 1 : known + 2;
    // A page opened before people could talk doesn't mention it, so nothing changes.
    const says = asked.says === undefined ? String(before[COLUMNS.indexOf("Says")] || "") : plainText(asked.says, SAYS_LENGTH);
    const invitedBy = known < 0 ? (invite ? invite.from : "") : String(before[COLUMNS.indexOf("Invited by")] || "");
    sheet
      .getRange(row, 1, 1, COLUMNS.length)
      .setNumberFormat("@")
      .setValues([[name, writeSpot(home), writeSpot(favorite), JSON.stringify(Object.fromEntries(choices)), id, timeNow(), says, key || goodKey(asked.key), invitedBy]]);
    if (known < 0 && invite) countJoin(book, invite);
    if (known < 0 || String(before[0]) !== name) listInGroups(book, id, name);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

/** What a device has to show to be someone. */
const goodKey = (key) => (/^[\w-]{20,40}$/.test(key || "") ? key : Utilities.getUuid());

/** For someone from before there were keys. */
function giveKey(sheet, me, wanted) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    // Their other device may have got there first.
    const row = readPeople(sheet).find(({ id }) => id === me.id);
    me.key = (row && row.key) || goodKey(wanted);
    const at = sheet.getRange(1, COLUMNS.indexOf("ID") + 1, sheet.getLastRow(), 1).getValues().findIndex(([id]) => String(id) === me.id);
    if (at > 0) sheet.getRange(at + 1, COLUMNS.indexOf("Key") + 1).setNumberFormat("@").setValue(me.key);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

/** The headings and rows of a tab that may have a line of help above them. */
function readTable(tab, first) {
  const values = tab.getDataRange().getValues();
  const top = values.findIndex(([cell]) => cell === first);
  return top < 0 ? { titles: [], rows: [], from: 1 } : { titles: values[top].map((title) => String(title).trim()), rows: values.slice(top + 1), from: top + 2 };
}

/** Puts someone new on the Groups tab, in no group yet, or changes their name there. */
function listInGroups(book, id, name) {
  const tab = groupsTab(book);
  const { titles, rows, from } = readTable(tab, "Name");
  const column = titles.indexOf("ID");
  if (column < 0) return;
  const known = rows.findIndex((row) => String(row[column]) === id);
  const last = rows.reduce((found, row, i) => (row[0] || row[column] ? i : found), -1);
  const row = from + (known < 0 ? last + 1 : known);
  tab.getRange(row, 1).setNumberFormat("@").setValue(name);
  if (known >= 0) return;
  tab.getRange(row, column + 1).setNumberFormat("@").setValue(id);
  if (column > 1) tab.getRange(row, 2, 1, column - 1).insertCheckboxes();
}

const pairOf = (a, b) => [a, b].sort().join(" ");

/** Every pair of people with something to say about them, and what. */
function readTies(book, people) {
  const ties = new Map();
  const ids = new Set(people.map(({ id }) => id));
  const groups = readTable(groupsTab(book), "Name");
  const column = groups.titles.indexOf("ID");
  groups.titles.forEach((how, i) => {
    if (i === 0 || i === column || !how) return;
    const members = groups.rows.filter((row) => row[i] === true).map((row) => String(row[column])).filter((id) => ids.has(id));
    members.forEach((a, n) =>
      members.slice(n + 1).forEach((b) => {
        const words = new Set((ties.get(pairOf(a, b)) || { how: how }).how.split(", "));
        if (words.size < MOST_WORDS) words.add(how);
        ties.set(pairOf(a, b), { how: [...words].join(", "), by: "" });
      }),
    );
  });
  // Rows filled in by hand only have names. A name that was changed there wins over the ID beside it.
  const idFor = (name, id) => {
    const named = people.filter((person) => person.name === String(name).trim());
    return !named.length || named.some((person) => person.id === id) ? id : named[0].id;
  };
  const tab = connectionsTab(book);
  const table = readTable(tab, "Person");
  table.rows.forEach(([one, other, how, by, , oneId, otherId], i) => {
    const [a, b] = [idFor(one, String(oneId || "")), idFor(other, String(otherId || ""))];
    if (!a || !b || a === b) return;
    if (a !== oneId || b !== otherId) tab.getRange(table.from + i, CONNECTION_COLUMNS.indexOf("Person ID") + 1, 1, 2).setNumberFormat("@").setValues([[a, b]]);
    // With no word, a group they share says it.
    const said = String(how).trim().slice(0, WORDS_LENGTH);
    const before = ties.get(pairOf(a, b)) || { how: GROUP_WORDS[0] };
    const above = before.row ? [...before.above, before.row] : [];
    // Only the first person said so, unless it came from the Sheet or both agree.
    const sayer = by && by !== BOTH ? a : "";
    ties.set(pairOf(a, b), {
      how: above.length ? bothWords(before.how, said) : said || before.how,
      by: above.length && before.by !== sayer ? "" : sayer,
      row: table.from + i,
      above,
    });
  });
  return ties;
}

/** What two rows about the same pair come to. */
function bothWords(one, other) {
  if (one === APART || other === APART) return APART;
  if (!other || one === NOT_REALLY || other === NOT_REALLY) return other || one;
  return [...new Set(`${one}, ${other}`.split(", "))].slice(0, MOST_WORDS).join(", ");
}

const isTie = (tie) => tie !== undefined && tie.how !== NOT_REALLY && tie.how !== APART;

/** Notes who someone knows and how, or that they don't. */
function saveTies(book, asked, me, people) {
  if (!Array.isArray(asked)) return;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const tab = connectionsTab(book);
    const ties = readTies(book, people);
    for (const one of asked.slice(0, TIES_AT_ONCE)) {
      const friend = people.find(({ id }) => id === one.who && id !== me.id);
      if (!friend) continue;
      const tie = ties.get(pairOf(me.id, friend.id));
      // Whoever keeps the Sheet can undo this one, by deleting the row.
      if (tie && (tie.how === APART || one.unlessKnown)) continue;
      const how = one.apart ? APART : one.no ? NOT_REALLY : plainText(one.how, WORDS_LENGTH);
      if (!how || (!one.apart && !one.no && (how === APART || how === NOT_REALLY))) continue;
      if (!tie && one.no) continue;
      const agreed = isTie(tie) && tie.by !== me.id;
      const row = tie && tie.row ? tie.row : Math.max(tab.getLastRow(), 1) + 1;
      if (row > MOST_CONNECTIONS) return;
      if (row > tab.getMaxRows()) tab.insertRowsAfter(tab.getMaxRows(), 200);
      tab
        .getRange(row, 1, 1, CONNECTION_COLUMNS.length)
        .setNumberFormat("@")
        .setValues([[me.name, friend.name, how, agreed && !one.no && !one.apart ? BOTH : me.name, timeNow(), me.id, friend.id]]);
      // This row says it all now.
      if (tie && tie.above) tie.above.forEach((other) => tab.getRange(other, 1, 1, CONNECTION_COLUMNS.length).clearContent());
      ties.set(pairOf(me.id, friend.id), { how, by: agreed ? "" : me.id, row, above: [] });
    }
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

/** Everyone's own links. */
function readInvites(book) {
  const { rows, from } = readTable(invitesTab(book), "Code");
  return rows.map(([code, name, since, joined, stop, personId], i) => ({ code: String(code), from: String(name), since: String(since), joined: Number(joined) || 0, stopped: String(stop).trim() !== "", person: String(personId), row: from + i })).filter(({ code }) => code);
}

function isFresh({ since, joined, stopped }, days = 0, joins = 0) {
  if (stopped || joined >= INVITE_JOINS + joins) return false;
  const made = Utilities.parseDate(since, "America/Los_Angeles", TIME).getTime();
  return Date.now() - made < (INVITE_DAYS + days) * 86400000;
}

/** Someone's link for bringing in friends. It's a new one if theirs wore out. */
function inviteFrom(book, me) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const mine = readInvites(book).filter(({ person }) => person === me.id);
    if (mine.some(({ stopped }) => stopped)) return { error: "stopped" };
    const kept = mine.find((one) => isFresh(one));
    if (kept) return { code: kept.code };
    const code = Utilities.getUuid().replace(/-/g, "").slice(0, 12);
    const tab = invitesTab(book);
    tab.getRange(tab.getLastRow() + 1, 1, 1, INVITE_COLUMNS.length).setNumberFormat("@").setValues([[code, me.name, timeNow(), "0", "", me.id]]);
    SpreadsheetApp.flush();
    return { code };
  } finally {
    lock.releaseLock();
  }
}

/** Only called while nobody else can save. */
function countJoin(book, { code }) {
  const invite = readInvites(book).find((one) => one.code === code);
  if (invite) invitesTab(book).getRange(invite.row, INVITE_COLUMNS.indexOf("Joined") + 1).setValue(String(invite.joined + 1));
}

/**
 * The town through one person's eyes. Everyone shows up, but only friends' homes
 * and the vouches of friends and their friends go along. Someone who only has an
 * invite so far sees the town as a friend of whoever sent it.
 */
function whatTheySee(book, me, { master, invite }, people, going, vouches) {
  const ties = readTies(book, people);
  const tie = (a, b) => ties.get(pairOf(a, b));
  const eyes = me || (invite && people.find(({ id }) => id === invite.person));
  const friends = new Map(people.map(({ id }) => [id, new Set()]));
  for (const pair of ties.keys()) {
    const [a, b] = pair.split(" ");
    if (!isTie(ties.get(pair)) || !friends.has(a) || !friends.has(b)) continue;
    friends.get(a).add(b);
    friends.get(b).add(a);
  }
  const apart = ({ id }) => eyes && tie(eyes.id, id) && tie(eyes.id, id).how === APART;
  const seen = people.filter((person) => person !== me && !apart(person));
  const mine = eyes ? [...friends.get(eyes.id)] : [];
  // The friend someone shares the most people with explains strangers best.
  const shared = new Map(mine.map((id) => [id, mine.filter((other) => friends.get(id).has(other)).length]));
  mine.sort((a, b) => shared.get(b) - shared.get(a));

  const shown = seen.map(({ id, name, look, favorite, home, says }) => {
    const person = { id, name, look, favorite, says };
    if (!eyes) return person;
    if (id === eyes.id) return { ...person, near: 1 };
    const known = tie(eyes.id, id);
    if (isTie(known)) {
      if (!me) return { ...person, near: 2, via: [eyes.id, known.how, 0] };
      // Saying you know someone isn't enough to learn where they live.
      return { ...person, near: 1, how: known.how, ...(known.by === id ? { asks: true } : {}), ...(known.by !== me.id ? { home } : {}) };
    }
    if (!me) return { ...person, near: 3 };
    const through = mine.filter((friend) => friends.get(id).has(friend));
    return through.length ? { ...person, near: 2, via: [through[0], tie(through[0], id).how, through.length - 1] } : { ...person, near: 3 };
  });
  const visible = new Set([...shown.map(({ id }) => id), ...(me ? [me.id] : [])]);
  const close = new Set(shown.filter(({ near }) => near !== 3).map(({ id }) => id).concat(me ? me.id : []));
  const groups = readTable(groupsTab(book), "Name").titles.filter((title, i) => i > 0 && title && title !== "ID");
  // Someone's own word is only offered to others once a second pair uses it.
  const uses = new Map();
  for (const known of ties.values()) if (isTie(known)) known.how.split(",").map((word) => word.trim()).forEach((word) => uses.set(word, (uses.get(word) || 0) + 1));
  const popular = [...uses.keys()].filter((word) => word && uses.get(word) > 1).sort((a, b) => uses.get(b) - uses.get(a));
  return {
    people: shown,
    you: me && { id: me.id, key: me.key, name: me.name, look: me.look, home: me.home, favorite: me.favorite, says: me.says },
    going: going.filter(([, id]) => visible.has(id)),
    vouches: vouches.filter(([, , , id]) => close.has(id)),
    words: [...new Set([...groups, ...MORE_WORDS, ...popular])],
    // Whose link this is, until there's a character.
    inviter: !me && eyes ? eyes.id : undefined,
    // Whether they may say "that's me" about someone.
    master: master || undefined,
  };
}

/**
 * Buses, trains and planes near town right now. Everyone shares one answer for a
 * little while, so a busy map doesn't pester anyone.
 */
function whatsMoving(trimetId) {
  const cache = CacheService.getScriptCache();
  const kept = cache.get("moving");
  if (kept) return JSON.parse(kept);
  const moving = [].concat(trimetId ? askFor(trimetAddress(trimetId), readTrimet) : [], askFor(PLANES, readPlanes));
  const text = JSON.stringify(moving);
  if (text.length < 95000) cache.put("moving", text, 15);
  return moving;
}

const PLANES = "https://api.adsb.lol/v2/point/45.53/-122.65/15"; // Within 15 nautical miles.
const trimetAddress = (id) => "https://developer.trimet.org/ws/v2/vehicles?appID=" + encodeURIComponent(id) + "&bbox=" + AREA.join(",");

/** One feed's answer, or nothing if it's having a bad day. */
function askFor(address, read) {
  try {
    return read(JSON.parse(UrlFetchApp.fetch(address).getContentText()));
  } catch (error) {
    // The address holds the app ID, so it stays out of the log.
    console.error("A live feed didn't answer: " + address.split("?")[0]);
    return [];
  }
}

// Each row: kind, id, name, sign, longitude, latitude, bearing, meters up, meters a second.
function readTrimet({ resultSet }) {
  return (resultSet.vehicle || []).map((v) => [v.type === "rail" ? "rail" : "bus", String(v.vehicleID), String(v.routeNumber), String(v.signMessage || v.routeNumber).slice(0, 24), v.longitude, v.latitude, v.bearing]);
}

function readPlanes({ ac }) {
  return (ac || [])
    .filter(({ lat, lon, alt_baro }) => lat && lon && alt_baro > 0 && alt_baro < 15000)
    .map(({ hex, flight, lat, lon, track, alt_baro, gs }) => ["plane", hex, (flight || "").trim(), (flight || "").trim(), lon, lat, track || 0, Math.round(alt_baro * 0.3048), Math.round((gs || 0) * 0.5144)]);
}

/** Upcoming events, or null if the calendar can't be read. */
function upcomingEvents() {
  const cache = CacheService.getScriptCache();
  // An older script kept "events" answers, without their IDs.
  const kept = cache.get("dated events");
  if (kept) return JSON.parse(kept);
  try {
    const events = readCalendar(new Date());
    const text = JSON.stringify(events);
    // Google keeps at most 100 KB. Beyond that, the calendar is read each time.
    if (text.length < 30000) cache.put("dated events", text, 600);
    return events;
  } catch (error) {
    console.error(error);
    return null;
  }
}

function readCalendar(now) {
  const calendar = CalendarApp.getCalendarsByName(CALENDAR)[0];
  if (!calendar) throw new Error('There is no calendar named "' + CALENDAR + '". Check the name at the top of this script.');
  const until = new Date(now.getTime() + DAYS_AHEAD * 86400000);
  const { PRIVATE, CONFIDENTIAL } = CalendarApp.Visibility;
  return calendar
    .getEvents(now, until)
    .filter((event) => ![PRIVATE, CONFIDENTIAL].includes(event.getVisibility()))
    .map((event) => {
      const allDay = event.isAllDayEvent();
      const place = event.getLocation() || "";
      const note = (event.getDescription() || "").slice(0, 1500);
      const start = (allDay ? event.getAllDayStartDate() : event.getStartTime()).getTime();
      return {
        // Every date of a repeating event has the same ID, so those get their start added.
        id: event.getId() + (event.isRecurringEvent() ? " " + start : ""),
        title: event.getTitle(),
        place,
        note,
        at: findAddress(place) || findAddress(streetAddress(note)),
        allDay,
        start,
        end: (allDay ? event.getAllDayEndDate() : event.getEndTime()).getTime(),
      };
    });
}

/** The first thing in a note that looks like a Portland street address. */
function streetAddress(note) {
  const found = note.replace(/<[^>]*>/g, "\n").match(/\b\d{1,5} (?:N|NE|NW|S|SE|SW)\.? [A-Z0-9][^\n,;()]{2,40}/);
  return found ? found[0] : "";
}

/** Where an address is, anywhere in the world, as [longitude, latitude], or null. Asks Google once for each. */
function findAddress(address) {
  const wanted = address.trim().slice(0, 200);
  if (!wanted) return null;
  const store = PropertiesService.getScriptProperties();
  // An older script kept "at:" answers, without the places outside Portland.
  const key = "spot:" + wanted;
  const kept = store.getProperty(key);
  if (kept) return JSON.parse(kept);
  try {
    const [west, south, east, north] = AREA;
    // Anything that doesn't name a town or state is probably in Portland.
    const query = /[Pp]ortland|, *[A-Z]{2}\b|, *USA$/.test(wanted) ? wanted : wanted + ", Portland, OR";
    const answer = Maps.newGeocoder().setBounds(south, west, north, east).setRegion("us").geocode(query);
    if (answer.status !== "OK" && answer.status !== "ZERO_RESULTS") return null;
    const best = (answer.results || [])[0];
    const spot = best && [best.geometry.location.lng, best.geometry.location.lat];
    // "Portland" alone finds the middle of the city, which isn't a place to go.
    // Farther away, the name of a town is plenty, since the map only shows its direction.
    const tooVague = ["administrative_area_level_1", "country"].concat(spot && tidySpot(spot) ? ["locality", "postal_code", "neighborhood", "administrative_area_level_2", "route"] : []);
    const at = best && !best.types.some((type) => tooVague.includes(type)) ? spot : null;
    store.setProperty(key, JSON.stringify(at));
    return at;
  } catch (error) {
    console.error(error);
    return null;
  }
}
