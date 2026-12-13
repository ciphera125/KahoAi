// The guided tour: one step per page, in sidebar order, said for someone who has never seen the
// product. A step with a path takes you to that page while you read about it.
export const STEPS = [
  { title: "Welcome to Kaho AI", points: ["AI makes your phone calls", "It talks like a person", "This tour shows each page", "Skip any time"] },
  { path: "dashboard", title: "Dashboard", points: ["See your calls here", "See who picked up", "Check it every day"] },
  { path: "calls", title: "Calls", points: ["Pick an agent and a number", "Press Call now", "Old calls are listed below"] },
  { path: "live", title: "Live", points: ["Watch calls as they happen", "Read what is being said"] },
  { path: "bulk", title: "Bulk calls", points: ["Call many people at once", "Upload a list of numbers", "Pick an agent", "It calls them for you"] },
  { path: "contacts", title: "Contacts", points: ["Your phone book", "Add names and numbers", "Mark who must not be called"] },
  { path: "agents", title: "Agents", points: ["An agent is your AI caller", "Give it a name and voice", "Tell it what to do"] },
  { path: "prompts", title: "Prompts", points: ["The notes your agent follows", "Write what it should say", "Old versions are kept"] },
  { path: "numbers", title: "Numbers", points: ["Calls come from these numbers", "Add your phone number here"] },
  { path: "team", title: "Team", points: ["People who work with you", "Give each person a role"] },
  { path: "tasks", title: "Tasks", points: ["Things to remind people about", "Like paying an EMI"] },
  { path: "tool-calls", title: "Tool calls", points: ["What your agent did", "Red means you should look"] },
  { path: "your-tools", title: "Your own tools", points: ["Teach your agent new things", "Say it in plain words"] },
  { path: "tags", title: "Tags", points: ["Coloured labels for contacts", "Find people fast"] },
  { path: "errors", title: "Error Logs", points: ["Problems show up here", "Read it and fix it", "Press Acknowledge when done"] },
  { path: "settings", title: "Settings", points: ["Rules for your team", "Your plan and minutes", "Check everything is working"] },
  { title: "You are ready", points: ["That is all", "Press the ? to see it again", "Happy calling!"] },
];

// The tour starts by itself once for someone who has just signed up (owner, 2026-12-12): not for people who have had
// an account a while, and never again once it was started, finished or skipped. Same shape as planPrompt.js.
export const NEW_ACCOUNT_MS = 24 * 60 * 60 * 1000;
const seenKey = (userId) => `kaho.tour-seen.${userId}`;

export function shouldAutoStartTour(me, store, now = Date.now()) {
  if (!me?.id) return false;
  const made = Date.parse(me.created_at);
  if (!Number.isFinite(made) || made > now || now - made > NEW_ACCOUNT_MS) return false;
  try { return store.getItem(seenKey(me.id)) === null; } catch { return false; }
}

export function markTourSeen(userId, store) {
  try { store.setItem(seenKey(userId), "1"); } catch { /* storage blocked: the tour then stays quiet */ }
}

// Where the card goes when there is something to point at: just right of the menu item, its arrow level
// with the item's middle, never off the window. Null keeps it in the corner (no target, or a small screen).
export function tourPosition(target, card, view, gap = 16) {
  if (!target || view.width < target.right + gap + card.width + 8) return null;
  const middle = target.top + target.height / 2;
  const top = Math.max(8, Math.min(middle - card.height / 3, view.height - card.height - 8));
  return { left: target.right + gap, top, arrow: middle - top };
}
