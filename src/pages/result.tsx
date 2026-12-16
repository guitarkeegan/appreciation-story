/** The result page: shows whatever result is carried in the address. */
import "../styles/index.css";
import { render } from "@solidjs/web";
import { decodeResult, readResultParam, type DecodeFailure } from "../foundation/result-link";
import { pageOf } from "../mechanics/registry";
import { addHomeLink } from "./home-link";
import { LoadProblem, Problem } from "./Problem";

const FAILURE_WORDS: Record<DecodeFailure, string> = {
  missing: "This address does not contain a result. Open the full link the student submitted.",
  malformed: "This result link is incomplete or damaged. Ask the student to copy the link again.",
  checksum: "This result link has been changed since it was made, so it cannot be shown.",
};

const UNKNOWN_ACTIVITY = "This result is for an activity this site does not have, or its lesson cannot be read.";

const decoded = decodeResult(readResultParam(location));
// Pasting another result link into this tab changes only the part after the #.
window.addEventListener("hashchange", () => location.reload());
// Each mechanic reads its own results and gives nothing back for another's.
const page = decoded.ok ? pageOf(decoded.result) : undefined;
const root = document.getElementById("app")!;
addHomeLink();

if (!decoded.ok) {
  render(() => <Problem heading="Result not shown" message={FAILURE_WORDS[decoded.reason]} />, root);
} else if (!page) {
  render(() => <Problem heading="Result not shown" message={UNKNOWN_ACTIVITY} />, root);
} else {
  void page.then(
    (screen) => render(screen, root),
    () => render(LoadProblem, root),
  );
}
