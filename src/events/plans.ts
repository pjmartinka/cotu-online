// Which made-up events this visitor is going to. Only this browser knows.
// Plans for real events are kept in the Sheet.

const KEY = "cotu-online.plans";

export function loadPlans(): Record<string, boolean> {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(ids) ? Object.fromEntries(ids.map((id) => [String(id), true])) : {};
  } catch {
    return {};
  }
}

export function savePlans(plans: Record<string, boolean>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(Object.keys(plans).filter((id) => plans[id])));
  } catch {
    // Private windows may refuse. It still holds until the tab closes.
  }
}
