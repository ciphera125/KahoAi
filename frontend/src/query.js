// Values that arrive in a page's link. Each is checked against what this organization actually has; nothing in a
// URL is trusted as it stands.

/** The agent a "Test call" link asks for (/calls?agent=ID), if it is one of `agents`; otherwise "". */
export function agentFromQuery(search, agents) {
  const id = new URLSearchParams(search || "").get("agent");
  return id && Array.isArray(agents) && agents.some((a) => a.id === id) ? id : "";
}
