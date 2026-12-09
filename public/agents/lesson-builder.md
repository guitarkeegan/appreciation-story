# Making a lesson for the lesson builder

For AI agents and anyone writing a lesson as JSON. Lesson format version 1.0.0.

This site hosts tap-along music lessons. In a lesson, a student taps along with a short clip of a YouTube video, the music stops, and the student keeps tapping at the same tempo alone. The taps made alone are scored for tempo and steadiness.

You can prepare a lesson for a teacher. You write the lesson as JSON and turn it into a link. The link opens the lesson builder with your lesson filled in. The teacher checks it, measures the tempo by tapping along, tries the lesson, and only then gets a link to give to students. Nothing is stored on a server: the lesson travels inside the link.

## What to do

1. Write the lesson as one JSON object that fits the schema at https://guitarkeegan.github.io/appreciation-story/schema/feel-it-v1.json. The settings are listed below.
2. Percent-encode the JSON, as `encodeURIComponent` does in JavaScript. Every character other than letters, digits and `- _ . ! ~ * ' ( )` is encoded, including `{`, `"`, `#`, `&`, `+` and spaces.
3. Put the result after `#l=` in the builder's address: `https://guitarkeegan.github.io/appreciation-story/create/#l=` followed by the encoded JSON.
4. Give that link to the teacher. Tell them it opens the lesson builder, that they should check the tempo on the "Tempo" step and try the lesson, and that the "Share" step gives them the link for students.

Do not give a teacher a link to the student page. Only the builder reads plain JSON, so that a teacher always checks a lesson before students see it.

If you cannot build a link, give the teacher the JSON itself. The first step of the builder has a box named "Have the lesson as JSON? Paste it here".

## Settings

| Setting | Required | What it is | Limits |
| --- | --- | --- | --- |
| `version` | Yes | The major version of the lesson format | Must be the number `1`, not `"1"` or `"1.0.0"` |
| `mechanic` | Yes | The kind of lesson | Must be `"feel-it"` |
| `title` | Yes | Shown to students | At most 80 characters, with at least one letter or number |
| `intro` | No | A list of paragraphs shown before the student starts | At most 4 paragraphs and 500 characters in all. Left out or empty, a standard intro is used |
| `video.id` | Yes | The 11-character YouTube video ID: the part after `v=` in a watch link | Letters, digits, `-` and `_` |
| `video.startSec` | No | Where the clip starts, in seconds | 0 to 43200. Left out, it is 0 |
| `video.stopSec` | Yes | Where the music stops, in seconds | At least 4 seconds after the start |
| `take.targetBpm` | Yes | The tempo of the clip, in beats per minute | 40 to 220 |
| `take.beatsPerBar` | No | Beats in a bar | A whole number, 2 to 16. Left out, it is 4 |
| `take.bars` | No | Bars the student taps alone | A whole number, 2 to 8. Left out, it is 4 |
| `scoring.passWithinPct` | No | A take passes when its tempo is within this percentage of the target | 2 to 20. Left out, it is 5 |
| `scoring.steadyUnderPct` | No | Tap-to-tap variation under this percentage is rated Steady | 1 to 30. Left out, it is 8 |
| `scoring.wobblyUnderPct` | No | Variation under this percentage is rated Wobbly | 2 to 50. Left out, it is 12 |

No other setting is accepted. A setting the format does not have is reported as a mistake, by name.

Times and percentages may have a fraction, such as `6.5`. A setting that is not required may be left out or given: both make the same lesson.

Rules that span more than one setting:

- video.stopSec must be at least 4 seconds after video.startSec.
- take.bars times take.beatsPerBar must be at most 48.
- scoring.wobblyUnderPct must be more than scoring.steadyUnderPct.
- All the intro paragraphs together must be at most 500 characters.
- The whole lesson must fit in 1150 characters once the builder packs it into its own short form. A title and intro inside their caps always fit in plain Latin letters, and may not in other scripts. The percent-encoded link you build is longer, and is not what is measured.

## Choosing good values

- **Video.** Use the label's or artist's official upload where there is one. If you cannot tell whether an upload is official, say so to the teacher and name the channel, so they can choose. An unofficial upload can disappear, and the lesson stops working when it does. The builder tells the teacher at once if a video refuses to be embedded.
- **Clip.** A few bars are enough for a student to find the tempo. Choose a stretch with a clear, steady beat, and stop it at the end of a bar.
- **Tempo.** Set `take.targetBpm` to the tempo of the clip itself, for the beat a listener would tap. Published tempos often describe another part of the song. Give your best estimate, and tell the teacher to measure it on the "Tempo" step: the builder works it out from their taps.
- **Bars and beats.** One steady tempo per lesson, tapped as an even beat. In 12/8, for example, choose 4 slow beats in a bar or 12 fast ones, and set the tempo to match.
- **Scoring.** Leave `scoring` out unless the teacher asks for different marks. The defaults were tuned by playing.
- **Words.** The title and intro are shown as plain text. Links and formatting are not kept. Do not quote the song's lyrics.

## Example

A lesson on the four-bar introduction of a song in three:

```json
{
  "version": 1,
  "mechanic": "feel-it",
  "title": "Find the tempo in three",
  "intro": [
    "Listen to the opening of the song and tap along with the beat. It has three beats in a bar.",
    "When the music stops, keep tapping at the same speed."
  ],
  "video": {
    "id": "naoknj1ebqI",
    "startSec": 0,
    "stopSec": 6
  },
  "take": {
    "targetBpm": 121,
    "beatsPerBar": 3,
    "bars": 4
  }
}
```

The link that opens the builder with this lesson:

https://guitarkeegan.github.io/appreciation-story/create/#l=%7B%22version%22%3A1%2C%22mechanic%22%3A%22feel-it%22%2C%22title%22%3A%22Find%20the%20tempo%20in%20three%22%2C%22intro%22%3A%5B%22Listen%20to%20the%20opening%20of%20the%20song%20and%20tap%20along%20with%20the%20beat.%20It%20has%20three%20beats%20in%20a%20bar.%22%2C%22When%20the%20music%20stops%2C%20keep%20tapping%20at%20the%20same%20speed.%22%5D%2C%22video%22%3A%7B%22id%22%3A%22naoknj1ebqI%22%2C%22startSec%22%3A0%2C%22stopSec%22%3A6%7D%2C%22take%22%3A%7B%22targetBpm%22%3A121%2C%22beatsPerBar%22%3A3%2C%22bars%22%3A4%7D%7D

## When something is wrong

The builder still opens. It fills in every setting it can read and, until the lesson is ready, lists each setting that failed, by the name used above, with the reason. For example: `take.targetBpm must be between 40 and 220`. Fix the JSON and build the link again, or let the teacher fix it in the builder.

If the builder says the lesson could not be read at all, the part after `#l=` was not valid percent-encoded JSON.

## What the teacher gets

The last step of the builder gives the teacher three things: a student link, a setup link that reopens the lesson in the builder, and an assignment code. Every student result shows the assignment code, which is worked out from the lesson's settings. Results can be checked many at a time at https://guitarkeegan.github.io/appreciation-story/grade/.
