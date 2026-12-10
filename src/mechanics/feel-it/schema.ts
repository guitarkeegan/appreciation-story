/**
 * The lesson format as a JSON Schema, for agents and tools that write a
 * lesson as JSON. It is built from the same limits the checks in spec.ts
 * use, so the two cannot drift apart.
 *
 * A JSON Schema cannot say everything. The rules that span two settings are
 * written in `description` here and enforced by spec.ts alone.
 */
import format from "../../formats/feel-it-v1.json";
import { VIDEO_ID } from "./spec";

/** The site's public address. Lesson and result links contain it, so it is fixed. */
export const PUBLISHED_SITE = "https://guitarkeegan.github.io/appreciation-story/";
export const SCHEMA_PATH = "schema/feel-it-v1.json";
export const AGENT_INSTRUCTIONS_PATH = "agents/lesson-builder.md";

/** The rules that span more than one setting, in words. */
export function crossRules(): string[] {
  const { limits } = format;
  return [
    `video.stopSec must be at least ${limits.clipMinSec} seconds after video.startSec.`,
    `take.bars times take.beatsPerBar must be at most ${limits.scoredTapsMax}.`,
    "scoring.wobblyUnderPct must be more than scoring.steadyUnderPct.",
    `All the intro paragraphs together must be at most ${limits.introChars} characters.`,
    `The whole lesson must fit in ${limits.linkChars} characters once the builder packs it into its own short form. A title and intro inside their caps always fit in plain Latin letters, and may not in other scripts. The percent-encoded link you build is longer, and is not what is measured.`,
  ];
}

export function lessonJsonSchema(): object {
  const { limits, defaults } = format;
  const range = (limit: { min: number; max: number }) => ({ minimum: limit.min, maximum: limit.max });
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: PUBLISHED_SITE + SCHEMA_PATH,
    title: `Feel it lesson, format version ${format.version}`,
    description: [
      "A tap-along lesson for the lesson builder: the student taps along with a clip of a YouTube video, then keeps the tempo alone.",
      "Rules this schema cannot express:",
      ...crossRules(),
    ].join(" "),
    type: "object",
    additionalProperties: false,
    required: ["version", "mechanic", "title", "video", "take"],
    properties: {
      version: { const: format.major, description: "The major version of the lesson format." },
      mechanic: { const: format.mechanic },
      title: {
        type: "string",
        minLength: 1,
        maxLength: limits.titleChars,
        // No pattern: the rule needs Unicode classes, which not every JSON Schema tool reads.
        description:
          "Shown to students as plain text. Needs at least one letter or number, which this schema does not check.",
      },
      intro: {
        type: "array",
        maxItems: limits.introParagraphs,
        items: { type: "string" },
        default: defaults.intro,
        description:
          "Paragraphs shown to students before they start, as plain text. No lyrics from the song. Left out or empty, the default is used.",
      },
      video: {
        type: "object",
        additionalProperties: false,
        required: ["id", "stopSec"],
        properties: {
          id: {
            type: "string",
            pattern: VIDEO_ID.source,
            description:
              "The 11-character YouTube video ID: the part after v= in a watch link. Prefer an official upload.",
          },
          startSec: {
            type: "number",
            ...range(limits.videoSec),
            default: defaults.video.startSec,
            description: "Where the clip starts, in seconds from the start of the video.",
          },
          stopSec: {
            type: "number",
            ...range(limits.videoSec),
            description: "Where the music stops and the student goes on alone, in seconds from the start of the video.",
          },
        },
      },
      take: {
        type: "object",
        additionalProperties: false,
        required: ["targetBpm"],
        properties: {
          targetBpm: {
            type: "number",
            ...range(limits.targetBpm),
            description:
              "The tempo of the clip in beats per minute, for the beat the student taps. An estimate is fine: the teacher measures it in the builder by tapping along.",
          },
          beatsPerBar: { type: "integer", ...range(limits.beatsPerBar), default: defaults.take.beatsPerBar },
          bars: {
            type: "integer",
            ...range(limits.bars),
            default: defaults.take.bars,
            description: "How many bars the student taps alone.",
          },
        },
      },
      scoring: {
        type: "object",
        additionalProperties: false,
        description: "How a take is passed. Leave this out unless the teacher asks for different marks.",
        properties: {
          passWithinPct: {
            type: "number",
            ...range(limits.passWithinPct),
            default: defaults.scoring.passWithinPct,
            description: "A take passes when its tempo is within this percentage of the target and it is rated Steady.",
          },
          steadyUnderPct: {
            type: "number",
            ...range(limits.steadyUnderPct),
            default: defaults.scoring.steadyUnderPct,
            description: "Tap-to-tap variation under this percentage is rated Steady.",
          },
          wobblyUnderPct: {
            type: "number",
            ...range(limits.wobblyUnderPct),
            default: defaults.scoring.wobblyUnderPct,
            description: "Variation under this percentage is rated Wobbly. Above it is Inconsistent.",
          },
        },
      },
    },
  };
}
