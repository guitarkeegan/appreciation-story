/** The pages shown when an address holds nothing this site can show, or the site could not show it. */
import type { JSX } from "@solidjs/web";

export function Problem(props: { heading: string; message: string }): JSX.Element {
  return (
    <main class="activity">
      <h1>{props.heading}</h1>
      <p class="verdict fail">
        <span aria-hidden="true">✕ </span>
        {props.message}
      </p>
    </main>
  );
}

/** Shown when part of the site did not arrive, as in a tab left open while the site was updated. */
export function LoadProblem(): JSX.Element {
  return <Problem heading="Page not loaded" message="Part of this page did not load. Reload the page to try again." />;
}
