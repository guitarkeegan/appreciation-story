# Week 1 Build Brief: Music Lessons App

Dec 6, 2026 · @Keegan

This brief tells a coding agent what to build for week 1 of a free music lessons web app, and in what order. Start with milestone 1 only: one playable activity, "Find the tempo," with a working results link. Background and the other seven weeks are in the [idea log](https://claude.ai/artifact/EXTPkPwTkhsWMmy4FvRW3F); do not build from it.

## Status

Last updated Dec 25, 2026.

- **Milestone 1 is built and deployed,** and waiting on the instructor's phone checks before it counts as done. Live at https://guitarkeegan.github.io/appreciation-story/week-1/find-the-tempo/. It has been played on a laptop and, for one take each, in Chrome and Safari on an iPhone. A take runs from start to result link on the iPhone.
- **Checked on the iPhone (Dec 7, 2026):** the song starts from the start button alone, the music cuts off at the stop time instead of fading, as expected, and the tap clicks sound with the ringer on silent.
- **Still to check on the iPhone:** whether the song itself plays with the ringer on silent, and locking the phone mid-take.
- **Still to check in Canvas:** one real submission of a results link. Pasting a link into the Canvas text editor keeps the part after the `#`, because the link is plain text there. Two things are unknown: whether Canvas limits the length of a link, and whether the "Website URL" submission type, where Canvas stores the address itself, keeps the `#`. Neither blocks other work (reworded Dec 8, 2026).
- **Android is untested.** The instructor has no Android phone, so someone else has to check that the song starts and that tap timing feels right. `/dev/video/` is a bare test page for the player.
- **Still to come from the instructor:** the intro text (marked DRAFT on screen), and whether "Find the tempo" is the final name. The name is part of the address, so settle it before students get links.
- **Open question:** whether the 5% tempo pass mark and the 8% steadiness bar suit non-musicians. Both were tuned on the instructor's takes alone.
- **The lesson builder is built and deployed** (Dec 8, 2026). It adds four addresses: `/create/` for the builder, `/play/` for a teacher-made lesson, `/grade/` for checking many results at once, and the published schema and agent instructions. The instructor built a lesson, shared it, handed in a result as a student and checked it on the grading page, all on a laptop. An AI agent given only the published instructions made a lesson link that opened the builder correctly filled in. Not yet checked: any phone, and a real paste from Canvas into the grading page.
- **The lesson format is not frozen yet.** No real lesson link has been shared. Once one has, a changed default or limit in `src/formats/feel-it-v1.json` needs a new major version.
- **The builder is split into smaller files** (issue #6, Dec 9, 2026), with no change to what it does: one component per step in `src/mechanics/feel-it/builder/`, and the teacher's video player in plain TypeScript in `clip-player.ts`. `FeelIt` now takes one `mode` setting, "student", "debug" or "tryout", in place of two flags.
- **"Label the tape box" is built in guided mode and deployed** (Dec 9, 2026), issues #8 to #12. Live at https://guitarkeegan.github.io/appreciation-story/week-1/label-the-tape-box/. It has: the labelling screen, checking, the hand-in step, the result page, the grading page and debug mode. It has one song, "Lucy in the Sky with Diamonds". The instructor played it on a laptop and found the placeholder section times close, but they are still marked DRAFT. Not yet done: a check on any phone, and the accessibility pass (issue #13).
- **The hand-in step is shared** (Dec 9, 2026): the name box and "copy result link" button are one component, `src/components/HandIn.tsx`, used by "Feel it" and "Map it". Grading is split the same way: what every mechanic shares is in `src/foundation/grading.ts`, and each mechanic reads its own results.
- **Activity 3, "Orchestra night", is built and not yet deployed** (Dec 13, 2026), issues #26 to #34 and #36. Its address is `/week-1/orchestra-night/`. It has: building the instrument, the empty bars, the free take, the orchestra playback with the looseness dial, the climb with its rules, cues and practice setting, the hand-in step, the result page with both replays, the grading table and debug mode. The story text and the note ranges are marked DRAFT.
- **How Orchestra night was checked** (Dec 13, 2026): by unit tests, by a second agent reading the code for faults, and by an agent driving the built site in a desktop browser with no screen and no speakers. The sound was measured there, not heard: the tone, the clicks and a playback of 39 players all reached the output without clipping. There, both takes, both playbacks, the dial, the result link, the result page and the grading table worked, at laptop and phone width, by the `/` key with the mouse, by dragging on the strip and by keyboard alone. **Nobody has heard it yet.** Not checked: the sound itself, any phone, touch, a screen reader, and the dev build's Solid warnings, because the dev server was not running.
- **Orchestra night on the iPhone** (Dec 15, 2026): the instructor played it on an iPhone, after playing the student side on a laptop the day before. The sound was fine and the activity worked. Both checks of issue #29 passed: 39 players and the room played on headphones without crackling, and the tone sounded with the ringer on silent. One fault: while dragging on the strip, the iPhone's text loupe and copy menu sometimes came up. The strip now refuses the long press that brings them up. The instructor tried the fix on the iPhone on Dec 16, 2026: the loupe no longer comes up.
- **Still to check on real devices for Orchestra night** (issue #35): a mid-range Android phone, phone speakers, locking the phone mid-take, wireless headphones, and a screen reader.
- **Still to come from the instructor for Orchestra night** (issue #37): the story text, the note ranges, the final numbers and the choice of instrument families.
- **The prototype page is deleted** (Dec 13, 2026, issue #36). "What the prototype had that the activity does not", in Activity 3, lists what was dropped.
- **The three studio tricks are redesigned** (Dec 17 and 18, 2026), before any of milestone 5 is built. "Cut a loop" has a blank strip, marking by tap and a step for treating the loop. "Bounce down" draws the band's request from the student's own mix and lets the student choose the overdubs. "Speed up the tape" is replaced by "Match the mix": the student moves faders until their mix matches the one the producer wants. Its recordings come from a stem library on the site. See "Activity 4" and "Stem sets".
- **"Match the mix" is built and not yet deployed** (Dec 18, 2026), as a new mechanic, "Compare it", in `src/mechanics/compare-it/`. Its address is `/week-1/match-the-mix/`. It has: the stem player, the switch between the two mixes at equal loudness, the faders, checking, three rounds, the hand-in step, the result page, the grading table and debug mode. The story text, the targets and the tolerance are marked DRAFT or are starting values.
- **"Cut a loop" is built and not yet deployed** (Dec 19, 2026), as the first kind of a new mechanic, "Make it", in `src/mechanics/make-it/`. Its address is `/week-1/cut-a-loop/`. It has: the blank strip, marking by tap or key, the handles, the nudges, checking, the four treatments, the other tracks over the loop, the hand-in step, the result page that plays the loop, the grading table and debug mode. It was checked in a desktop browser by script. Nobody has heard it yet, and it has not been tried on a phone. The story text, the tolerance and the sound of the treatments are drafts.
- **"Bounce down" is built and not yet deployed** (Dec 19, 2026), as the second kind of "Make it". Its address is `/week-1/bounce-down/`. It has: the four faders, the bounce with its hiss and dulling, the free tracks and the shelf of new parts, the band's request, going back once or living with it, the two questions, the hand-in step, the result page that plays the mix, the grading table it shares with "Cut a loop", and debug mode. It was checked in a desktop browser by script, both paths' logic by unit tests. Nobody has heard it yet, and it has not been tried on a phone. All of its text is draft. With it, all three activities of milestone 5 are built.
- **How "Match the mix" was checked** (Dec 18, 2026): by unit tests, and by an agent driving the built site in a desktop browser at phone width. The sound was measured there, not heard: three very different balances all played at the same loudness, to within 0.3 dB. **Nobody has heard it yet.** Not checked: the sound itself, any phone, a screen reader, and the dev build's Solid warnings, because the dev server was not running.
- **The instructor has played "Match the mix" and "Cut a loop"** (Dec 25, 2026), on a laptop with the "Echoplex" set, so the "nobody has heard it" notes above no longer hold for those two. What came of it: locked faders are no longer drawn, the clear button of debug mode clears the ordinary page too, and the tape of "Cut a loop" is the voice with the bass. Still not checked: "Bounce down" by ear, any phone, and a screen reader.
- **Its first recording is not in the repository.** That stem set is a 29-second clip of the instructor's song "Gypsy", cut from a 2008 session. It sits in `public/stems/gypsy-held-chords/`, which git ignores. The instructor has decided not to publish it: see "Stem sets". The cuts it was made from are in `local/`, also ignored.
- **The studio tricks now use a clip of "Echoplex" by Nine Inch Nails** (Dec 25, 2026), as a demo. The set is `public/stems/echoplex-second-chorus/` and git does not ignore it. Every page that plays it shows its credit: see "Stem sets".
- **Next:** the instructor plays Orchestra night on a laptop and a phone, and supplies its text and numbers (issues #35 and #37). The instructor sets the final section times for "Label the tape box" by ear with `?debug` (issue #19), and that activity has its phone and accessibility pass (issue #13). Then milestone 2, submitting a result link to a Canvas test assignment, when the instructor supplies that assignment.

To run locally: `pnpm dev`, then open `http://localhost:5173/appreciation-story/`. Add `?debug` to an activity address for raw numbers and overrides.

## Decisions to confirm

These calls were made while writing the brief. Each stands unless the instructor changes it.

| Decision | The call made | Why |
| --- | --- | --- |
| How tapping is scored | On steadiness and tempo, not on landing exactly with a recording | Phones, wireless headphones and embedded video all add delay that cannot be measured reliably |
| Activity 1 | A short tempo check, "Find the tempo": the student taps along with the opening of a song, the music stops, and they tap 12 beats alone. It replaces the 24-bar silent count (decided Dec 6, 2026) | The aim is finding and holding a tempo. Only the taps made alone are scored, by the gaps between them, so the rule above still holds |
| "Follow one part" tapping | Postponed | It needs exact alignment with a recording, which the point above rules out for now |
| Pass and fail thresholds | The numbers in this brief are starting values, stored as settings | They can only be tuned by watching people play |
| Tape box difficulty | Guided mode first: sections are pre-cut and the student labels them. Open mode, where the student marks the boundaries, comes second | Guided mode is quicker to build and to grade, and proves the embedded video works |
| Shape of a map's answer key | A list of layers. A layer holds either sections, each with a start and an end, or single moments. Week 1 uses one layer of sections, and only that is built (decided Dec 9, 2026) | Later weeks mark single moments and overlapping parts. They add layers to the same shape, so old lesson files stay valid. See `docs/course-map.md` |
| Songs in a "Map it" lesson | One lesson holds a list of pieces, each with its own answer key. The result records which piece was mapped (decided Dec 9, 2026) | The instructor grades one Canvas assignment against one assignment code |
| Guessing on the tape box | Accepted. A check marks each section right or wrong and checks are unlimited, so a student can pass without listening in about seven checks. The result shows the first-check score beside the number of checks (decided Dec 9, 2026) | Hiding which sections are wrong would frustrate a student stuck on one. Limiting checks would go against unlimited retries. The instructor can grade the first check in Canvas |
| Retries and feedback | Unlimited retries. The result records the first score and the best score | Practice is the point, and the instructor can still see the first attempt |
| Studio tricks | Three separate activities, each with its own link | Matches the one-link-per-activity decision and lets any subset be assigned |
| Student identity | The student types their name on the finish screen and it travels in the results link, so the result page shows whose it is. The name is not checked (changed Dec 7, 2026: results carried no name before) | An open result page did not say whose it was. The name also shows when a student hands in someone else's link |
| Copied or faked results | Each result carries a time stamp and a random attempt code, so duplicates are visible. It also carries the lesson's settings, and shows an assignment code worked out from them, so a result from a changed lesson is visible (added Dec 8, 2026). It is not tamper-proof | Acceptable for low-stakes work without a server |
| Lessons made by other teachers | Anyone can build a "Feel it" lesson with the lesson builder. The lesson travels inside its link, as a result does (decided Dec 8, 2026) | Keeps the site static, and lets a teacher or an AI agent make a lesson with no account |
| Sound and artwork | Placeholder sounds and simple drawings first. Real recordings and illustrations replace them later | Lets the activities be played and tuned before content is finished |
| Activity 3 | The student builds an instrument and plays it twice across 24 empty bars: once freely, then following the orchestra's instruction to glide from low to high. It replaces picking a real instrument and playing only the glide (decided Dec 11, 2026) | The aim is to be inside the sound with one simple job. A sound, a rule, other players and a goal can be reused in later weeks. A cello part cannot |
| The players around the student | Made in the browser by rules and chance: each player has traits, the lesson data sets the odds, and a seed makes the result repeatable. No AI model (decided Dec 11, 2026) | It runs on any phone and keeps the site free. A model that generates audio is too large for a browser: Magenta RealTime 3, released Dec 8, 2026, is reported at 2.3 billion parameters and needs a recent Mac. Smaller models in the browser stay open for later activities |
| Depth of sound | On headphones, each generated player is placed around the listener with the browser's binaural placement. On phone speakers the players differ only in sound and loudness (decided Dec 11, 2026) | A phone's speakers sit too close together to place a sound. The activity cannot depend on headphones |
| Orchestra playback | The student's line is played among synthesized generated players, with no other element of the song | The college's open-textbook librarian should review this before the site is public |
| Hosting and license | GitHub Pages, from a public repository, at `guitarkeegan.github.io/appreciation-story/`. The code gets an open-source license, not yet chosen | Fits "free for any student or teacher". Result links contain the address, so the final address must be settled before students submit any |
| Styles | Plain CSS with the project's own tokens for colour, space, text size, corner radius, border width, opacity and duration, in `src/styles/tokens.css`. Styles used by one component sit in a CSS module beside it. No Tailwind. Screens are built from native HTML elements. Kobalte, a library of accessible unstyled widgets, is held back until a widget needs it (decided Dec 8, 2026) | The site is small enough to own its tokens. Native buttons, fields and links are already accessible, and Kobalte's Solid 2 version was days old with open bugs in its dialog and slider |
| Tools | TypeScript, Vite, Solid 2 for the screens, Vitest for tests, pnpm, and the browser's own audio system. Tap timing and sound stay in plain TypeScript, outside Solid | Keeps the site static and easy to host, and keeps drawing the screen from delaying a tap |

## What is being built

The product is a free website of interactive music lessons for a community college music appreciation course, in the spirit of musictheory.net. Students open a link, do one activity, and submit the link to their result in Canvas.

- **Users:** about 40 students per section, many on phones, in an eight-week online course that starts March 22, 2027.
- **Unit of work:** the activity. Each has its own address, its own result, and its own Canvas assignment.
- **Reuse:** each activity is built on a reusable mechanic. Later weeks add new content to the same mechanics, so week 1 code must not be specific to week 1 content.
- **Week 1 story:** the student is a junior tape operator at a London studio in 1967 while "the band" records an album. The band and its producer are never named or pictured.

Week 1 has one story moment and six activities:

| Order built | Activity | Mechanic | What the student does |
| --- | --- | --- | --- |
| 1 | Find the tempo | Feel it | Taps along with the opening of a song, then holds the tempo alone for 4 bars |
| 2 | Label the tape box | Map it | Labels the sections of a song while it plays in an embedded video |
| 3 | Orchestra night | Feel it | Builds an instrument, fills 24 empty bars with it, then glides from low to high without rushing |
| 4 | Match the mix | Compare it | Moves the faders of a multitrack recording until the mix matches a target |
| 5 | Cut a loop | Make it | Cuts a tape so that it repeats smoothly |
| 6 | Bounce down | Make it | Mixes four tracks onto one, then discovers the mix cannot be undone |

## Fixed constraints

These rules apply to every activity and are not open to trade-offs.

- **Static site only.** No server, no database, no accounts, no sign-in.
- **No personal information, except the student's name in their own link.** No emails, analytics, tracking or cookies. The name the student types goes into their results link and is remembered in their browser so they type it once. It is never sent to the site's server. Browser storage otherwise holds only convenience data, such as an unfinished attempt.
- **No microphone or camera.**
- **No protected recordings in the site.** Commercial music plays only through an embedded official YouTube video. Sounds the app plays or alters are original or out of copyright.
- **No lyrics from protected songs** anywhere on screen or in the data. Moments in a song are identified by time.
- **No real people.** No names, likenesses or voices of the band, its producer or other recorded figures. Scenes use generic figures.
- **Phone first.** Every activity works in portrait on a phone, in current Safari on iOS and Chrome on Android, as well as on a laptop.
- **Accessible.** The target is WCAG 2.1 AA. Every activity works by keyboard, has visible focus, does not rely on color alone, respects reduced-motion settings, and gives all spoken or sung instructions as text.
- **Sound and sight together.** Timing feedback is shown as well as heard, so an activity can be passed by a student who cannot hear well. One exception (decided Dec 9, 2026): a "Map it" lesson on a recorded song depends on hearing, because the sections can only be told apart by listening and lyrics may not be shown. The instructor arranges an alternative assignment for a student who needs one.
- **Sound starts on a tap.** Browsers block audio until the user acts, so every activity opens with a start button.

## Shared foundation

Five pieces are shared by every activity. Build each one inside milestone 1 or 2, only as far as that milestone needs.

### Getting around

Added Dec 16, 2026.

- **Home link:** the activity, result, grading and builder pages show "All activities" at the top, a link to the home page. The student page of a teacher-made lesson does not, because the home page links to the builder.
- **Saved work:** with `?debug`, the home page lists everything the site has saved in this browser. Each item has a "Clear" button, and "Clear everything" asks first. Students get no such control: clearing would let a student redo a first check or reset a take count. The home link keeps `?debug`, so the list is one step from an activity in debug mode.
- **Storage keys:** a lesson's saved work is kept under its kind, the lesson's address, then whatever tells one copy from another. `lessonKey` in `src/foundation/storage.ts` builds every such key, which is how the list finds each lesson's title. The keys are the same as before, so nothing saved is lost.

### Tap input

- **Sources:** the space bar or any letter key, a mouse click, and a large touch pad on phones. Instructions on screen name only the letter keys and the tap pad: the space bar still works, but the instructor found it less accurate (Dec 6, 2026).
- **Timing:** use the event's own time stamp, not the time the handler runs.
- **Noise:** ignore key auto-repeat and any second tap within 100 ms.
- **Feedback:** each tap gives an immediate visual pulse and a short click sound.

### Results link

- **What it is:** when an activity is finished, the app builds a web address that contains the result. Opening it shows a result page. Nothing is stored anywhere else. One shared result page at `/result/` serves every activity.
- **Contents:** activity ID, content version, scores, number of attempts, a time stamp, a random attempt code, and the name the student typed. For creative activities it also holds the creation, so the page can replay it.
- **Address:** the result sits after the `#`, the part of an address a browser does not send to the server, so the name never reaches the host. Links made before Dec 7, 2026 put it after a `?` and still open.
- **Size:** keep the encoded result under about 2,000 characters.
- **Result page:** shows the activity name, the student's name, the scores in plain words, the date and time, and a replay where there is one. It must be readable at a glance by an instructor grading 40 of them.
- **Honesty:** add a simple checksum to discourage casual editing, and do not describe results as secure. The checksum covers the name, but the name is whatever the student typed, so do not describe a result as signed or verified.
- **Submit step:** the finish screen has a name box, a "copy result link" button and one line telling the student to paste the link into Canvas. There is no link until a name is typed. The name is at most 60 characters.

### Embedded video

- **Player:** YouTube's embedded player and its scripting interface, loaded from the privacy-enhanced address.
- **Controls:** the app provides its own play, pause, back-five-seconds and timeline controls, synced by reading the player's current time. Milestone 1 builds only what activity 1 needs: load the player, play from a set time, stop, and the failure message. The timeline and other controls come with the tape box in milestone 3.
- **YouTube's rules** (read Dec 9, 2026): nothing may be drawn in front of any part of the player, and the player is at least 200 by 200 pixels ([Required Minimum Functionality](https://developers.google.com/youtube/terms/required-minimum-functionality)). Content may not play from "a player that is not displayed in the page, tab, or screen that the user is viewing" ([Developer Policies](https://developers.google.com/youtube/terms/developer-policies)). Whether that covers a player scrolled out of view is unclear, so the player stays on screen while it plays. The app's own buttons outside the player are allowed.
- **One interface for sound:** a mechanic that follows a timeline asks its sound source for five things: play, pause, jump to a time, the current time and the total length. The embedded video is the first source. Music the app plays itself, in later weeks, will be a second.
- **Failure:** if a video refuses to embed or fails to load, show a clear message and a link to open it on YouTube. Never leave a blank player.
- **Check the current documentation** before building. One known requirement: the player returns an error when the page sends no referrer ([YouTube player revision history](https://developers.google.com/youtube/iframe_api_revision_history)).

### Lesson data

- **Content lives in data files,** one per activity: title, story text, video ID, answer key, and every threshold.
- **Mechanics hold no content.** A new lesson on an existing mechanic is a new data file and no new code.
- **Why it matters:** the instructor and other teachers author lessons. The lesson builder, below, is the authoring screen for "Feel it" lessons.

### Scoring and tests

- **Scoring is pure logic,** separate from the screen, with unit tests. Every pass or fail rule in this brief gets a test.
- **Settings, not constants:** thresholds come from the lesson data.

## Activity 1: Find the tempo

The student finds the tempo of a song by tapping along with its opening, then holds that tempo alone when the music stops. Story text is a draft: the instructor still has to write how this fits the tape operator's day.

**Flow**

1. **Start.** A short introduction, a "Start take" button and a "Practice first" button.
2. **Practice, optional.** The same lead-in as the take, with nothing scored.
3. **The take.** The song plays from the start in the embedded video and the student taps along. At the stop time the music fades and stops, and the student taps 12 more beats alone, which is 4 bars of 3. A bar counter advances every three taps.
4. **Result.** A chart of the student's tempo in each bar against the target, the scores in words, passed or not, and the results link.

**Rules for a ruined take**

A ruined take stops at once, says why in a few words, and offers another take. There is no limit on takes. The rules apply only to the taps made alone.

- **Missed or doubled beat:** a gap between taps longer than 1.6 times the beat or shorter than 0.6 times the beat.
- **Left the page:** the tab or app is hidden during a take.

**Scores for a completed take**

| Score | How it is worked out | Shown to the student as |
| --- | --- | --- |
| Tempo | Average tempo of the taps made alone, compared with the target | "Right on the tempo you were given" within 2%, "A little under" or "over" within 5%, "Well under" or "over" beyond that |
| Steadiness | How much each gap differs from the one before it, as a percentage of the student's own average beat. A smooth speed-up is left to the drift score | "Steady" under 8%, "Wobbly" from 8% to 12%, "Inconsistent" above 12%. Raised from 4% and 7% on Dec 6, 2026, after the instructor's own good take measured 5.2% |
| Drift | Tempo of the last bar compared with the first | "You sped up 6% by the end", or "You held the tempo to the end" under 2% |

- **Passing:** one take that is within 5% of the target tempo and rated "Steady". The instructor confirmed 5% on Dec 6, 2026, knowing that takes 6% to 8% fast then fail. Revisit once non-musicians have played.
- **Best take:** a passing take beats a failing one, then the steadier take wins. The result records the first completed take and the best.
- **All of these numbers are starting values** in the lesson data, to be tuned by playing.

**Details**

- **Song:** "Lucy in the Sky with Diamonds", the 2009 remaster, from the label's official upload (video `naoknj1ebqI`). The opening is in 3/4 until about 0:50. The student may tap from the start, and the music stops at 0:06, the end of the four-bar introduction (changed from 0:27 on Dec 6, 2026: six seconds is enough to find the tempo). The stop time needs tuning by ear.
- **Target tempo:** 121 beats per minute, the tempo of the introduction, which is the only part the student hears. Measured on Dec 6, 2026 from the instructor tapping along with the song: nine readings between 120.4 and 122.6. Published figures of 124 to 132 describe the verse. An earlier target of 131 came from taps made after the music stopped, which ran fast.
- **Scoring basis:** only the gaps between the taps made alone are used. No tap is compared with a clock or with the recording, so device delay does not affect the score.
- **Click track:** the student can choose a click track in place of the song: 4 bars of clicks at the target tempo, each with a flash, then silence. It is the path for a student who cannot hear the song, and the fallback when the video will not play. The result records which one was used.
- **Fade:** the music fades over about a second before it stops. iPhones ignore volume changes from a page, so the music is expected to cut off there.
- **Result contents:** the student's name, target tempo, takes started, the scores of the first and best takes, what the student tapped along with, and the tempo of each bar of the best take so the result page can redraw the chart.
- **Take count:** kept in browser storage, so reloading the page does not reset it. Ruined and stopped takes count.
- **Debug mode:** adding `?debug` to the address shows the raw numbers after each take, including the tempo the player tapped while the song was playing, and accepts overrides such as `&bpm=128&stop=26.5&bars=8&steady=5`. Results made in debug mode are marked as test results.
- **Seeing the beat:** every tap pulses on screen, and the click track flashes.

## Lesson builder

Any teacher can make their own "Feel it" lesson: pick a YouTube video, set the clip and the tempo, test it, and share a link with students. An AI agent can prepare a lesson for a teacher to review. Decided Dec 8, 2026. It covers the "Feel it" mechanic only. The tape box author mode in milestone 7 becomes the second builder and reuses the same link format and student page.

**How a lesson travels**

1. **Create.** A teacher fills in the builder at `/create/`, or opens a link an agent made that fills it in.
2. **Share.** The builder's last step gives three things to keep: the student link, the setup link and the assignment code.
3. **Play.** The student link opens `/play/` with the lesson after the `#`. The student plays under those settings.
4. **Result.** The results link carries the lesson's settings beside the scores, the name and the attempt code.
5. **Grade.** The result page and the grading page each work out the assignment code again from the settings in the result.

Nothing is stored on a server at any step.

**Lesson link**

- **Contents:** the lesson's major version, its mechanic, and only the settings that differ from the defaults.
- **Two addresses, one format:** `/create/#l=…` opens the builder filled in. `/play/#l=…` is the student page.
- **Setup link:** the teacher's only saved copy of a lesson. Changing a shared lesson makes a new student link and a new assignment code, and the builder warns before it does.
- **Size:** the lesson in a link is at most 1,150 characters, measured after encoding. The longest title and intro in plain letters come to 1,114. Accented letters, other scripts and emoji take two to four times the room, so a lesson in those may have to be shorter than the text caps below. A result that carries the longest lesson, with a 60-letter name, measures about 1,860 characters, inside the 2,000 limit (measured Dec 8, 2026).

**Versions**

The lesson format has a version in the usual three parts, such as `1.2.0`.

| Part | Changes when | Effect on links already shared |
| --- | --- | --- |
| Major | A default or a scoring rule changes, so an old link would be read or scored differently | Old links keep running under their own major version, for good |
| Minor | A new optional setting is added | None |
| Patch | A fix or wording change that touches no lesson | None |

- **In the link:** the major number only. The full version is shown in the schema file, the agent instructions and the builder's footer.
- **Frozen defaults:** the defaults for a major version never change, because a link leaves out every setting that matches them.

**What a teacher can set**

| Setting | Limits |
| --- | --- |
| Video | A pasted YouTube link |
| Clip start and stop | The clip runs at least 4 seconds. If the stop time is past the end of the video, the take goes on when the video ends |
| Target tempo | 40 to 220 beats per minute. One steady tempo per lesson |
| Beats per bar | 2 to 16 |
| Bars tapped alone | 2 to 8, and bars times beats per bar is at most 48 taps |
| Title | Plain text, at most 80 characters, with at least one letter or number |
| Intro text | Plain text, at most 4 paragraphs and 500 characters in all. Left out or empty, it reads: "Listen to the opening of the song and tap along with the beat. When the music stops, keep tapping at the same speed." |
| Advanced: tempo pass mark | 2% to 20%. Defaults to 5% |
| Advanced: "Steady" under | 1% to 30%. Defaults to 8% |
| Advanced: "Wobbly" under | More than "Steady", at most 50%. Defaults to 12% |

Tap debounce, the ruined-take rules and the fade are fixed. A lesson that does not say otherwise starts the clip at 0:00 and has 4 bars of 4 beats.

- **Where the format lives:** `src/formats/feel-it-v1.json` holds the defaults, the fixed values and the limits of major version 1. It is frozen: a changed default or scoring rule goes in a new file for a new major version.
- **Click track:** the click lead-in is the fewest whole bars that give at least 8 clicks, with at least 2 bars, or 1 bar when a bar has 8 beats or more.

**Builder steps**

1. **Video.** The teacher pastes a YouTube link. The builder loads it at once and says plainly if the video refuses to embed. There is no search, which would need a private YouTube key. One line warns that an unofficial upload can disappear mid-term.
2. **Clip.** The teacher plays the video and presses "mark start" and "mark stop". Both can be adjusted by hand. Times are shown and typed as minutes and seconds, such as 1:05, never as a count of seconds: the builder does the conversion (changed Dec 8, 2026). A lesson written as JSON still gives its times in seconds.
3. **Tempo.** The teacher taps along with the clip. The builder shows the measured tempo and the spread across several readings, taken only from taps made while the song plays, because people speed up once it stops. The number can be typed over. The help text says the tempo is the beat the student taps: a teacher using 12/8 picks 4 slow beats per bar or 12 fast ones.
4. **Words.** Title and intro text. The builder shows the total: "Students tap 24 beats alone."
5. **Try it.** The teacher plays the take as a student and sees a score. The result is marked as a test result.
6. **Share.** The student link, the setup link and the assignment code.

- **The teacher's player** shows YouTube's own controls, so the teacher can move around the video to find the clip. Student pages keep them off.
- **Moving between steps** is free: any step can be opened at any time. Each step lists what is still to do on it, and "Try it" and "Share" list everything still to fix when the lesson is not ready.
- **Try-out takes** are counted apart from real ones, so a teacher's practice never adds to a take count.
- **Devices:** built for a laptop, and nothing breaks on a phone. Tapping uses the tap pad students get.
- **Unfinished work** is remembered in the browser, so a reload loses nothing. Two pieces of work are kept apart: a lesson started from nothing, and the lesson last opened from a link and changed. Opening a link never replaces a lesson started from nothing, and only looking at a lesson replaces nothing.
- **A changed lesson** shows a notice at the top of every step and on "Share", with one button to undo the changes and go back to the lesson as it was opened.

**Assignment code**

- **What it is:** a short code worked out from the lesson's settings, such as `7KQ4-M2XP`. Any changed setting gives a different code. The teacher keeps nothing secret.
- **Where it shows:** on the builder's last step, on every result page with the tempo and clip times, and on the grading page. Built-in lessons get a code the same way.
- **Limits:** it shows that a result came from a changed lesson. It does not stop someone who reads the source code from forging a whole result. Do not describe it as secure.

**Grading page**

- **In:** the teacher's lesson link or assignment code, and any pasted text. The page pulls every results link out of the text.
- **Assignment:** the teacher can also give the address of a lesson built into the site. With nothing given, results are listed without checking which assignment they came from.
- **Out:** one row per result with name, passed or not, tempo, steadiness, takes, time and flags. The tempo and steadiness are those of the best take. Flagged rows come first, the most serious first, then rows are in order of name. Each name opens that result's page. A button copies the table for a spreadsheet.
- **Flags:** a link that is incomplete, a link changed since it was made or cut short, a lesson that cannot be read, a different assignment code, the same attempt handed in more than once, and test results.
- **Finding links:** a link straight after an identical one is listed once, because pasted web-page source holds each link twice. The same link further apart is listed twice and flagged.
- **Privacy:** it runs in the teacher's browser. Names are never sent anywhere, and what the teacher pastes is not kept. Only the assignment code that was read is remembered for next time.

**Agents**

- **Input:** an agent builds a `/create/` link from JSON that fits the lesson schema. The address accepts plain JSON, percent-encoded, as well as the compact form the builder produces. The builder also has a "paste JSON" box on its first step.
- **Version:** plain JSON must say which version it is, with `"version": 1`. The compact form carries the version in front, so it leaves it out.
- **Published files:** the lesson schema at `/schema/feel-it-v1.json`, as a JSON Schema file, and instructions for agents at `/agents/lesson-builder.md`. Both sit in `public/`. The schema file is built from `src/formats/feel-it-v1.json` by `pnpm schema`, and a test fails when the two disagree. A JSON Schema cannot express the rules that span two settings, so those are written out in both files.
- **Errors:** the builder lists every setting that fails, by the name the JSON gives it, until the lesson is ready. It still opens, with every setting it could read filled in, so the teacher or the agent can fix the rest.
- **Careless links:** the builder reads plain JSON that was encoded fully, partly, twice or not at all, and ignores a full stop or bracket that a chat app put after the link.
- **Review:** an agent's link opens the builder, not the student page, so the teacher checks and tests the lesson before sharing it. The student page does not read plain JSON.

**Guardrails for a public builder**

- **Plain text only:** teacher text shows with no links or formatting.
- **A fixed line** on every custom lesson and its results: "Made by a teacher with this site's lesson builder. Not part of the course."
- **Finding it:** the home page links to "Make your own lesson" and "Grade results". The student page of a custom lesson does not link to the builder.

## Activity 2: Label the tape box

The student picks a song from the finished album and labels each of its sections while listening. In the story, they are filling in the track sheet on the tape box.

**Flow**

1. **Pick a song** from the list in the lesson data. A lesson with one piece skips this step.
2. **Listen and label.** The song plays in the embedded video. Below it is a timeline cut into numbered sections, and below that a list with one entry per section. The student chooses a label in each entry.
3. **Check.** The app marks each section right or wrong without revealing the answer. The student can change labels and check again.
4. **Result.** Score on the first check, best score, number of checks, and the results link.

The design below was decided on Dec 9, 2026 and has not been played. Expect it to change.

**Screen**

- **Pinned block:** the video, the timeline and the play, pause and back-five-seconds buttons stay at the top of the screen. The list scrolls in the space below, so nothing covers the player and it is always visible. See "YouTube's rules" under "Embedded video".
- **Timeline:** shows the playhead moving and each section's number. Labelled sections are drawn filled and unlabelled ones outlined. After a check, a section marked wrong gets a pattern as well as a colour. A gap between sections is empty space. Clicking a section plays the video from its start, as a shortcut for a mouse. The timeline cannot be dragged in guided mode.
- **List:** the control for labelling, because a short section is too narrow to tap on a phone's timeline. Each entry has the section's number and start time, a button that plays from there, and a native drop-down of labels. The entry for the section now playing is highlighted. Playing from an entry does not stop at the section's end: hearing one section give way to the next is the skill being taught.
- **Definitions:** one "What do these labels mean?" block above the list.

**Checking**

- **When:** the "Check" button is off until every section has a label, with a line saying how many are left.
- **Marks:** each entry shows an icon and a word, "Right" or "Not yet". A line beside the "Check" button, below the list, gives the count of the last check, such as "6 of 9 right". Changing a label removes that entry's mark until the next check, and leaves the count as it was. Sections marked right can still be changed.
- **Passing:** the activity is complete when every section is right. The labels for that piece then lock, and the finish screen appears below the list. A "Map another one" button returns to the pick step when the lesson has more than one piece.
- **Before it is complete:** the hand-in step appears after the first check, so the student can copy a results link then. That result says "Not complete: 6 of 9 right", with the count of the latest check, which is what the student saw when they copied the link.
- **Switching and reloading:** the browser remembers each piece's labels, first-check labels and number of checks separately. A student may switch pieces at any time. There is no "Start over" button, because it would let a student redo the first check. A private window still gives a fresh start, and that is accepted. What is remembered does not depend on the lesson's version, so a corrected key does not give a student a second first check. If a correction changes the number of sections, the piece starts over.

**Lesson data**

```json
{
  "id": "week-1/label-the-tape-box",
  "mechanic": "map-it",
  "contentVersion": 1,
  "title": "Label the tape box",
  "intro": ["DRAFT TEXT. ..."],
  "pickPrompt": "Pick a song from the album",
  "labels": [{ "id": "verse", "name": "Verse", "definition": "DRAFT. ..." }],
  "pieces": [
    {
      "id": "song-1",
      "title": "...",
      "source": { "kind": "video", "id": "naoknj1ebqI" },
      "labels": [],
      "layers": [
        {
          "kind": "sections",
          "items": [
            { "startSec": 0, "endSec": 6.5, "accept": ["intro"] },
            { "startSec": 6.5, "endSec": 32, "accept": ["verse"] }
          ]
        }
      ]
    }
  ]
}
```

- **Labels:** intro, verse, pre-chorus, chorus, bridge, solo, interlude and outro for week 1, listed in the lesson file with a one-line definition each. A label names a kind of section, never one instance: "Verse", not "Verse 1", and the student may use a label as often as it fits. A piece may add its own. The mechanic's code contains no label names, and the word "song" on screen comes from `pickPrompt`.
- **Answer key:** each section has a start, an end and one or more accepted labels. Sections in one layer are in time order and do not overlap. Gaps are allowed. A test checks every built-in key.
- **No lyrics:** sections are identified by number and time only.
- **Song data needed:** video ID, title, sections and accepted labels, for two or three songs. The first is "Lucy in the Sky with Diamonds", the video "Find the tempo" uses, in eleven sections: intro, then verse, pre-chorus and chorus twice, then verse and three choruses, the last one fading. Its section times are marked DRAFT until the instructor sets them by ear.
- **A changed key:** every change to a key raises `contentVersion`. A result carries the version its first check was marked under.

**Result and grading**

- **Result contents:** the piece, the first-check score, the latest and best scores, the number of checks, and for each section the label chosen on the first check and whether it was marked right then.
- **Result page:** shows the stored marks and never marks the labels again, so a corrected key does not change what a student was told. It never shows the accepted labels. A result with a lower `contentVersion` than the lesson file says "Made with an earlier version of this lesson".
- **Grading page:** each result is read by the mechanic that made it, and each mechanic among the pasted results gets its own table. A "Map it" row shows name, complete or not, first-check score, number of checks, piece, time and flags. Flags and link finding are shared with "Feel it". A result made with an earlier version of the lesson is flagged.
- **Video failure:** the failure message, a link to the video on YouTube, and a suggestion to pick another song. The list still works, so a student with the song open on YouTube can label by the times shown on each entry.
- **Debug mode:** `?debug` shows the current time to a tenth of a second, shows each section's accepted labels, and adds a "Clear this piece" button. The instructor writes the first keys by hand from that time readout. Results are marked as test results.

**Second stage: open mode**

- **What changes:** the timeline starts uncut. The student presses a button to mark each boundary while listening, can drag boundaries to adjust them, and then labels the sections.
- **Grading:** a boundary is right when it falls within four seconds of one in the key.
- **Author mode:** the same screen, opened with a special address, lets the instructor mark boundaries and labels and export them as an answer key. This is the seed of the authoring tool and of the student final project.
- **Teacher-made lessons:** how a "Map it" lesson is packed into a link, and its frozen format file in `src/formats/`, are decided here and not before. Plan for a link to hold one piece. Only lessons built into the site hold a list.

## Activity 3: Orchestra night

Redesigned Dec 11, 2026. Before, the student picked one of four real instruments and only played the glide.

The student builds an instrument, then plays it twice across the same 24 bars. The first time they fill the bars however they like. The second time they follow the instruction the orchestra was given: glide from the lowest note to the highest, at your own pace. Each time, about 39 generated players surround them. In the story, the band has left 24 empty bars between two sections of a song, and nobody knows what goes there.

This is the first activity of a kind the course may reuse: the student has a sound, a rule to follow, other players around them and a musical goal. See "Inside the sound" in `docs/course-map.md`.

**Flow**

1. **Build an instrument.** Three choices, each in plain words with the musical term beside it: how the sound starts (attack), bright or dark (timbre), and steady or wavering (straight tone or vibrato). The student names the instrument. Its lowest and highest note come from the lesson data.
2. **The problem.** Story text sets up the empty bars. The student hears one bar of count-in, then the 24 bars counted with nothing in them.
3. **Your answer.** One bar of count-in, then 24 bars. A bar counter runs and a soft click marks each beat. The student moves the pitch on a tall vertical strip. The tone sounds while they hold the strip, and stops when they let go, so they can play long notes, short notes and rests. Any shape is allowed: a rise, a fall, a wave or one held note. The student can redo it.
4. **The orchestra takes your idea.** The answer is replayed with the generated players following the student's shape, each in its own way. The student turns one "looseness" dial, from tight to scattered, and hears the orchestra change.
5. **The session's answer.** Story text gives the instruction the players received. The student plays it: one bar of count-in, then a glide from the bottom of the range to the top across the 24 bars. The tone grows louder as the bars pass. The rules for a ruined take apply. A completed take is replayed with the generated players around it, each rising on its own path.
6. **Result.** The instrument, the takes attempted in step 5, and the results link. The result page replays both parts.

**Controls**

- **One control:** pitch. The app sets the loudness: steady in step 3, and rising across the bars in step 5 (decided Dec 11, 2026). More controls may be added to the instrument in later weeks. None is decided.
- **Hold to sound** (decided Dec 11, 2026): the tone sounds only while the student holds the strip or the play key, in both takes. Letting go is a rest. A new hold resumes at the pitch where the last one stopped.
- **Movement is relative** (decided Dec 11, 2026): the note moves by how far the finger or pointer moves, wherever it started. If the note jumped to the finger, one stray touch could ruin a take.
- **Touch:** hold the strip and drag up and down. Tried on an iPhone on Dec 15, 2026: it works.
- **Laptop:** hold one key to sound the tone, and move the mouse or trackpad up and down while holding it. No button is pressed, and the pointer is hidden while the key is held. The key is `/`, set in the lesson data. Dragging on the strip with a trackpad was tried first and was awkward (instructor, Dec 11, 2026).
- **Keyboard alone:** the up and down arrows move in small steps, with a modifier key for larger ones, and one key starts and stops the sound.
- **A note starts at once:** the key press or touch starts the tone itself. Waiting for the next screen frame added a delay the instructor could hear.
- **Display:** the strip shows the current position between the lowest and highest note. In step 5, a practice setting adds a faint guide line. The real take has none.

**Rules for a ruined take**

The rules apply to step 5, and one of them also applies to step 3. As in activity 1, a ruined take stops at once, says why in a few words, and offers another take.

Position is measured as the fraction of the range covered, from 0 to 1, counted in pitch steps and not in hertz. Time is the fraction of the 24 bars elapsed.

- **Rushing:** position is more than 0.25 ahead of time for longer than two bars.
- **Arrived early:** position reaches 0.97 before bar 23.
- **Went back down:** position falls more than 0.25 below its highest point so far. The student may dip during the climb and only has to rise overall (changed Dec 11, 2026: the limit was 0.05).
- **Did not arrive:** position is below 0.85 when bar 24 ends. A take that ends between 0.85 and 0.97 is complete, and the student is told they ended a little short of the top (changed Dec 11, 2026: any take below 0.97 failed, which cost a full 72 seconds to find out).
- **Silent for too long:** the student has not started, or has stopped sounding, for longer than four bars. This rule also applies to step 3, where it is the only rule (changed Dec 11, 2026: the limit was two bars, and the instructor wanted room for longer rests).

Three text cues guide the student and fail nothing:

- **Falling behind:** position more than 0.35 behind time shows "You won't make it at this pace".
- **Heading down:** position more than 0.05 below its highest point shows "Heading down. Keep climbing overall".
- **Countdown:** in the last 8 bars, the bars left and the height reached, such as "5 bars left. You are 70% of the way up".

The instructor played against these numbers on a laptop only (Dec 11, 2026). They are starting values.

**The generated players**

The players are made by rules and chance. No AI model is used.

- **Traits:** each player has its own instrument, register, closeness to the shape it follows, lead or lag, amount of wobble, and rhythm habit.
- **Instruments:** the lesson has eight families: high strings, low strings, brass, flute, reed, choir, glass and plucked. Each is a list of overtone strengths, a filter, an amount of vibrato and a speed of attack. Within a family, players differ a little in tuning, vibrato speed and brightness.
- **Rhythm habits:** a player keeps the direction of the line but may play its own note lengths. It either follows the student's note lengths, holds through the student's short rests, repeats one note length, or repeats a short cell of mixed lengths. A player plays only where the student is playing, give or take a beat. Half of the players with their own note lengths hold one pitch for each note.
- **Odds:** the lesson data gives a range and a weighting for each trait, such as "most players follow closely and a few wander". A different lesson is a different set of odds, with no new code.
- **Mutations:** now and then a player leaves its path for a bar or two, then returns.
- **Step 4:** the players follow the student's shape. The looseness dial sets how far the traits spread, and how many players use their own note lengths: almost none at the tight end, all at the scattered end.
- **Step 5:** every player rises from its lowest note to its highest, and its path obeys the rules for a ruined take. A player may dip on the way, as the student may.
- **Repeatable:** the result holds one seed number, and the same seed always produces the same players. The instructor hears the orchestra the student heard.
- **Not part of the lesson:** students are not taught how the players are made. An optional "How this works" panel explains it for the curious.
- **Limits on the playback:** it contains the student's line and the generated players, and nothing else. It must not add any other element of the song.

**Depth of sound**

- **Different instruments:** the players' sounds differ from the student's and from each other.
- **Seats:** each player has a place, left or right and near or far. A far player is quieter and duller. The seats run from 1.5 to 9 metres from the listener, in an arc of 300 degrees from behind on the left, round the front, to behind on the right.
- **A room:** every sound sends a share of itself into a simulated hall. A far seat sends more than a near one, because the balance of direct sound to room sound is the ear's main cue for distance. The student's own instrument is close and mostly direct. The echo lasts 2.4 seconds.
- **Headphones:** the browser's built-in binaural placement puts each seat around the listener. It models how the head and outer ear filter a sound from each direction, which is what a dummy-head recording captures. The activity opens by recommending headphones.
- **Phone speakers:** a phone's speakers cannot place sounds, so the players differ only in sound and loudness. The activity must still be passable this way.
- **Cost:** about 40 placed sounds and the room may be too much for a mid-range phone. The 39 players share eight seats. If a phone crackles, shorten the echo first: `?debug&roomSec=1&seats=4` tries it without a rebuild.

**Details**

- **Tempo:** from the lesson data, 80 beats per minute until supplied.
- **Click:** a soft click on each beat during the count-in and both takes, with the bar number on screen (decided Dec 11, 2026). The replays with the generated players have no click. The session counted its bars aloud, so a count belongs to the take and not to the music.
- **Bar length:** from the lesson data, 4 beats per bar until supplied. A take then lasts 72 seconds after a 3-second count-in.
- **Sound:** synthesized tones are enough for now. Recorded samples were considered and set aside (Dec 11, 2026): a sample is one fixed note, so a glide distorts it, and free sample sets hold short notes that cannot be held for a whole take. A closer sound may come from measuring the overtones of real instruments and using them in the synthesizer.
- **Passing:** an answer in step 3 and a completed take in step 5. The student must play something in step 3, because the generated players follow it (decided Dec 11, 2026). The silence rule above is the test.
- **Name:** "Orchestra night" stays (decided Dec 11, 2026).
- **Code:** its own mechanic key, `play-it`, with its code in `src/mechanics/play-it/`, because it shares no code with tapping and `feel-it-v1` is a tap-only lesson format (decided Dec 11, 2026). The key is part of the lesson's data, and the assignment code is worked out from all of that data, so the key is fixed once students have result links. It is the third mechanic in code, so the registry of mechanics was built with it (issue #16). Until its screens are built, its entry shows a placeholder.
- **Result contents:** the instrument (its three choices and its name), the student's two paths, the looseness setting, the takes attempted in step 5 and the seed.
- **How a path is kept** (decided Dec 11, 2026): pitch is kept 4 times per bar, and once more at the very end, which is 97 small numbers, because pitch moves slowly. Whether the tone is sounding is kept 64 times per bar, because notes start and stop quickly. A slot counts as sounding when the tone was on for most of it. At 16 and 32 slots per bar the instructor heard short rests and sixteenth notes go missing. One path packs into 386 characters. A result is packed a second time with everything else in it, so each path takes about 512 characters of the link. The longest result, with two paths, a 60-character name and a 24-character instrument name, measures 1,444 characters (Dec 13, 2026).
- **Skipped screen frames:** the time since the last frame is shared among every slot it covered. Otherwise a skipped frame is stored as a rest the student never played.
- **A list of parts:** the result stores the paths as a list of parts, each with its instrument. Adding to a classmate's link is out of scope for week 1, and a list lets a later activity add parts without a new format.
- **Seeing the sound:** the strip and bar counter carry everything needed to pass without hearing. The playback draws each player's path, so the orchestra can be seen as well as heard.

**How it is built**

Decided while building, on Dec 13, 2026. Each stands unless the instructor changes it.

_The lesson data_

- **Everything is in the lesson file,** `src/lessons/week-1/orchestra-night.json`: the story text of each step, the take, the instrument and its choices, the controls, the rules, the cues, the loudness, the room, the seats, the families and the odds.
- **An instrument choice is data.** Each choice has a question in plain words, a musical term and its options. Each option names the parts of the voice it changes, such as the attack time. A later lesson adds a choice with no new code, as long as the voice has that part. The first option of each choice is the one an instrument starts with.
- **The instrument must have a name** before the student goes on. It is at most 24 characters, from the lesson data.
- **A family lists its own note ranges.** Each family has one or more registers, each a lowest and a highest note, and a player is given one of them. The prototype moved the student's range up or down by octaves, which made every top note the same note. With separate ranges the instructor can choose the chord the orchestra lands on. The DRAFT ranges are the prototype's octaves.
- **Every odd is a pair of numbers:** its value at the tight end of the looseness dial and at the scattered end. The dial slides each odd between the two.
- **Words about the rules are in the code,** in `src/mechanics/play-it/words.ts`: why a take is ruined, one line of advice after it, the cues and how to play. Story text is in the lesson file.

_A take_

- **A take keeps time by the page's clock,** not the audio clock, and every key press, touch and movement is timed by the event's own time stamp, as tapping is. The clicks are scheduled on the audio clock from the same start. The two clocks drift apart by a few milliseconds over a take, which no rule can notice.
- **The recorder is told of every change,** at the moment it happens, and once per screen frame. The time between two updates is credited to what was true before the later one. A note shorter than a screen frame is still kept.
- **The position at the very end of a take is kept,** as one more pitch after the last step. Without it a student who reached the top in the last quarter bar was replayed ending below it, while every player arrived.
- **A finger resting on the strip is not a long press.** On an iPhone a long press brings up the text loupe and the copy menu over the words nearby, even though the strip's own text cannot be selected. The strip refuses the touch itself (`touchstart`) and the menu, which stops both. The pointer events that play the note still arrive. Confirmed on the instructor's iPhone on Dec 16, 2026.
- **One finger plays the strip.** A second finger that touches it is ignored, so a stray thumb cannot move the pitch or end the note.
- **The play key works wherever focus is,** except in a text box, where `/` is a character to type. Letting go is noticed by the physical key, so pressing Shift while holding it does not leave the note stuck on.
- **A note starts on its own pitch.** While the tone is silent the pitch jumps to where the strip is. While it sounds, the pitch glides over about 20 ms.
- **The pitch stays where it was.** A new take starts at the pitch the student last played, except the climb, which starts at the bottom.
- **The empty bars can be skipped or stopped.** A student who comes back should not have to sit through 72 seconds again.
- **Stopping a climb counts as a take,** as it does in "Find the tempo". A practice take is never counted, is not kept and has no playback.
- **Leaving the page ruins any take,** the free take included. In the empty bars the counting just stops.
- **A ruined take shows one line of advice** under the reason, such as "A rest can last up to 4 bars". The numbers in it come from the lesson data.
- **The newest take replaces the one before.** The result carries the latest free take and the latest completed climb. A student who redoes a climb that reached the top and ends short hands in the short one.
- **The hand-in step appears only when both takes are done.** There is no half-finished result to hand in.
- **Progress is remembered in the browser:** the instrument, both takes, the looseness, the take count, the seed and the attempt code. A reload opens on a "Carry on" button, because sound needs a tap. A take the lesson can no longer read, after a change to the number of bars, is dropped, and the take count is kept.

_The players and the playback_

- **A player keeps its instrument and seat** from the free take to the climb. Each player draws its chances from its own stream of numbers, in the same order for both takes.
- **A climbing player with its own note lengths slides** and never holds one pitch per note, so its path stays inside the take rules. A test plays every climbing player of 200 seeds through the rules.
- **Climbing players may bunch at the front.** No player may be more than 0.2 ahead of time, which is 0.8 of the rushing limit. Players who would climb faster all sit on that line and move together. The prototype did the same. It shows in the drawing as a straight upper edge.
- **The dial redraws at once and is heard a moment later.** The drawing follows the dial as it moves. A playback in progress starts again from the same place, with the new players, a quarter of a second after the dial rests. Rebuilding 40 voices on every step of the dial would stutter.
- **The climb's playback uses the same looseness** as the dial was left at. It has no dial of its own.
- **Placement is always on.** The site cannot tell headphones from speakers, so the binaural placement runs on both.
- **A playback with no sound still runs.** If the sound system is missing, the marker and the bar count keep time by the page's clock.
- **The drawing shows each player's position in its own range,** not its sounding pitch. A low instrument and a high one at the same height are both halfway up their ranges.

_The result_

- **A result holds a list of instruments and a list of parts.** A part names its instrument by its place in the list, so the name is stored once. Each part says whether it is the free take or the climb, and a climb says whether it ended short.
- **A result holds the shape of its take:** the tempo, the beats per bar, the bars and how finely the path was kept. A result made in debug mode with fewer bars still opens, and so does an old result after the lesson's bar count changes.
- **The players are made again from the lesson as it is now.** If the odds or the families change, an old result's players change too. The page says so on a result made with an earlier version of the lesson. The student's own lines never change.
- **The grading table** shows the name, whether both takes are present, the takes attempted in the climb, where the climb ended, the instrument's name and the time.

_Accessibility_

- **The strip is a slider** to assistive technology, and says its position as "40% of the way up".
- **A screen reader is told each cue when it appears,** and the countdown once a bar. The height in the countdown changes many times a second, and saying each change would bury everything else.
- **Sounding is shown twice:** the strip changes colour, and the line that marks the pitch doubles in weight.
- **With reduced motion,** the playback's marker moves a bar at a time and the beat light flashes without growing. The flash stays, because it carries the beat.
- **The instructions name the controls in use.** A phone is shown the touch instructions. Anything else is shown the `/` key and the keyboard-only keys. The first touch on the strip switches to the touch instructions.

_Debug mode_

- **`?debug` shows the raw numbers beside the strip,** and under each playback the seed, the looseness and how many players have each rhythm habit.
- **The address accepts** `bpm`, `beats`, `bars`, `players`, `seats`, `roomSec`, `dragSpan`, `low`, `high`, `earlyBar`, `silent`, `rushAhead`, `rushBars`, `arriveAt`, `backDown`, `endAt`, `behind`, `headingDown`, `countdownBars`, `room`, `nearest` and `farthest`. A shorter take keeps its last two bars for arriving, so `?debug&bars=4&bpm=160` is a climb of six seconds.
- **Debug takes are kept apart** from real ones in the browser, and their results are marked as test results.

**What the prototype had that the activity does not**

The prototype page, `dev/orchestra-strip/`, settled four things: hold to sound, relative movement, how a path is kept and the looser climb. The instructor played it on a laptop on Dec 11, 2026. It was deleted on Dec 13, 2026, when the activity was built (issue #36). These parts of it were dropped:

- **The switches for what it settled:** a tone that sounds without being held, and a note that jumps to the finger.
- **"Replay alone".** Every playback has the players. The brief asks for no replay without them.
- **The settings panel.** Debug mode takes the same numbers from the address.
- **The switch that turns the click off, and the one that turns placement off.** The click is part of a take, and placement is always on.
- **The option that locks the pointer** while the key is held. It was off by default and the instructor did not ask for it.
- **The seed setting.** The seed is chosen once per attempt.
- **The readout of output delay and of the link's length.**

**Open questions**

- **The rest of the phone checks.** An iPhone take worked and sounded fine, with all 39 players on headphones and with the ringer on silent (Dec 15, 2026). Not yet tried: an Android phone, phone speakers, wireless headphones, locking the phone mid-take, and a screen reader.
- **The `/` key on other keyboards.** On some keyboard layouts `/` needs Shift. The key is one setting in the lesson data.
- **The pointer stops at the edge of the screen.** While the `/` key is held the pointer is hidden but not locked, so the pitch stops moving when the pointer reaches the top or bottom of the screen. The student lets go and presses again to carry on. Locking the pointer would fix it, and shows a browser message each time.
- **The limiter is gentle.** It is the browser's compressor, not a hard ceiling. A playback measured 0.46 of full scale at its loudest, so there is room, but it has not been heard on a phone speaker.
- **Closer instrument sounds.** The instructor liked the eight families and the generated rhythms as they are (Dec 11, 2026). Whether to measure the overtones of real instruments is undecided.
- **The numbers.** The ruin thresholds, the cue thresholds, the room and the seat distances are starting values.

## Activities 4 to 6: Studio tricks

Three small activities teach 1960s tape techniques. Each is one screen: a simple drawing of a tape machine or mixing desk, a few working controls, and one goal. The sound was to be original audio made for the app. For the demo it is a recording under a Creative Commons licence (changed Dec 25, 2026): see "Stem sets".

### Activity 4: Match the mix

The producer has a mix in mind, and the student sets the faders to match it by ear. It replaces "Speed up the tape" (decided Dec 17, 2026): making a voice sound younger was a weak premise for a band in their twenties, and matching a tape speed was not engaging. "Match the mix" is a working name.

- **Controls:** one fader for each track of a stem set.
- **Goal:** match a target. The student switches between "what the producer wants" and "my mix" and adjusts until the two agree. The target's fader positions are never shown.
- **Scoring the balance, not the loudness:** a mix with every fader a little lower than the target is still a match. What is compared is how loud each track is against the others.
- **How that is measured:** each track's distance from the target is taken in decibels, and the middle distance of all the tracks is taken away from each. The middle one, not the average, so that one track far out does not make the others look wrong.
- **Equal loudness when switching:** the two mixes play at the same overall loudness, so the student compares the balance and not the volume.
- **Rounds:** three, each harder than the last: one track to set, then two, then all four. The number of rounds is lesson data.
- **A round is a target and the tracks that are locked** (changed Dec 19, 2026). A locked track plays at its target and cannot be moved. Its row shows the track's name and the words "Already right", and no fader, which is left off the page altogether (changed Dec 25, 2026: the fader was drawn greyed at its target, which showed the student a level that a later round asks them to find by ear). Every other fader starts at the very bottom, where its track is silent, and the student brings it up. The first version started each round from a mix that was wrong on purpose, and the instructor found the faders looked placed at random.
- **The round's text says which tracks to set,** so the student's job is to hear how loud, not to find which. In week 1 round 1 leaves one fader open, round 2 two and round 3 all four, so the last mix is built from nothing. A lesson that locks nothing starts every round silent.
- **Locked tracks are the measure.** Where a round has locked faders, the other tracks are measured against those alone, not against the middle of all the tracks. Otherwise two open faders pushed the same way would mark a locked fader "Not yet". The count after a check is of the open faders only, on the screen, the result page and the grading table.
- **The faders show only with the student's own mix** (decided Dec 19, 2026). While "what the producer wants" is heard they are hidden and cannot be moved, and a line says where they went. Shown beside the producer's mix, they looked like the producer's levels. A check switches to the student's mix, where its marks are.
- **Passing a round:** each track is within 3 dB of the target, measured against the other tracks. This is a starting value, to tune once the instructor and a non-musician have played it.
- **The bottom of a fader is off** (changed Dec 19, 2026: a fader could not silence a track before). The lowest step lets nothing through, and the fader's left end is labelled "Off". With no locked track, nothing is marked right until more than half the tracks sound: one fader raised alone would be its own measure and right at any level. No target sits there, and a silent track is never marked right, whatever the arithmetic says: four silent faders are all the same distance below a target and would otherwise count as a match. A silent track is also left out of the middle distance.
- **One key flips the mix** (decided Dec 19, 2026): F switches between the two mixes, so a keyboard user keeps the right hand on the arrow keys of a fader. The fader that had the keyboard gets it back when the student's mix returns. The key does nothing while a name is being typed. The line that names the key shows only on a device with a mouse.
- **Check:** a "Check" button marks each track "Right" or "Not yet", as the tape box marks sections. A mark does not say which way to move. Checks are unlimited.
- **Guessing is accepted,** as it is on the tape box. A student can sweep a fader and check until it passes, and the first check shows whether they listened.
- **Result:** for each round, how far off each track was on the first check, and the number of checks.
- **Effects are optional controls.** A lesson can switch on a further control, such as reverb on one track, and it becomes one more value in the target. Week 1 uses faders only. Try an effect once "Cut a loop" has built them.
- **No "what changed?" round in week 1.** Picking one of two is another form of "Compare it" that week 2 needs, and it is built there.
- **Made to be teacher-writable.** A lesson is the name of a stem set, the target, the tolerance and the controls that are on. A builder for it is not part of milestone 5, but the lesson data must not stand in its way.
- **Headphones advised.** Bass level and reverb are hard to judge on a phone's speakers.
- **The faders run sideways for now,** as native sliders, one row for each track. Upright faders, as on a mixing desk, wait for the drawing of the desk.
- **The student's own levels are not shown as numbers.** Debug mode shows each fader's level, its target and how far off it is, and has a button that sets the faders to the target and one that clears the lesson. "Clear this lesson" removes the saved work of the ordinary page as well as debug mode's own copy (changed Dec 25, 2026: it removed only debug mode's, so the ordinary page kept its progress).

The rounds, the tolerance, the check and the "what changed?" round were settled on Dec 18, 2026.

### Stem sets

A stem set is a multitrack recording the app plays itself: a folder of audio files, one per track, and a description file (decided Dec 17, 2026).

- **The description holds** the title, the credit and the licence, the length that loops, each track's ID, name and file, whether a track is one of the main tracks or an extra part for overdubbing, and the time each bar starts. Bar times, not one tempo, so a recording made without a click still works (changed Dec 18, 2026).
- **The library lives on the site,** in `public/stems/`, one folder per set. Only the instructor adds a set.
- **One set can serve many lessons.** "Cut a loop" and "Bounce down" may use the same recording as activity 4.
- **A lesson names a set and adds its own numbers.** A lesson link holds the set's name and a few numbers, never audio.
- **A set's address can point anywhere.** A track is a name and an audio address, so a set hosted elsewhere needs no new format. Only library sets are built now.
- **A published set is frozen,** as a lesson format is. A changed file would change what old links sound like, so a new version is a new folder.
- **Clips are short:** 30 to 60 seconds, about 0.5 to 1 MB per track.
- **A lesson picks tracks by ID** and gives each fader its own name, so the result page can name the tracks without loading the set.
- **The files are compressed (AAC),** and stay so (settled Dec 19, 2026). A compressed file can gain a few milliseconds of silence at its start, which differs between browsers. Every track gains the same, so the tracks stay in step. "Cut a loop" scores only the length of a loop, and a shift of the whole tape changes no length, so the bar times do not need a lossless format.
- **The first set is not published** (decided Dec 19, 2026). The instructor does not want that recording on GitHub, so its folder is git-ignored and exists only on the instructor's computer. On the live site the three studio tricks say that the recording, or the tape, could not be loaded and may not be on the site yet, and their Play buttons stay off. A guitar quartet the instructor owns all rights to may become a published set.
- **The demo set is a clip of "Echoplex" by Nine Inch Nails** (decided Dec 25, 2026), from the album "The Slip" (2008). It is in `public/stems/echoplex-second-chorus/` and all three studio tricks use it.
  - **The clip** is the second chorus: 16 bars, 31 seconds, at a steady 124 beats a minute. Its bar times are the song's own grid, so every bar is the same length. The drum hit lands 7 ms after each one, which changes no loop's length. The voice rests in the last bar, so the join is clean when it goes round.
  - **Four main tracks:** drums, bass, riff and voice. **Four new parts:** backing voices, chorus guitar, claps and percussion. "Riff" is the name of the band's file and has not been checked by ear.
  - **The levels are the album's.** No track was made louder or quieter, so every fader at 0 is the balance of the record.
  - **One channel.** The band's files are stereo and the clip is mixed to one channel, because "Cut a loop" reads only the first channel of a track.
  - **The drums are a drum machine,** which the instructor would not choose for a course on 1960s recording. Close enough for a demo.
  - **The licence** is Creative Commons Attribution-Noncommercial-Share Alike 3.0 United States. The band stated it for the album. For the multitrack files it is stated by the copy on archive.org, which someone other than the band uploaded in 2010. The band's own page for the files closed in 2016 and could not be read.
  - **What the licence asks:** a credit naming the band and the song with a link to the licence, no commercial use, and the same licence on the clip. The set's description file holds the credit and the licence.
  - **Every page that plays a set shows its credit** (built Dec 25, 2026), at the foot of the page: the three activities, and the result pages of "Cut a loop" and "Bounce down". A result page loads the recording only when Play is pressed, so its credit appears then. The result page of "Match the mix" plays nothing and shows none. The words come from the set's description file: `credit`, `licence` and `licenceUrl`, the address the licence's name links to. A set with an empty credit shows nothing. The line is one component, `src/components/RecordingCredit.tsx`.
- **The player is `src/foundation/stems.ts`,** in plain TypeScript. It plays every track from one start time, round and round, with a level for each track in each mix.

Not built, and noted so the design leaves room:

- **A teacher's own stems by link.** The host must let other sites read the files, which GitHub Pages does and Google Drive does not. The builder would test each link.
- **A paid service that separates a song into stems and hosts them,** used through an AI agent. Deferred until teachers have used a builder and asked for their own music. Hosting the audio would put the copyright question on the service and not on the teacher.
- **Separating stems in the student's browser.** Ruled out: the model is a large download and too slow for a phone.
- **Mixing notes in place of recordings.** Ruled out: it loses the voice and the feel of a real recording.

### Activity 5: Cut a loop

The student cuts a length of tape and joins its ends so that it repeats smoothly.

- **Display:** a short rhythmic recording drawn as a strip of tape, with two cut handles.
- **The strip is blank:** it shows no waveform, as real tape shows nothing (decided Dec 17, 2026). A drawn waveform would let the student cut on the drum hits by eye.
- **Play:** the region between the handles loops continuously while the student adjusts it.
- **Goal:** the loop is a whole number of bars long, so it cycles without a lurch.
- **Passing:** the loop length is within 30 ms of one or two bars of the recording, measured from the bar times in the stem set.
- **The bars are counted from where the loop starts** (decided Dec 19, 2026). The bars of a recording made without a click differ in length, by about 60 ms in the "Gypsy" set. So the loop's end is compared with the time one or two bars after its own start, and a start part-way through a bar counts the same part of the bar at the end.
- **A check says pass or "Not yet",** and never whether the loop is too long or too short. The first check's error is kept, as the one score more tries cannot improve.
- **Only the length is scored,** not where the loop starts. A loop one bar long that starts mid-bar still cycles in time.
- **No snapping:** the handles move freely. Finding the cut by ear is the task.
- **Marking by tap:** the tape plays with a moving playhead, and the student taps "mark start" and "mark end" on the beat, as an engineer marked tape with a pencil. The handles can also be dragged for rough moves (decided Dec 18, 2026). A mark is made when the finger goes down. The S and E keys mark too, and F flips between the whole tape and the loop.
- **Nudging:** each end moves a few milliseconds at a time by button or key while the loop plays. A tap lands close to the beat and the nudges remove the lurch. A small step is 10 ms and a large one 50 ms, as lesson data. The arrow keys on a handle nudge it, with Shift for the large step.
- **"Clear marks" takes both marks off the tape** (added Dec 19, 2026, after the instructor marked by mistake and saw no way back). It keeps the adjustments and checks counted so far, so it gives no second first check.
- **After an end moves, the loop plays from one second before the join,** so the student hears the change at once and not a bar later.
- **The handles are native sliders,** each sitting wholly outside the loop it cuts, so the two never cover each other however short the loop is.
- **A press on the tape moves the whole tape there,** while the whole tape is what is heard. It does nothing while the loop plays.
- **A drag of a handle counts as one adjustment,** as a mark and a nudge do. A nudge that moves nothing, at the end of the tape, does not.
- **The loop that is handed in is the one last checked.** The ends can move after a check, and the link must not pair a new loop with an old error.
- **Debug mode** shows the loop's start, end, length and error, and has buttons that put the end one bar after the start and clear the lesson. The clear button removes the ordinary page's saved work too, as in activity 4.
- **The tape is a mix:** the lesson lists the tracks on it and their levels. In week 1 it is the voice and the bass (changed Dec 25, 2026: it was the drums, bass and riff, which the instructor found sounded like a loop before it was cut). The voice is the one track of the set that does not repeat, and the bass keeps a pulse to cut against. The voice alone is untried: with no pulse there is nothing for a bad join to lurch against. A drum part alone can repeat every half bar, so a half-bar loop of it would sound right and fail.
- **No numbers on screen:** the loop's length is not shown, because it could be matched by arithmetic.
- **The join is crossfaded** over a few milliseconds, so a cut in the middle of a note does not click.
- **The student chooses which bars to loop,** and the result page replays the loop. The link holds its start and end.
- **The other tracks over the loop:** once the loop passes, one switch brings the set's other tracks in over it, cut at the same place. It was cheap, so it is built. In week 1 they are the drums, the riff and the backing voices. They miss the treatments and keep normal speed, so at half speed they go round twice for the loop's once.
- **Result:** how many milliseconds off the final loop was, and how many adjustments it took. A mark and a nudge each count as an adjustment.

**Treating the loop** (decided Dec 18, 2026). Once the loop passes, a second step lets the student treat it, as tape loops were treated in 1967. This step is graded on completion. The cut is still scored on the plain loop.

- **Four treatments to start:**
  - **Backwards:** a switch.
  - **Speed:** a switch with half, normal and double speed. Pitch and tempo change together, as they do on tape. A switch and not a knob, because these three speeds stay in time with the other tracks and match the fixed speeds of a tape machine.
  - **Tape echo:** repeats that fade.
  - **Rotating speaker:** the sound sent through a spinning speaker, which makes it wobble and swirl.
- **A treatment is data,** as an instrument choice is in activity 3. A lesson lists the treatments the student gets. Reverb, tone, tape saturation and flanging can follow with no change to the screen.
- **No pitch change that keeps the tempo.** It is hard to do well in a browser and tape could not do it.
- **The treatments travel in the link,** so the result page replays the loop as the student made it.
- **Shared with activity 4:** its optional effects come from the same set.
- **Result:** which treatments were used, beside the score for the cut.
- **As built:** every treatment is a set of options, the first being the plain loop, and each option names the parts of the sound chain it changes. The rotating speaker has "Slow" and "Fast". The echo's time, level and feedback and the speaker's speed and depth are lesson data. What full depth means, in pitch, loudness and place between the ears, is fixed in `src/foundation/tape-loop.ts`.
- **The tape deck is `src/foundation/tape-loop.ts`,** in plain TypeScript. It cuts the loop into its own samples with the crossfade in them, so the result page plays the same loop from two numbers.
- **"Make it" lessons have a kind.** This one is `loop`. "Bounce down" will be a second kind of the same mechanic.

### Activity 6: Bounce down

The student mixes four full tracks onto one to make room for more, then finds the mix can no longer be changed. Reworked Dec 18, 2026: the request now comes from the student's own mix, the student chooses the overdubs, starting over has an end, and one question is written.

1. **Balance.** The four-track tape is full: four tracks, such as drums, bass, guitar and voice, each with a fader. The student sets a balance to taste. There is no target. The band wants to add more and there is no room.
2. **Bounce.** One button mixes all four onto track 1. Tracks 2 to 4 are now empty, and track 1 has a single fader.
3. **Overdub.** A shelf shows the set's extra parts, such as tambourine, piano, backing vocals and strings. The student hears each over the mix, puts one on each free track and sets its level.
4. **The request.** The band asks for one of the original instruments to be louder. The student pushes the track 1 fader, and everything on it rises together. The band says that is not what they asked for.
5. **The choice.** Go back to the original tape, or live with it.
6. **Questions.** One multiple-choice question on why the change was impossible, then one written answer.

- **An overdub is a new part,** recorded later onto a track the bounce has freed. It is not a copy of an existing track. The student records nothing: the extra parts are recordings in the stem set.
- **The request comes from the student's mix:** the band names the instrument the student set quietest. The rule is in the lesson data.
- **The student tries the fader before being told.** The band's second line comes only after the track 1 fader has been moved.
- **Going back happens once.** The overdubs are wiped. The student sets the balance again, bounces again and adds overdubs again, and the band then accepts the mix. Living with it ends the activity at once. Both paths finish.
- **The bounce can be heard:** it adds a little tape hiss and dulls the top of the sound slightly, as a copy of a tape did.
- **The written question:** "If you could add one more track, what would it be and why?" It has no wrong answer and a limit of about 200 characters, so it fits in the link. The wording and the limit are lesson data.
- **Passing:** reaching the end and answering both questions. A wrong multiple-choice answer can be retried.
- **Result:** the path taken, whether the multiple-choice question was right the first time, the written answer, and the final mix. The link holds the fader positions at the bounce, the overdubs chosen and their levels, so the result page replays the mix.
- **Stages are data.** The mixer is the one activity 4 uses. Its tracks arrive in stages that the lesson lists, because weeks 3 and 8 build a stack of layers one stage at a time. The bounce itself is particular to week 1.
- **As built, the stages are not data yet** (Dec 19, 2026). The order of the six steps is fixed in `src/mechanics/make-it/bouncing.ts`, and the lesson holds the words for each step, the tracks, the shelf, the bounce's sound and the questions. The tape machine is its own small player, `src/foundation/four-track.ts`, because a bounce puts a filter, a hiss and one fader between the tracks and the output, which activity 4's mixer has no place for. Making the stages a list waits for week 3, which is the first lesson to need a second order.
- **The shelf is a menu on each free track,** not a separate shelf with its own play buttons. A part is heard once it is on a track, and can be taken off again. Debug mode shows the step and what the band will ask for, and its clear button removes the ordinary page's saved work too, as in activity 4.
- **The demo set has four new parts:** backing voices, chorus guitar, claps and percussion (changed Dec 25, 2026: the "Gypsy" set had two, a second and a third voice). There are three free tracks, and the student must fill at least one before the band will listen. That number is lesson data.
- **What the band asks for is settled at the first bounce** and stays the same after going back, even if that instrument is no longer the quietest. In a tie the band asks for the first track.
- **Only a move of the track 1 fader after the request counts.** The fader can be moved while overdubbing, and that does not bring the band's second line.
- **After going back, the four faders stand where they were bounced,** so the student raises the instrument the band wanted.
- **The bounce's sound:** hiss at 46 dB below full scale and a filter above 7,000 Hz, as lesson data. The hiss is on track 1, so its fader moves the hiss too, and it is heard only while the tape runs.
- **Handing in comes only at the end,** once both questions are answered (changed Dec 19, 2026). The first version offered it from the first bounce, as the other activities offer it early. The instructor took it for the end of the activity and handed in before the band's request. The written answer is kept with runs of white space made one space.
- **One grading table serves both kinds of "Make it".** Its four headings fit a loop and a bounce. In the spreadsheet a result fills the columns of its own kind and leaves the others empty.

Not built, to decide after the instructor has played the activity: a free mode that opens at the end, with the same tape and no script. The student could bounce as often as they like, with hiss building each time, and share the result. It would give a reason to come back, since the surprise works only once.

## Milestones

Build in this order and stop after each milestone for the instructor to play it. What is learned at each stop may change the ones after it.

1. **Find the tempo is playable.** The activity, its results link and its result page work on a laptop and on a phone, at a public address. Scoring has unit tests. The embedded video is built as far as this activity needs.
2. **A result survives Canvas.** A result link is submitted to a Canvas "Website URL" assignment and checked from the grading view. If the result is not readable there, add a short text summary the student can paste as well.
3. **Label the tape box works in guided mode** with one song. The embedded video gets its timeline and controls, and is tested on iOS and Android, including what happens when a video refuses to embed. The result page and the grading page show "Map it" results, and debug mode has its time readout.
4. **Orchestra night is playable:** building the instrument, both takes, the generated players with depth on headphones, and the replay on the result page. The open questions in its section are settled by playing the activity on a phone (changed Dec 13, 2026: the prototype was to be played first, and the activity was built before that happened).
5. **The three studio tricks are playable** with placeholder audio.
6. **Week 1 is complete.** The opening story moment appears at the start of the first activity. A week 1 page lists the six activities with their links. An accessibility pass is done, and fixes from play-testing are in.
7. **Tape box open mode and author mode.**

**The lesson builder is built next,** between milestones 1 and 2 (decided Dec 8, 2026). It has no number, so the milestone numbers used elsewhere in this brief still hold. Its slices, in build order:

1. The lesson link format, its frozen defaults and the `/play/` student page.
2. Results that carry the lesson's settings, and the assignment code on the result page.
3. The builder at `/create/`.
4. The grading page.
5. The published schema, the agent instructions and the "paste JSON" box.

For each milestone, "done" also means: it works by keyboard, it works in portrait on a phone, and every threshold it uses is read from the lesson data.

Things to test on real devices, not only in a desktop browser:

- Sound on an iPhone with the ringer switch set to silent.
- Tap timing on a mid-range Android phone.
- What happens when the phone locks or the student switches apps during a take.

## Play-test notes

Observations from playing, recorded so they can be checked later. None has changed the build yet.

- **Dec 6, 2026, instructor, laptop keyboard:** tapping felt more accurate with the letter keys than with the space bar. Not measured. The instructions now tell students to use a letter key.
- **Dec 6, 2026, instructor:** every take tapped alone came out faster than the 121 heard, by 1% to 8%. People may tend to speed up once the music stops.
- **Dec 7, 2026, instructor, iPhone, Chrome:** one take passed at 125.9 against the target of 121, which is 4.0% over, with steadiness at 2.2%. All four bars were above 121, so the speeding-up shows on a phone too, and this take was one point inside the 5% pass mark.
- **Dec 7, 2026, instructor, iPhone, Safari:** one take worked. Copying the result link worked, but moving the link from the phone to a laptop was awkward. Students paste into Canvas on the same device, so this may only affect testing. A share button that opens the phone's share sheet would fix it. Not built.

## Out of scope

None of the following is built in week 1. Where noted, the design should avoid making it harder later.

- **Weeks 2 to 8.** Their activities reuse these mechanics, so keep content out of the code.
- **Any server feature:** accounts, a database, saved results, or Canvas gradebook sync. A paid stem service is an idea for later, see "Stem sets".
- **Collaboration:** building on a classmate's link, and combining students' orchestra parts into a class orchestra. Keep creations inside the results link so this stays possible.
- **Authoring screens for mechanics other than "Feel it".** The lesson builder covers "Feel it" (changed Dec 8, 2026: no authoring screen for other teachers was planned before). Author mode for the tape box, in milestone 7, is the next one.
- **Tempo changes inside a lesson,** in the lesson builder. A lesson has one steady tempo and the student taps an even beat.
- **Scoring taps against a recording,** including following one instrument's rhythm. Tapping along with a song before the scored part, as in activity 1, is in scope because those taps are not scored.
- **AI models that run in the browser.** Week 1 uses none. The generated players in activity 3 come from rules and chance. A small model that generates notes stays an option for later activities.
- **Microphone features,** such as singing with pitch correction.
- **Recorded or generated voices.** Story text is shown as text. Leave room for an audio clip beside each passage.
- **3D scenes.** Stories use still images and light animation.
- **Final story text and artwork.** Use clearly marked draft text and simple drawings.

## What the instructor supplies

The agent should ask for these when a milestone needs them, and use marked placeholders until then.

| Needed for | Item |
| --- | --- |
| Milestone 1 | The target tempo for activity 1. Answered: 121, measured from the introduction |
| Milestone 1 | A hosting account, and whether the code lives in a public repository. Answered: GitHub Pages, public repository |
| Milestone 2 | A Canvas test assignment to submit a result link to |
| Milestone 3 | The video for each song, confirmed as allowing embedding |
| Milestone 3 | Section start times and labels for two or three songs |
| Milestone 3 | One-line definitions of the section labels, in the textbook's wording |
| Milestone 4 | The lowest and highest note of the student's instrument and of each generated player's instrument. The top notes decide the chord the orchestra lands on |
| Milestone 5 | Original recordings for the studio tricks, as stem sets. One multitrack recording may serve all three activities: four main tracks, one of them a voice, and three or four extra parts for the overdubs in "Bounce down" (changed Dec 18, 2026: a voice, a loop and four tracks were listed separately) |
| Milestone 6 | Reviewed story text for the week's opening and each activity's introduction |
| Before going public | A review of the copyright rules by the college's open-textbook librarian, and the choice of code license |
