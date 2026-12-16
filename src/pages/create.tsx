/** The lesson builder. A setup link in the address opens its lesson. */
import "../styles/index.css";
import { render } from "@solidjs/web";
import { readLessonParam } from "../foundation/lesson-link";
import { siteRoot } from "../foundation/site";
import { loadStored } from "../foundation/storage";
import { Builder } from "../mechanics/feel-it/builder/Builder";
import { builderStorageKey, startFrom } from "../mechanics/feel-it/builder/draft";
import { addHomeLink } from "./home-link";
import { specFromLink } from "../mechanics/feel-it/spec";

const encoded = readLessonParam(location, { plainJson: true });
// The builder also takes plain JSON in its address, for a lesson an agent wrote.
const start = startFrom(specFromLink(encoded, { plainJson: true }), encoded, {
  fresh: loadStored<unknown>(builderStorageKey(false)),
  linked: loadStored<unknown>(builderStorageKey(true)),
});
// Pasting another setup link into this tab changes only the part after the #.
window.addEventListener("hashchange", () => location.reload());
addHomeLink();

render(() => Builder(start, { siteRoot: siteRoot() }), document.getElementById("app")!);
