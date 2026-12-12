/** The profile's password box. An account made with Google has no password yet, so none is asked for. */
export function passwordForm(me, current, next) {
  const needsCurrent = me?.has_password !== false;
  return {
    needsCurrent,
    title: needsCurrent ? "Change password" : "Set a password",
    done: needsCurrent ? "Password changed." : "Password set.",
    ready: next.length >= 8 && (!needsCurrent || current.length > 0),
    body: needsCurrent ? { current, new: next } : { new: next },
  };
}
