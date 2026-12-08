/** Pieces shared by the activity's finish screen and the result page. */
import { For } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { FeelItLesson } from "../../foundation/lesson";
import type { TakeSummary } from "./summary";
import { driftWords, steadinessWords, tempoWords } from "./words";
import styles from "./ResultParts.module.css";

export function ScoreLines(props: {
  take: TakeSummary;
  targetBpm: number;
  rules: FeelItLesson["scores"];
}): JSX.Element {
  return (
    <dl class="facts">
      <div>
        <dt>Tempo</dt>
        <dd>{tempoWords(props.take, props.targetBpm)}</dd>
      </div>
      <div>
        <dt>Steadiness</dt>
        <dd>{steadinessWords(props.take, props.rules.steadiness)}</dd>
      </div>
      <div>
        <dt>Drift</dt>
        <dd>{driftWords(props.take, props.rules.drift)}</dd>
      </div>
    </dl>
  );
}

const WIDTH = 320;
const HEIGHT = 170;
const TOP = 26;
const BOTTOM = 136;

interface Column {
  x: number;
  y: number;
  width: number;
  height: number;
  bpm: number;
  label: string;
  valueY: number;
}

function chartModel(bars: readonly number[], target: number) {
  // The scale always shows at least 10% either side of the target, so a good
  // take reads as a flat row of columns touching the target line.
  const spread = Math.max(target * 0.1, ...bars.map((bpm) => Math.abs(bpm - target))) * 1.25;
  const low = target - spread;
  const high = target + spread;
  const yFor = (bpm: number) => BOTTOM - ((bpm - low) / (high - low)) * (BOTTOM - TOP);
  const slot = WIDTH / Math.max(bars.length, 1);
  const width = Math.min(slot * 0.6, 44);
  const columns: Column[] = bars.map((bpm, i) => ({
    x: slot * i + (slot - width) / 2,
    y: yFor(bpm),
    width,
    height: BOTTOM - yFor(bpm),
    bpm,
    label: `Bar ${i + 1}`,
    // Numbers sit above both the column and the target line, clear of each.
    valueY: Math.min(yFor(bpm), yFor(target)) - 7,
  }));
  return { columns, targetY: yFor(target), slot };
}

function describeChart(bars: readonly number[], target: number): string {
  const list = bars.map((bpm, i) => `bar ${i + 1}: ${Math.round(bpm)}`).join(", ");
  return `Tempo in each bar, in beats per minute, against a target of ${target}. ${list}.`;
}

/** Tempo of each bar against the target. Every value is also printed as a number. */
export function TempoChart(props: { bars: readonly number[]; targetBpm: number }): JSX.Element {
  return (
    <figure class={styles.chart}>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={describeChart(props.bars, props.targetBpm)}
      >
        <For each={chartModel(props.bars, props.targetBpm).columns}>
          {(column) => (
            <g>
              <rect
                class={styles.column}
                x={column.x}
                y={column.y}
                width={column.width}
                height={column.height}
                rx="3"
              />
              <text class={styles.value} x={column.x + column.width / 2} y={column.valueY} text-anchor="middle">
                {Math.round(column.bpm)}
              </text>
              <text class={styles.label} x={column.x + column.width / 2} y={BOTTOM + 18} text-anchor="middle">
                {column.label}
              </text>
            </g>
          )}
        </For>
        <line
          class={styles.target}
          x1="0"
          x2={WIDTH}
          y1={chartModel(props.bars, props.targetBpm).targetY}
          y2={chartModel(props.bars, props.targetBpm).targetY}
        />
      </svg>
      <figcaption>
        Tempo in each bar. The dashed line is the target, {props.targetBpm} beats per minute.
      </figcaption>
    </figure>
  );
}
