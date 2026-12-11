# Week 1 Build Brief: Music Lessons App

Dec 6, 2026 · @Keegan

This brief tells a coding agent what to build for week 1 of a free music lessons web app, and in what order. Start with milestone 1 only: one playable activity, "Find the tempo," with a working results link. Background and the other seven weeks are in the [idea log](https://claude.ai/artifact/EXTPkPwTkhsWMmy4FvRW3F); do not build from it.

## Status

Last updated Dec 9, 2026.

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
- **Next:** the instructor sets the final section times by ear with `?debug` (issue #19), and the phone and accessibility pass for "Label the tape box" (issue #13). Then milestone 2, submitting a result link to a Canvas test assignment, when the instructor supplies that assignment.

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
| Orchestra playback | The student's line is played inside a synthesized rising cluster, with no other element of the song | The college's open-textbook librarian should review this before the site is public |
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
| 3 | Orchestra night | Feel it | Glides a note from low to high across 24 bars without rushing |
| 4 | Speed up the tape | Compare it | Changes tape speed to match a target sound |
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

The student plays one orchestra part: a single note that glides from the bottom of the instrument's range to the top across 24 bars. Rushing ruins the take. In the story, each player is told to travel at their own pace and not follow their neighbors.

**Flow**

1. **Pick an instrument:** violin, cello, trumpet or flute. Each has its own lowest and highest note in the lesson data.
2. **The take.** One bar of count-in, then 24 bars. A bar counter runs. The student raises the pitch on a tall vertical strip, and a continuous tone follows their position and grows louder as the bars pass.
3. **Playback.** A completed take is replayed with about 39 generated parts around it, each taking its own path upward.
4. **Result.** Instrument, takes attempted, and the results link. The result page replays the take.

**Controls**

- **Touch and mouse:** drag up and down on the strip.
- **Keyboard:** the up and down arrows move in small steps, with a modifier key for larger ones.
- **Display:** the strip shows the current position between the lowest and highest note. A practice setting adds a faint guide line. The real take has none.

**Rules for a ruined take**

Position is measured as the fraction of the range covered, from 0 to 1. Time is the fraction of the 24 bars elapsed.

- **Rushing:** position is more than 0.25 ahead of time for longer than two bars.
- **Arrived early:** position reaches 0.97 before bar 23.
- **Going back down:** position falls more than 0.05 below its highest point so far.
- **Did not arrive:** position is below 0.97 when bar 24 ends.
- **Falling behind** is a warning, not a failure: position more than 0.35 behind time shows "you won't make it at this pace."

**Details**

- **Tempo:** from the lesson data, 80 beats per minute until supplied.
- **Sound:** a synthesized sustained tone per instrument is enough for now. Better instrument sounds can replace it later.
- **Generated parts:** random paths that obey the same rules, spread across the four instruments.
- **Limits on the playback:** it contains the rising parts and nothing else. It must not add any other element of the song.
- **Result contents:** the student's path sampled four times per bar, which is 96 small numbers.
- **Seeing the sound:** the strip and bar counter carry everything needed to pass without hearing.

## Activities 4 to 6: Studio tricks

Three small activities teach 1960s tape techniques. Each is one screen: a simple drawing of a tape machine or mixing desk, a few working controls, and one goal. All sound is original audio made for the app, with placeholders until real recordings exist.

### Activity 4: Speed up the tape

The band wants a voice to sound younger, and the student changes the tape speed to get there.

- **Control:** one speed knob from half speed to double speed. Pitch and tempo change together, as they do on tape. Do not correct the pitch.
- **Goal:** match a target. The student switches between "what they want" and "my tape" and adjusts until the two agree.
- **Rounds:** three targets: clearly faster, clearly slower, and a subtle change of about 6%.
- **Passing a round:** the chosen speed is within 2% of the target.
- **Result:** how far off each round was, and how many tries each took.

### Activity 5: Cut a loop

The student cuts a length of tape and joins its ends so that it repeats smoothly.

- **Display:** a short rhythmic recording drawn as a strip of tape, with two cut handles.
- **Play:** the region between the handles loops continuously while the student adjusts it.
- **Goal:** the loop is a whole number of bars long, so it cycles without a lurch.
- **Passing:** the loop length is within 30 ms of one or two bars of the recording.
- **No snapping:** the handles move freely. Finding the cut by ear is the task.
- **Result:** how many milliseconds off the final loop was, and how many adjustments it took.

### Activity 6: Bounce down

The student mixes four full tracks onto one to make room for more, then finds the mix can no longer be changed.

1. **Balance.** Four tracks, such as drums, bass, guitar and voice, each with a fader. The student sets a balance.
2. **Bounce.** One button mixes all four onto track 1. Tracks 2 to 4 are now empty, and track 1 has a single fader. A little tape hiss is added.
3. **Overdub.** New parts appear on the freed tracks.
4. **The request.** The band asks for one of the original instruments to be louder. The student finds that only the combined fader exists.
5. **The choice.** Start over and lose the new parts, or live with it.
6. **Check.** Two multiple-choice questions on why the change was impossible and what a bounce gains.

- **Passing:** reaching the end and answering both questions. Wrong answers can be retried.
- **Result:** the choice made, and whether each question was right the first time.

## Milestones

Build in this order and stop after each milestone for the instructor to play it. What is learned at each stop may change the ones after it.

1. **Find the tempo is playable.** The activity, its results link and its result page work on a laptop and on a phone, at a public address. Scoring has unit tests. The embedded video is built as far as this activity needs.
2. **A result survives Canvas.** A result link is submitted to a Canvas "Website URL" assignment and checked from the grading view. If the result is not readable there, add a short text summary the student can paste as well.
3. **Label the tape box works in guided mode** with one song. The embedded video gets its timeline and controls, and is tested on iOS and Android, including what happens when a video refuses to embed. The result page and the grading page show "Map it" results, and debug mode has its time readout.
4. **Orchestra night is playable,** including the playback and the replay on the result page.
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
- **Any server feature:** accounts, a database, saved results, or Canvas gradebook sync.
- **Collaboration:** building on a classmate's link, and combining students' orchestra parts into a class orchestra. Keep creations inside the results link so this stays possible.
- **Authoring screens for mechanics other than "Feel it".** The lesson builder covers "Feel it" (changed Dec 8, 2026: no authoring screen for other teachers was planned before). Author mode for the tape box, in milestone 7, is the next one.
- **Tempo changes inside a lesson,** in the lesson builder. A lesson has one steady tempo and the student taps an even beat.
- **Scoring taps against a recording,** including following one instrument's rhythm. Tapping along with a song before the scored part, as in activity 1, is in scope because those taps are not scored.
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
| Milestone 4 | The lowest and highest note for each instrument |
| Milestone 5 | Original recordings for the studio tricks: a voice, a rhythmic loop, and four separate instrument tracks |
| Milestone 6 | Reviewed story text for the week's opening and each activity's introduction |
| Before going public | A review of the copyright rules by the college's open-textbook librarian, and the choice of code license |
