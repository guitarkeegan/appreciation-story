# Course map: what later weeks ask of each mechanic

Dec 9, 2026 · written from the [idea log](https://claude.ai/artifact/EXTPkPwTkhsWMmy4FvRW3F) as it stood that day. "Inside the sound" was added on Dec 11, 2026, from a design discussion, and is not in the idea log.

This page lists how weeks 2 to 8 plan to reuse the four mechanics, so that week 1 code and data formats do not rule those uses out. It is background for design. It is not a list of things to build.

## How to use this page

- **Design for it, do not build it.** Build only what `docs/week-1-brief.md` asks for. Use this page when choosing a data format, a component boundary or a name.
- **Nothing here is committed.** Every later-week use is a candidate idea. Any of them may be cut, changed or postponed.
- **The brief wins.** Where this page and the brief differ, follow the brief and tell Keegan about the difference.
- **Ask before generalising.** If supporting a later use would add real work now, say so and let Keegan decide. Do not add it quietly.

## The course in one paragraph

Music 4 is an eight-week course. Every activity is three parts: a mechanic (what the student does), content (which music, with its answer key or limits) and a story (who the student is pretending to be). The four mechanics are reused all term, so a new lesson should be new content and a new story with no new programming.

| Week | Topic |
| --- | --- |
| 1 | A London recording studio, 1967 |
| 2 | A troubadour song at a medieval court |
| 3 | Orff Schulwerk |
| 4 | Swing and social dance |
| 5 | Elements of music: rhythm and pitch |
| 6 | Elements of music: harmony |
| 7 | Musical theater |
| 8 | Opera |

## Map it

The student marks what happens on a timeline while listening. Week 1's "Label the tape box" is the first use. Later weeks need four shapes of answer, and only the first is in week 1.

| Shape of the answer | Where it comes up |
| --- | --- |
| Labelled sections, cut for the student or by the student | Song form (week 1). The sections of a 32-bar tune (4). Recitative and aria in one opera scene (8). The steps of a teacher's process in a lesson video (3) |
| Lines grouped by "same melody", where the names of the groups do not matter | The seven lines of the troubadour song (2) |
| Single moments | Where the meter changes (5). Each chord change in a 12-bar blues (6). The turn from doubt to decision in a reflection song (7). A solo or a break marked on top of the sections (4) |
| Parts that overlap | Who has the floor, and where voices overlap, in an argument song (7) |

- **Labels always come from the lesson.** The label sets above share nothing with each other. One of them is not about music at all.
- **Not only embedded video.** Week 2 maps a melody the app plays itself.
- **The student often picks the piece.** Weeks 1 and 7 offer a list of songs, and each song needs its own answer key.
- **A map can feed tapping.** Weeks 6 and 7 follow a map with taps at the moments just marked. See the last row under "Feel it".

## Feel it

The student performs time. "Find the tempo" is built. Its lesson format covers one variant, a steady tempo held alone.

| What the student does | Where it comes up |
| --- | --- |
| Holds a tempo alone, scored on the gaps between taps | Find the tempo (week 1, built) |
| Plays a built instrument among generated players, freely and then to a rule | Orchestra night (1). See "Inside the sound" below |
| Tries notes until one sounds like home | A drone under a melody (2, and again in 6) |
| Repeats or answers a pattern, on up to four keys or tap zones | Echo patterns on four body sounds (3). Answering a four-beat question (3). The basic dance step on two keys, one for each foot (4) |
| Sets the tempo, and the music follows | The bandleader wants the tune slower (5) |
| Taps some beats and not others † | Beats 2 and 4 only (4). Downbeats, to tell groups of two from groups of three (5). The meter of an aria (8) |
| Taps at events in a recording † | One instrument's rhythm (1, postponed). Chord changes (6). Handoffs between singers, and each return of a short idea (7). Each singer's entrance (8) |

- **† These need more than the gaps between taps.** The app has to know where a tap falls against the music. The brief rules out scoring taps against a recording for now, because phones, wireless headphones and embedded video add delay that cannot be measured. These uses wait on that problem.
- **Input is not always one tap.** Later uses need two keys, four keys, a held note and a dragged control.
- **A student's pattern can become the target.** In week 3 a student records an echo pattern, and classmates are scored against it from the link.

## Inside the sound

Week 1's "Orchestra night" is the first activity of a kind that may return: the student has a sound, a rule to follow, other players around them and a musical goal. The brief lists it under "Feel it" for teaching, and gives it its own mechanic folder in code.

| Part | What may change from week to week |
| --- | --- |
| The sound | The student builds an instrument in week 1. They may keep it all term, and it may gain a control when a week needs one |
| The rule | Glide from low to high at your own pace (1). Candidates: arrive last, stay below everyone else, follow the leader one beat behind, hold the home note while the others move, never match your neighbour |
| The other players | Generated from traits and odds in the lesson data. A new lesson is a new set of odds |
| The goal | Fill 24 empty bars (1). Later goals are not chosen |

- **No control is decided beyond pitch.** Other rows on this page suggest what later weeks may want: a held note (2), repeated attacks for rhythm (3), loudness and a second note (5 and 6). Store the instrument apart from the part played on it, so a control can be added.
- **Students may add to each other's work.** A part is small enough for one link to hold several, each with its instrument. A classmate opens the link, hears what is there and adds a part. The brief puts this out of scope for week 1.
- **The players could evolve.** When a student builds on a link, the new players could inherit their traits from the players before, with small changes. This is an idea, not a plan.
- **Other ways into the sound.** The student conducts by drawing one shape for all the players. The student walks among the players and the mix changes with where they stand.
- **Models in the browser stay an option.** Week 1 generates the players with rules and chance. A later activity could use a small model that generates notes. Models that generate audio are too large for a phone browser as of Dec 2026.
- **Depth works on headphones only.** The browser can place each player around a listener wearing headphones. Phone speakers cannot do this, so no activity may depend on it.

## Compare it

The student hears one thing two ways and says what changed. Most of it is scored automatically. Week 1's "Match the mix" is the first use.

| Form | Where it comes up |
| --- | --- |
| Adjusts a control until the sound matches a target | The faders of a mix (1) |
| Picks one of two | Which sound a written note shape shows (2). A melody that moves by step against one that leaps (5) |
| Sorts clips into named groups | Straight or swung (4). Smooth or tense (6). Major or minor (6). Opera characters into sides, by ear (8) |
| Matches one set of things to another | Musical styles to characters (7). Voice types to characters (8). Drawn shapes to melodies (5) |
| Moves a slider or switch and hears the music change | Even notes to swung (4). The tune in two and in three (5). The whole tune higher or lower (5). Major to minor (6). Smooth to tense (6). Layers on and off (6) |
| Names what changed | A tune that returns slower and in minor (7) |
| Answers questions about two recordings | Two modern performances of one song (2). Two bands playing the same tune (4) |

- **Some questions have no right answer.** The week 4 comparison ends with "which band would you rather dance to, and why".
- **Most comparisons alter music the app plays.** The last row uses embedded video, and the voice-type clips in week 8 may too.

## Make it

The student creates inside tight limits, then shares a link. It is mostly graded on completion. Week 1's "Cut a loop" and "Bounce down" are the first uses.

| What the student makes | Where it comes up |
| --- | --- |
| An edit to a tape | A loop that repeats smoothly (1) |
| A mix or a stack of layers | Four tracks onto one (1). A drone, a repeating pattern and a high part (3). An opera ensemble, one character at a time (8) |
| Items placed on a grid | Dance moves on a tune's phrases (4). A riff and its answer on a rhythm grid (5). One of three chords under each bar (6). Two characters' phrases in an argument (7) |
| Settings for a tune that is given | Rhythm, tempo and accompaniment for the troubadour melody (2). Meter, tempo, key, chords and riffs for a finished band chart (6) |
| A rhythm or a line of their own | The rhythm of a spoken phrase, tapped and looped (3). A melody drawn by hand, which snaps to a five-note scale (5) |
| Words | One stanza, with a syllable guide, shown while the melody plays (2) |

- **The creation lives in the link.** That is already a rule in the brief. It means creations are small: choices and grids, never recordings.
- **Some creations have a goal to check.** The loop must cycle smoothly. Dance moves must change where the sections change. An answer must end on the home note.
- **A creation can carry forward.** The tapped rhythm in week 3 becomes a part in the next activity.
- **A classmate can build on a link.** Several weeks plan a relay, where a student opens a classmate's creation, changes one thing and shares the new link. The brief puts this out of scope for week 1.

## Across the mechanics

- **Sound comes from three places.** An embedded official video, for protected recordings. Music the app plays itself, which is original or out of copyright. The student's own creation.
- **Music the app plays gets altered.** Weeks 5 and 6 work on one original tune and change its meter, tempo, register, key, chords and layers. That points to storing such a tune as notes, not as a recording.
- **Two mechanics can share one activity.** Mark the chord changes, then tap them (6). Mark who is singing, then tap the handoffs (7). Hear the difference, then label it (8).
- **Some material returns.** The five-note scale appears in weeks 3 and 5. The drone on the home note appears in weeks 2, 3 and 6.
- **Every mechanic will want an authoring screen.** The instructor writes answer keys, other teachers make lessons, and one option for the final project has each student build one activity of each kind.
- **Each week has one story.** It opens with a short story moment, shown at the start of the week's first activity. Story text is kept apart from how it is displayed.

## Not on this page

Story scripts, scene lists, song choices, weekly video prompts, the final project and parked ideas are in the idea log. None of them changes how a mechanic is built.
