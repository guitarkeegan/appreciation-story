/** The result page: shows whatever result is carried in the address. */
import "../styles/index.css";
import { render } from "@solidjs/web";
import { decodeResult, readResultParam, type DecodeFailure, type ResultEnvelope } from "../foundation/result-link";
import { lessonOfResult } from "../mechanics/feel-it/result-lesson";
import { FeelItResult } from "../mechanics/feel-it/ResultPage";
import type { FeelItDetail } from "../mechanics/feel-it/summary";
import { readMapResult } from "../mechanics/map-it/result";
import { MapItResult } from "../mechanics/map-it/ResultPage";
import { Problem } from "./Problem";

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
const map = decoded.ok ? readMapResult(decoded.result) : undefined;
const feelIt = decoded.ok ? (decoded.result as ResultEnvelope<FeelItDetail>) : undefined;
const from = feelIt && !map ? lessonOfResult(feelIt) : undefined;

render(() => {
  if (!decoded.ok) return <Problem heading="Result not shown" message={FAILURE_WORDS[decoded.reason]} />;
  if (map) return <MapItResult result={decoded.result} read={map} />;
  if (!feelIt || !from) return <Problem heading="Result not shown" message={UNKNOWN_ACTIVITY} />;
  return <FeelItResult result={feelIt} from={from} />;
}, document.getElementById("app")!);
