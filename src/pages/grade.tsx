/**
 * The grading page: a teacher pastes their students' submissions and sees
 * every result in one table, checked against their assignment.
 *
 * Everything is worked out in this browser. Nothing pasted here is stored or
 * sent anywhere, because it holds students' names.
 */
import "../styles/index.css";
import { createMemo, createSignal, For, Match, Show, Switch } from "solid-js";
import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { copyText } from "../foundation/copy";
import { resultUrlOf } from "../foundation/result-link";
import { siteRoot } from "../foundation/site";
import { loadStored, removeStored, saveStored } from "../foundation/storage";
import { FLAG_WORDS, findResults, type RowBase } from "../foundation/grading";
import { toSpreadsheet, type RowScores } from "../mechanics/feel-it/grading";
import { verdictWords } from "../mechanics/feel-it/words";
import { gradeResults, readAssignment, type GradedRow } from "../mechanics/grading";
import { mapSpreadsheet, type MapRowScores } from "../mechanics/map-it/grading";
import { verdictWords as mapVerdictWords } from "../mechanics/map-it/result";
import styles from "./grade.module.css";

/**
 * The assignment code is kept for next time. Only a code that was read is
 * kept, never the text typed, which could be a student's result pasted by mistake.
 */
const ASSIGNMENT_KEY = "grade:assignment";

const root = siteRoot();
const resultUrlFor = (encoded: string) => resultUrlOf(encoded, root);

function madeWords(seconds: number): string {
  return new Date(seconds * 1000).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

type Mechanic = RowBase["mechanic"];

/** What differs between one mechanic's table and another's. */
const TABLES: Record<
  Mechanic,
  {
    caption: string;
    /** The headings between "Name" and "Made". */
    headings: string[];
    toText: (rows: readonly GradedRow[], resultUrlFor: (encoded: string) => string) => string;
    note: string;
  }
> = {
  "feel-it": {
    caption: "Tapping results, flagged ones first",
    headings: ["Result", "Tempo", "Steadiness", "Takes"],
    toText: toSpreadsheet,
    note: "The tempo and steadiness are those of the best take.",
  },
  "map-it": {
    caption: "Mapping results, flagged ones first",
    headings: ["Result", "First check", "Checks", "Piece"],
    toText: mapSpreadsheet,
    note: "The first check is the labels a student chose before seeing any marks. A student can check as often as they like, so a low first check with many checks may mean guessing.",
  },
};

function FeelItCells(props: { scores: RowScores }): JSX.Element {
  return (
    <>
      <td>{verdictWords({ p: props.scores.passed ? 1 : 0 })}</td>
      <td>
        {props.scores.bpm} against {props.scores.targetBpm}
      </td>
      <td>
        {props.scores.steadinessLabel} ({props.scores.steadinessPct}%)
      </td>
      <td>{props.scores.takes}</td>
    </>
  );
}

function MapItCells(props: { scores: MapRowScores }): JSX.Element {
  return (
    <>
      <td>{mapVerdictWords(props.scores)}</td>
      <td>
        {props.scores.firstRight} of {props.scores.total}
      </td>
      <td>{props.scores.checks}</td>
      <td>{props.scores.piece}</td>
    </>
  );
}

function ResultRow(props: { row: GradedRow }): JSX.Element {
  const flags = () => props.row.flags.map((flag) => FLAG_WORDS[flag]).join(". ");
  return (
    <tr class={props.row.flags.length > 0 ? styles.flagged : undefined}>
      <td class={styles.flags}>{flags()}</td>
      <Show
        when={props.row.scores}
        fallback={
          <td colspan="8">
            <a href={resultUrlFor(props.row.encoded)} target="_blank" rel="noopener">
              Open this link
            </a>
          </td>
        }
      >
        {(scores) => (
          <>
            <th scope="row">
              <a href={resultUrlFor(props.row.encoded)} target="_blank" rel="noopener">
                {scores().name || "No name"}
              </a>
            </th>
            <Switch>
              <Match when={scores().mechanic === "feel-it" && (scores() as RowScores)}>
                {(feelIt) => <FeelItCells scores={feelIt()} />}
              </Match>
              <Match when={scores().mechanic === "map-it" && (scores() as MapRowScores)}>
                {(mapIt) => <MapItCells scores={mapIt()} />}
              </Match>
            </Switch>
            <td>{madeWords(scores().madeAt)}</td>
            <td class="code">{scores().assignmentCode}</td>
            <td class="code">{scores().attemptCode}</td>
          </>
        )}
      </Show>
    </tr>
  );
}

/** One mechanic's results, with the button that copies them for a spreadsheet. */
function ResultsTable(props: { mechanic: Mechanic; rows: GradedRow[] }): JSX.Element {
  // The text that was copied, or shown to copy by hand. Once the rows change, it is no longer the table.
  const [copied, setCopied] = createSignal("");
  const [manual, setManual] = createSignal("");
  let tableText: HTMLTextAreaElement | undefined;
  const table = () => TABLES[props.mechanic];
  const spreadsheet = createMemo(() => table().toText(props.rows, resultUrlFor));

  const copyTable = async () => {
    const text = spreadsheet();
    if (await copyText(text)) {
      setCopied(text);
    } else {
      // Clipboard access can be refused; show the table to copy by hand.
      setManual(text);
      setTimeout(() => tableText?.select(), 60);
    }
  };

  return (
    <>
      <div class={styles.scroll} role="region" aria-label={table().caption} tabindex="0">
        <table class={styles.table}>
          <caption>{table().caption}</caption>
          <thead>
            <tr>
              <th scope="col">Flags</th>
              <th scope="col">Name</th>
              <For each={table().headings}>{(heading) => <th scope="col">{heading}</th>}</For>
              <th scope="col">Made</th>
              <th scope="col">Assignment code</th>
              <th scope="col">Attempt code</th>
            </tr>
          </thead>
          <tbody>
            <For each={props.rows}>{(row) => <ResultRow row={row} />}</For>
          </tbody>
        </table>
      </div>
      <div class="actions">
        <button class="button primary" type="button" onClick={copyTable}>
          Copy the table for a spreadsheet
        </button>
      </div>
      <p class="hint" role="status">
        <Show when={copied() === spreadsheet()}>Copied. Paste it into a spreadsheet.</Show>
        <Show when={manual() === spreadsheet()}>Copying was blocked. Select the text below and copy it.</Show>
      </p>
      <Show when={manual() === spreadsheet()}>
        <textarea
          class={["text-field", styles.paste]}
          readonly
          aria-label="The table, to copy by hand"
          value={spreadsheet()}
          ref={(element) => (tableText = element)}
        />
      </Show>
      <p class="hint">{table().note}</p>
    </>
  );
}

function GradePage(): JSX.Element {
  const stored = loadStored<unknown>(ASSIGNMENT_KEY);
  const [given, setGiven] = createSignal(typeof stored === "string" ? stored : "");
  const [pasted, setPasted] = createSignal("");

  const assignment = createMemo(() => readAssignment(given()));
  const assignmentCode = () => {
    const known = assignment();
    return known.kind === "code" ? known.code : undefined;
  };
  const rows = createMemo(() => gradeResults(findResults(pasted()), assignment()));
  const flagged = () => rows().filter((row) => row.flags.length > 0).length;
  /**
   * One table for each mechanic among the results. A link that cannot be
   * read belongs to no mechanic, so it is listed in the first table.
   */
  const tables = createMemo(() => {
    const present = (["feel-it", "map-it"] as const).filter((mechanic) =>
      rows().some((row) => row.scores?.mechanic === mechanic),
    );
    const shown: readonly Mechanic[] = present.length > 0 ? present : ["feel-it"];
    return shown.map((mechanic, index) => ({
      mechanic,
      rows: rows().filter((row) => (row.scores ? row.scores.mechanic === mechanic : index === 0)),
    }));
  });

  const giveAssignment = (text: string) => {
    setGiven(text);
    const read = readAssignment(text);
    if (read.kind === "code") saveStored(ASSIGNMENT_KEY, read.code);
    else removeStored(ASSIGNMENT_KEY);
  };

  return (
    <main class={["activity", styles.wide]}>
      <header class="activity-header">
        <p class="eyebrow">For teachers</p>
        <h1>Grade results</h1>
      </header>
      <p>
        Paste your students' submissions below to see every result in one table. Everything is checked in this
        browser: nothing you paste is stored or sent anywhere.
      </p>

      <section class="panel">
        <h2>Your assignment</h2>
        <label class="field">
          <span>Your assignment code, student link or setup link</span>
          <input
            class="text-field"
            type="text"
            autocomplete="off"
            spellcheck="false"
            value={given()}
            onInput={(event) => giveAssignment(event.currentTarget.value)}
          />
        </label>
        <p class="hint" role="status">
          <Switch>
            <Match when={assignment().kind === "none"}>
              Leave this empty to list results without checking which assignment they came from.
            </Match>
            <Match when={assignment().kind === "result"}>
              This is a student's result link. Give your own assignment code or lesson link here, and paste results
              below. Until then, results are listed without checking their assignment.
            </Match>
            <Match when={assignment().kind === "unreadable"}>
              This is not an assignment code or a lesson link, so results are listed without checking their
              assignment.
            </Match>
            <Match when={assignmentCode()}>Checking against assignment code {assignmentCode()}.</Match>
          </Switch>
        </p>
      </section>

      <section class="panel">
        <h2>The submissions</h2>
        <label class="field">
          <span>Paste the submissions, with anything around them</span>
          <textarea
            class={["text-field", styles.paste]}
            spellcheck="false"
            autocomplete="off"
            value={pasted()}
            onInput={(event) => setPasted(event.currentTarget.value)}
          />
        </label>
        <p class="hint">
          The page finds every result link in what you paste, so a rough copy from Canvas is fine: names, dates and
          other text are ignored.
        </p>
        <p role="status">
          <Show when={pasted().trim() !== ""}>
            <Show when={rows().length > 0} fallback="No result links found in what you pasted.">
              {rows().length} {rows().length === 1 ? "result" : "results"} found.{" "}
              {flagged() === 0 ? "None flagged." : `${flagged()} flagged, listed first.`}
            </Show>
          </Show>
        </p>
      </section>

      <Show when={rows().length > 0}>
        <For each={tables()}>{(table) => <ResultsTable mechanic={table.mechanic} rows={table.rows} />}</For>
        <p class="hint">
          Each name opens that student's result page in a new tab. These
          checks catch mistakes and casual changes. They cannot catch a result made up by someone who has read how
          this site works, and the name is whatever the student typed.
        </p>
      </Show>
    </main>
  );
}

render(() => <GradePage />, document.getElementById("app")!);
