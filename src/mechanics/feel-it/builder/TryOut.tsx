/** The builder's "Try it" step: the real activity, with the lesson as it stands. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { FeelIt } from "../FeelIt";
import { minimalSpec, specFromLink, specToLesson } from "../spec";

export function TryOut(props: {
  /** The lesson as it sits in a link. Undefined when it is not ready or not being tried. */
  link: string | undefined;
  siteRoot: string;
}): JSX.Element {
  // Keyed, so a changed lesson starts the activity afresh.
  return (
    <Show when={props.link} keyed>
      {(encoded) => {
        const linked = specFromLink(encoded);
        if (!linked.ok) return undefined;
        return FeelIt(specToLesson(linked.spec), {
          mode: "tryout",
          titleLevel: 2,
          siteRoot: props.siteRoot,
          notice: "You are trying out your lesson. Results made here are marked as test results.",
          settings: minimalSpec(linked.spec),
        });
      }}
    </Show>
  );
}
