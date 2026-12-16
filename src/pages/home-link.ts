/**
 * The link back to the list of activities, above the page. It is plain DOM
 * placed before the page's root, so each page adds it in one call and no
 * mechanic draws it. The student page of a teacher-made lesson leaves it out:
 * the home page links to the builder.
 */

/** True when the address asks for debug mode. */
export function inDebug(): boolean {
  return new URLSearchParams(location.search).has("debug");
}

/** Debug mode is kept, so the home page still shows what it shows only then. */
export function addHomeLink(extraClass?: string): void {
  const nav = document.createElement("nav");
  nav.className = extraClass ? `site-nav ${extraClass}` : "site-nav";
  nav.setAttribute("aria-label", "Site");

  const link = document.createElement("a");
  link.href = import.meta.env.BASE_URL + (inDebug() ? "?debug" : "");
  const arrow = document.createElement("span");
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = "\u2039 ";
  link.append(arrow, "All activities");

  nav.append(link);
  document.getElementById("app")!.before(nav);
}
