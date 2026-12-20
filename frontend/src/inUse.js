// Deleting a tool or a document takes effect on calls straight away, so first: do callers depend on it?

/** Names of the agents whose published version has this tool switched on. Throws when the server does not say (an
 * older one, during a deploy), so that the caller asks first. */
export function publishedUsers(agents, tool) {
  if (agents.some((a) => a.live_version && !a.live_version.tools)) throw new Error("published tools unknown");
  return agents.filter((a) => a.live_version?.tools.includes(tool)).map((a) => a.name);
}
