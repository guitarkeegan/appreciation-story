# Week 1 Build Brief: Music Lessons App

Dec 6, 2026 · @Keegan

This brief tells a coding agent what to build for week 1 of a free music lessons web app, and in what order. Start with milestone 1 only: one playable activity, "Find the tempo," with a working results link. Background and the other seven weeks are in the [idea log](https://claude.ai/artifact/EXTPkPwTkhsWMmy4FvRW3F); do not build from it.

## Status

Last updated Dec 8, 2026.

- **Milestone 1 is built and deployed,** and waiting on the instructor's phone checks before it counts as done. Live at https://guitarkeegan.github.io/appreciation-story/week-1/find-the-tempo/. It has been played on a laptop and, for one take each, in Chrome and Safari on an iPhone. A take runs from start to result link on the iPhone.
- **Checked on the iPhone (Dec 7, 2026):** the song starts from the start button alone, the music cuts off at the stop time instead of fading, as expected, and the tap clicks sound with the ringer on silent.
- **Still to check on the iPhone:** whether the song itself plays with the ringer on silent, and locking the phone mid-take.
- **Still to check in Canvas:** that a pasted results link keeps the part after the `#`, which now holds the whole result. If Canvas drops it, the result has to move back after the `?`.
- **Android is untested.** The instructor has no Android phone, so someone else has to check that the song starts and that tap timing feels right. `/dev/video/` is a bare test page for the player.
- **Still to come from the instructor:** the intro text (marked DRAFT on screen), and whether "Find the tempo" is the final name. The name is part of the address, so settle it before students get links.
- **Open question:** whether the 5% tempo pass mark and the 8% steadiness bar suit non-musicians. Both were tuned on the instructor's takes alone.
- **Next:** milestone 2, submitting a result link to a Canvas test assignment. It needs that assignment from the instructor.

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
| Retries and feedback | Unlimited retries. The result records the first score and the best score | Practice is the point, and the instructor can still see the first attempt |
| Studio tricks | Three separate activities, each with its own link | Matches the one-link-per-activity decision and lets any subset be assigned |
| Student identity | The student types their name on the finish screen and it travels in the results link, so the result page shows whose it is. The name is not checked (changed Dec 7, 2026: results carried no name before) | An open result page did not say whose it was. The name also shows when a student hands in someone else's link |
| Copied or faked results | Each result carries a time stamp and a random attempt code, so duplicates are visible. It is not tamper-proof | Acceptable for low-stakes work without a server |
| Sound and artwork | Placeholder sounds and simple drawings first. Real recordings and illustrations replace them later | Lets the activities be played and tuned before content is finished |
| Orchestra playback | The student's line is played inside a synthesized rising cluster, with no other element of the song | The college's open-textbook librarian should review this before the site is public |
| Hosting and license | GitHub Pages, from a public repository, at `guitarkeegan.github.io/appreciation-story/`. The code gets an open-source license, not yet chosen | Fits "free for any student or teacher". Result links contain the address, so the final address must be settled before students submit any |
| Styles | Plain CSS with the project's own tokens for colour, space, text size, corner radius and duration, in `src/styles/tokens.css`. Styles used by one component sit in a CSS module beside it. No Tailwind. Screens are built from native HTML elements. Kobalte, a library of accessible unstyled widgets, is held back until a widget needs it (decided Dec 8, 2026) | The site is small enough to own its tokens. Native buttons, fields and links are already accessible, and Kobalte's Solid 2 version was days old with open bugs in its dialog and slider |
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
- **Sound and sight together.** Timing feedback is shown as well as heard, so an activity can be passed by a student who cannot hear well.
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
- **Failure:** if a video refuses to embed or fails to load, show a clear message and a link to open it on YouTube. Never leave a blank player.
- **Check the current documentation** before building. One known requirement: the player returns an error when the page sends no referrer ([YouTube player revision history](https://developers.google.com/youtube/iframe_api_revision_history)).

### Lesson data

- **Content lives in data files,** one per activity: title, story text, video ID, answer key, and every threshold.
- **Mechanics hold no content.** A new lesson on an existing mechanic is a new data file and no new code.
- **Why it matters:** the instructor, and later other teachers, will author lessons. Do not build an authoring screen yet, but do not make one harder to add.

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

## Activity 2: Label the tape box

The student picks a song from the finished album and labels each of its sections while listening. In the story, they are filling in the track sheet on the tape box.

**Flow**

1. **Pick a song** from the list in the lesson data.
2. **Listen and label.** The song plays in the embedded video. Below it is a timeline cut into numbered segments. The student chooses a label for each one.
3. **Check.** The app marks each segment right or wrong without revealing the answer. The student can change labels and check again.
4. **Result.** Score on the first check, best score, number of checks, and the results link.

**Details**

- **Timeline:** shows the playhead moving. Selecting a segment jumps the video to its start, so any section can be heard again.
- **Labels:** intro, verse, chorus, bridge, solo, interlude and outro, plus any special labels the song's data adds. Each label has a one-line definition the student can open.
- **Answer key:** a list of segments, each with a start time and one or more accepted labels. More than one label can be correct.
- **No lyrics:** segments are identified by number and time only.
- **Passing:** the activity counts as complete when every segment is right. The first-check score is still recorded.
- **Song data needed:** video ID, title, segments and accepted labels, for two or three songs to start.

**Second stage: open mode**

- **What changes:** the timeline starts uncut. The student presses a button to mark each boundary while listening, can drag boundaries to adjust them, and then labels the sections.
- **Grading:** a boundary is right when it falls within four seconds of one in the key.
- **Author mode:** the same screen, opened with a special address, lets the instructor mark boundaries and labels and export them as an answer key. This is the seed of the authoring tool and of the student final project.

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
3. **Label the tape box works in guided mode** with one song. The embedded video gets its timeline and controls, and is tested on iOS and Android, including what happens when a video refuses to embed.
4. **Orchestra night is playable,** including the playback and the replay on the result page.
5. **The three studio tricks are playable** with placeholder audio.
6. **Week 1 is complete.** The opening story moment appears at the start of the first activity. A week 1 page lists the six activities with their links. An accessibility pass is done, and fixes from play-testing are in.
7. **Tape box open mode and author mode.**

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
- **An authoring screen for other teachers.** Author mode for the tape box, in milestone 7, is the only authoring tool for now.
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
