/**
 * The "Play it" mechanic: the student builds an instrument and plays it among
 * generated players. This is a placeholder until the screens are built, in
 * the "Orchestra night" issues that follow #16.
 */
import type { JSX } from "@solidjs/web";
import type { PlayItLesson } from "../../foundation/lesson";
import type { ScreenOptions } from "../mechanic";

export function PlayIt(lesson: PlayItLesson, _options: ScreenOptions): JSX.Element {
  return (
    <main class="activity">
      <header class="activity-header">
        <h1>{lesson.title}</h1>
      </header>
      <p class="notice">This activity is not built yet.</p>
    </main>
  );
}
