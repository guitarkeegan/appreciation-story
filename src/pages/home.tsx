/** A plain list of the activities built so far. The week 1 page replaces it later. */
import "../styles/index.css";
import { For, Show } from "solid-js";
import { render } from "@solidjs/web";
import { activityUrl, allLessons } from "../foundation/lesson";
import { inDebug } from "./home-link";
import styles from "./home.module.css";
import { SavedWork } from "./SavedWork";

render(
  () => (
    <main class="activity">
      <h1>Music lessons</h1>
      <p class="notice">Work in progress. Text and artwork are drafts.</p>
      <h2>Week 1</h2>
      <ul class={styles.activityList}>
        <For each={allLessons()}>
          {(lesson) => (
            <li>
              <a href={activityUrl(lesson.id)}>{lesson.title}</a>
            </li>
          )}
        </For>
      </ul>
      <h2>For teachers</h2>
      <ul class={styles.activityList}>
        <li>
          <a href={`${import.meta.env.BASE_URL}create/`}>Make your own lesson</a>
        </li>
        <li>
          <a href={`${import.meta.env.BASE_URL}grade/`}>Grade results</a>
        </li>
      </ul>
      <Show when={inDebug()}>
        <SavedWork />
      </Show>
    </main>
  ),
  document.getElementById("app")!,
);
