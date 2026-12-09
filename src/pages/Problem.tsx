/** The page shown when an address holds nothing this site can show. */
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
