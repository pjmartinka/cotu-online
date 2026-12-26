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
const COLUMNS = ["Name", "Near home", "Favorite place", "Look", "ID", "Last changed", "Says"];
const MOST_PEOPLE = 150;
const DAYS_AHEAD = 42;
const NAME_LENGTH = 16;
const SAYS_LENGTH = 80;
// Roughly Portland: west, south, east, north. Homes have to be in it. Events don't.
const AREA = [-122.9, 45.4, -122.4, 45.7];

/** Run this once by hand. It makes the tabs and checks the calendar. */
function setUp() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const people = book.getSheetByName(PEOPLE) || book.insertSheet(PEOPLE);
  // Plain text, or Sheets turns some names and spots into numbers and dates.
  people.getRange(1, 1, people.getMaxRows(), COLUMNS.length).setNumberFormat("@");
  people.getRange(1, 1, 1, COLUMNS.length).setValues([COLUMNS]).setFontWeight("bold");
  people.setFrozenRows(1);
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
  const found = readCalendar(new Date()).length;
  console.log("All set. Found " + found + " upcoming events in " + CALENDAR + ".");
}

/** Feature requests, who's going to what, and who vouches for which place. */
const requestsTab = (book) => listTab(book, REQUESTS, REQUEST_COLUMNS, [160, 120, 600]);
const goingTab = (book) => listTab(book, GOING, GOING_COLUMNS, [260, 160, 120, 160, 260, 260]);
const vouchesTab = (book) => listTab(book, VOUCHES, VOUCH_COLUMNS, [260, 100, 160, 120, 160, 260]);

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
  const word = String(book.getSheetByName(INVITE).getRange("B2").getValue()).trim();
  if (!word || asked.word !== word) return { error: "link" };
  if (asked.live) return { moving: whatsMoving(String(book.getSheetByName(INVITE).getRange(TRIMET_ID).getValue()).trim()) };
  if (asked.request) return saveRequest(book, asked.request);
  const sheet = book.getSheetByName(PEOPLE);
  if (asked.save) {
    const problem = savePerson(sheet, asked.save);
    if (problem) return { error: problem };
  }
  const people = readPeople(sheet);
  const events = upcomingEvents();
  if (asked.going) saveGoing(book, asked.going, people, events || []);
  if (asked.vouch) saveVouches(book, asked.vouch, people);
  return { people, events, going: readGoing(book, events || []), vouches: readVouches(book) };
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
function readRow([name, home, favorite, look, id, , says]) {
  try {
    const person = { id: String(id), name: String(name).trim(), home: readSpot(home), favorite: readSpot(favorite), look: JSON.parse(look), says: String(says).slice(0, SAYS_LENGTH) };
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
const timeNow = () => Utilities.formatDate(new Date(), "America/Los_Angeles", "MMM d yyyy, h:mm a");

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
function savePerson(sheet, asked) {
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
    const ids = rows > 0 ? sheet.getRange(2, COLUMNS.indexOf("ID") + 1, rows, 1).getValues().map(([value]) => String(value)) : [];
    const known = ids.indexOf(id);
    if (known < 0 && ids.length >= MOST_PEOPLE) return "full";
    const row = known < 0 ? sheet.getLastRow() + 1 : known + 2;
    // A page opened before people could talk doesn't mention it, so nothing changes.
    const says = asked.says === undefined ? String(sheet.getRange(row, COLUMNS.indexOf("Says") + 1).getValue()) : plainText(asked.says, SAYS_LENGTH);
    sheet
      .getRange(row, 1, 1, COLUMNS.length)
      .setNumberFormat("@")
      .setValues([[name, writeSpot(home), writeSpot(favorite), JSON.stringify(Object.fromEntries(choices)), id, timeNow(), says]]);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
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
