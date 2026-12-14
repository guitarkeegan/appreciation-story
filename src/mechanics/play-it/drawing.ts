/**
 * Draws a playback: the student's line and every player's line across the
 * bars, low notes at the bottom and high notes at the top. A rest is a gap
 * in a line. The orchestra can be seen as well as heard.
 */
import type { Line } from "./path";

export interface Drawing {
  own: Line;
  players: readonly Line[];
  /** A climb shows the straight line from the bottom to the top, as a guide for the eye. */
  climb: boolean;
}

/** Space around the lines, in CSS pixels, so a line at the very top or bottom is not cut off. */
const INSET = 4;

export function drawLines(canvas: HTMLCanvasElement, drawing: Drawing): void {
  const scale = window.devicePixelRatio || 1;
  const width = Math.round(canvas.clientWidth * scale);
  const height = Math.round(canvas.clientHeight * scale);
  if (width === 0 || height === 0) return;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return;
  // The canvas takes its colours from the page's tokens, so it follows light and dark mode.
  const style = getComputedStyle(canvas);
  const ink = style.color;
  const accent = style.getPropertyValue("--accent").trim() || ink;
  const inset = INSET * scale;
  const x = (index: number, count: number) => inset + (index / Math.max(1, count - 1)) * (width - 2 * inset);
  const y = (position: number) => height - inset - position * (height - 2 * inset);

  const stroke = (line: Line, lineWidth: number, alpha: number, colour: string) => {
    context.globalAlpha = alpha;
    context.strokeStyle = colour;
    context.lineWidth = lineWidth * scale;
    context.beginPath();
    let penDown = false;
    const count = line.position.length;
    for (let j = 0; j < count; j++) {
      if (!line.sounding[j]) {
        penDown = false;
        continue;
      }
      if (penDown) context.lineTo(x(j, count), y(line.position[j]!));
      else context.moveTo(x(j, count), y(line.position[j]!));
      penDown = true;
    }
    context.stroke();
  };

  context.clearRect(0, 0, width, height);
  context.lineJoin = "round";
  if (drawing.climb) {
    context.globalAlpha = 0.3;
    context.strokeStyle = ink;
    context.lineWidth = scale;
    context.setLineDash([6 * scale, 6 * scale]);
    context.beginPath();
    context.moveTo(x(0, 2), y(0));
    context.lineTo(x(1, 2), y(1));
    context.stroke();
    context.setLineDash([]);
  }
  for (const player of drawing.players) stroke(player, 1, 0.3, ink);
  // The student's line is told apart by its weight as well as its colour.
  stroke(drawing.own, 3, 1, accent);
  context.globalAlpha = 1;
}
