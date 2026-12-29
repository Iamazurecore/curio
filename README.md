# Curio

An endless feed of facts, one per screen. Plain HTML, CSS and JavaScript with no build step.

## Put it online (about five minutes, on a computer)

1. In this folder, with the GitHub CLI signed in (`gh auth login`):

   ```
   git init -b main && git add . && git commit -m "Curio"
   gh repo create curio --public --source . --push
   gh api -X POST repos/{owner}/curio/pages -f build_type=workflow
   gh workflow run publish.yml
   ```

   Replace `{owner}` with your GitHub username. The first automatic run may fail because Pages was not on yet; the last command runs it again.
2. On your phone, open `https://<username>.github.io/curio/`. On iPhone: Safari, Share, Add to Home Screen. Open Curio from the new icon.
3. In Curio: Settings, switch on the notifications you want, then Copy my notification code. Copy it to GitHub again whenever you change those switches.
4. On GitHub: repository Settings, Secrets and variables, Actions, New repository secret. Name `PUSH`, paste the code.
5. Test it: `gh workflow run notify.yml`.

## Adding more facts

- Automatic: `publish.yml` adds Wikipedia's "Did you know" entries every morning.
- By hand: add an entry to `site/data/fresh.json` with `id` (any unique letters and digits), `h` (the fact), `t` (title), `x` (the longer text, a list such as `[{"t": "First paragraph"}, {"h": "Heading"}, {"t": "More"}]`) and `u` (source link), then push.
- More textbooks: add a book to `BOOKS` in `tools/extract.py`, then run extract, select_facts, enrich and pack. `SRC` at the top is where the OpenStax repositories are cloned.

Notification times are in `.github/workflows/notify.yml`, in UTC. GitHub can run them some minutes late, and pauses schedules in repositories with no activity for 60 days; the daily update normally prevents that. The publish workflow stamps `site/sw.js` by itself, so phones offer an update when the app changes.

## Games and modes

`site/app.js` holds the feed, reading sheet, lists and settings. `site/play.js` holds Today and every mode. Quiz questions, rabbit-hole links and dated events are built by `tools/games.py`; the hand-written questions are in `tools/questions.txt`, one per line: `start of the fact|question|answer|unit|low|high`, or `start of the fact|question|right*;wrong;wrong;wrong`.

## Offline

`site/offline.js` saves every story in the background, all pictures if the switch in Settings is on, and the next seven days of On this day. The publish workflow lists each file with a fingerprint in `site/data/media.json` (`scripts/media.mjs`), so phones fetch only what is new or changed. `scripts/pictures.py` copies free Wikipedia pictures into `site/pics/`, so they work offline too.

## AI topics

The 200 topics are in `tools/ai.txt`, one per line: `fact|explanation|something to try|Wikipedia page`, with an optional `|source link|source name`. A `*` marks the best ones and `# ` starts a part. After editing, run `tools/ai_build.py` and `tools/games.py`; the publish workflow then fetches the background text and picture for anything new.

## Layout

One set of screens, arranged by window size, not by device. The rules are in the "layout by window size" block at the end of the styles in `site/index.html`: phone under 600 wide (or under 480 tall), side rail from 600, story beside the list from 840, labelled sidebar from 1200. `WIDE` in `site/app.js` must match the 840 x 480 line.

## Licence of the content

Facts, passages and figures are from OpenStax textbooks (openstax.org): CC BY-NC-SA 4.0, except Physics, CC BY 4.0. Sentences were selected by script and are unedited apart from removed citations. Where a passage had no figure of its own, one was matched from the same chapter by its caption. Fresh facts, and the background sections of the AI topics, are from Wikipedia, CC BY-SA 4.0. The AI topics themselves were written by Claude in December 2026. Non-commercial use only: do not sell this or run ads on it.
