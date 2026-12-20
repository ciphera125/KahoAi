// Deleting a tool or a document takes effect on calls straight away, so first: do callers depend on it?

/** Names of the agents whose published version has this tool switched on. */
export const publishedUsers = (agents, tool) => agents.filter((a) => a.live_version?.tools?.includes(tool)).map((a) => a.name);
