/**
 * The section a menu link points to, when that section is on the page already open; else null.
 * The router scrolls only when the address changes, so clicking "/#how" while at "/#how" did
 * nothing: for these links the menu scrolls itself.
 */
export function sectionOnThisPage(to: string, pathname: string): string | null {
  const [path, frag] = to.split("#");
  if (!frag) return null;
  return !path || path === pathname ? frag : null;
}
