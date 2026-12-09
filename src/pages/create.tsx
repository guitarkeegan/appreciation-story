/** The lesson builder. A setup link in the address opens its lesson. */
import "../styles/index.css";
import { render } from "@solidjs/web";
import { readLessonParam } from "../foundation/lesson-link";
import { siteRoot } from "../foundation/site";
import { loadStored } from "../foundation/storage";
import { Builder, builderStorageKey } from "../mechanics/feel-it/builder/Builder";
import { startFrom } from "../mechanics/feel-it/builder/draft";
import { specFromLink } from "../mechanics/feel-it/spec";

const encoded = readLessonParam(location);
const start = startFrom(specFromLink(encoded), encoded, loadStored<unknown>(builderStorageKey(encoded !== null)));
// Pasting another setup link into this tab changes only the part after the #.
window.addEventListener("hashchange", () => location.reload());

render(() => Builder(start, { siteRoot: siteRoot() }), document.getElementById("app")!);
