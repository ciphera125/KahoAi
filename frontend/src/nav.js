// The sidebar: [path, icon, label] in groups. The tour walks the same list.
export const NAV = [
  ["Operate", [["dashboard", "dash", "Dashboard"], ["calls", "call", "Calls"], ["live", "live", "Live"], ["bulk", "bulk", "Bulk calls"], ["contacts", "contacts", "Contacts"]]],
  ["Configure", [["agents", "agent", "Agents"], ["prompts", "prompt", "Prompts"], ["numbers", "numbers", "Numbers"], ["team", "team", "Team"]]],
  ["Inspect", [["tasks", "check", "Tasks"], ["tool-calls", "tool", "Tool calls"], ["your-tools", "plug", "Your own tools"], ["tags", "tag", "Tags"], ["errors", "warn", "Error Logs"], ["settings", "settings", "Settings"]]],
];

// Settings' tabs: [id, label]. The page and the header's breadcrumb read the same list.
export const SETTINGS_TABS = [["organization", "Organization"], ["people", "People"], ["billing", "Billing"], ["calls", "Call rules"],
  ["roles", "Roles and access"], ["meetings", "Meetings (Calendly)"], ["usage", "Usage"], ["system", "Is everything working?"], ["audit", "Audit log"]];

// A page opened from a list keeps the list it came from.
const CHILD = { agents: "Agent", bulk: "Run" };

/** The header's breadcrumb: [section, page, ...]. A path that is not in the menu gets nothing rather than a guess.
 * nav is the Studio's menu unless another site (the admin site) passes its own. */
export function crumbs(pathname, search = "", nav = NAV) {
  const [first, ...rest] = String(pathname).split("/").filter(Boolean);
  for (const [section, items] of nav) {
    const item = items.find(([path]) => path === first);
    if (!item) continue;
    const out = [section, item[2]];
    if (rest.length && CHILD[first]) out.push(CHILD[first]);
    if (first === "settings") {
      const tab = SETTINGS_TABS.find(([id]) => id === new URLSearchParams(search).get("tab"));
      if (tab) out.push(tab[1]);
    }
    return out;
  }
  return [];
}
