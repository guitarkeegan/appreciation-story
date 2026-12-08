/**
 * Bare test of the embedded video on a real device: does it load from the
 * privacy-enhanced address, start from a button, report its position and stop?
 */
import "../styles/index.css";
import "./video-test.css";
import lesson from "../lessons/week-1/find-the-tempo.json";
import { createVideo, watchUrl, type Video } from "../foundation/video";

const log = document.getElementById("log")!;
const say = (line: string) => {
  log.textContent = `${new Date().toLocaleTimeString()}  ${line}\n${log.textContent}`;
};
const button = (id: string) => document.getElementById(id) as HTMLButtonElement;

let video: Video | undefined;
say(`Loading video ${lesson.video.id}…`);

createVideo(document.getElementById("frame")!, {
  videoId: lesson.video.id,
  title: lesson.video.title,
  onState: (state) => say(`state: ${state}`),
  onBlocked: () => say("BLOCKED: the browser wants a tap on the video itself"),
  onError: (code) => say(`ERROR ${code}. Fallback link: ${watchUrl(lesson.video.id)}`),
})
  .then((player) => {
    video = player;
    const frame = document.querySelector("iframe");
    say(`ready. Frame address: ${frame ? new URL(frame.src).host : "none"}`);
  })
  .catch((error: Error) => say(`FAILED TO LOAD: ${error.message}`));

button("play").onclick = () => {
  video?.setVolume(100);
  video?.playFrom(lesson.video.startSec);
  say("asked to play from the start");
};
button("stop").onclick = () => {
  video?.pause();
  say(`asked to stop at ${video?.time().toFixed(2)}s`);
};
button("quiet").onclick = () => {
  video?.setVolume(20);
  say("asked for 20% volume (ignored on iPhones)");
};
setInterval(() => {
  document.getElementById("time")!.textContent = video ? `${video.time().toFixed(2)}s (${video.state()})` : "–";
}, 100);
