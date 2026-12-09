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
import {
  FLAG_WORDS,
  findResults,
  gradeResults,
  readAssignment,
  toSpreadsheet,
  type Row,
} from "../mechanics/feel-it/grading";
import { verdictWords } from "../mechanics/feel-it/words";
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

function ResultRow(props: { row: Row }): JSX.Element {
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
            <td>{verdictWords({ p: scores().passed ? 1 : 0 })}</td>
            <td>
              {scores().bpm} against {scores().targetBpm}
            </td>
            <td>
              {scores().steadinessLabel} ({scores().steadinessPct}%)
            </td>
            <td>{scores().takes}</td>
            <td>{madeWords(scores().madeAt)}</td>
            <td class="code">{scores().assignmentCode}</td>
            <td class="code">{scores().attemptCode}</td>
          </>
        )}
      </Show>
    </tr>
  );
}

function GradePage(): JSX.Element {
  const stored = loadStored<unknown>(ASSIGNMENT_KEY);
  const [given, setGiven] = createSignal(typeof stored === "string" ? stored : "");
  const [pasted, setPasted] = createSignal("");
  const [copyState, setCopyState] = createSignal<"idle" | "copied" | "manual">("idle");
  let tableText: HTMLTextAreaElement | undefined;

  const assignment = createMemo(() => readAssignment(given()));
  const assignmentCode = () => {
    const known = assignment();
    return known.kind === "code" ? known.code : undefined;
  };
  const rows = createMemo(() => gradeResults(findResults(pasted()), assignment()));
  const flagged = () => rows().filter((row) => row.flags.length > 0).length;
  const spreadsheet = () => toSpreadsheet(rows(), resultUrlFor);

  const giveAssignment = (text: string) => {
    setGiven(text);
    const read = readAssignment(text);
    if (read.kind === "code") saveStored(ASSIGNMENT_KEY, read.code);
    else removeStored(ASSIGNMENT_KEY);
  };

  const copyTable = async () => {
    if (await copyText(spreadsheet())) {
      setCopyState("copied");
    } else {
      // Clipboard access can be refused; show the table to copy by hand.
      setCopyState("manual");
      setTimeout(() => tableText?.select(), 60);
    }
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
            onInput={(event) => {
              setPasted(event.currentTarget.value);
              setCopyState("idle");
            }}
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
        <div class={styles.scroll} role="region" aria-label="Results table" tabindex="0">
          <table class={styles.table}>
            <caption>Results, flagged ones first</caption>
            <thead>
              <tr>
                <th scope="col">Flags</th>
                <th scope="col">Name</th>
                <th scope="col">Result</th>
                <th scope="col">Tempo</th>
                <th scope="col">Steadiness</th>
                <th scope="col">Takes</th>
                <th scope="col">Made</th>
                <th scope="col">Assignment code</th>
                <th scope="col">Attempt code</th>
              </tr>
            </thead>
            <tbody>
              <For each={rows()}>{(row) => <ResultRow row={row} />}</For>
            </tbody>
          </table>
        </div>
        <div class="actions">
          <button class="button primary" type="button" onClick={copyTable}>
            Copy the table for a spreadsheet
          </button>
        </div>
        <p class="hint" role="status">
          <Show when={copyState() === "copied"}>Copied. Paste it into a spreadsheet.</Show>
          <Show when={copyState() === "manual"}>Copying was blocked. Select the text below and copy it.</Show>
        </p>
        <Show when={copyState() === "manual"}>
          <textarea
            class={["text-field", styles.paste]}
            readonly
            aria-label="The table, to copy by hand"
            value={spreadsheet()}
            ref={(element) => (tableText = element)}
          />
        </Show>
        <p class="hint">
          Each name opens that student's result page in a new tab. The tempo and steadiness are those of the best take. These
          checks catch mistakes and casual changes. They cannot catch a result made up by someone who has read how
          this site works, and the name is whatever the student typed.
        </p>
      </Show>
    </main>
  );
}

render(() => <GradePage />, document.getElementById("app")!);
