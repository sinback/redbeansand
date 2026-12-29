This is redbeansand, a Hyprland ricing project for personal use by sinback.

The project name is a pun on "red beans and rice." sinback is considering whether to make its proper name "Red Bean Sand" or just "`redbeansand`".

The long-term trajectory of this project is to develop a gamified productivity app that lives in sinback's desktop. Basically, a personalized cross between titles like Virtual Cottage or Rusty's Retirement, and a performant, highly personalized desktop rice. This is a project where visual style and functionality both matter.

## Where to look

- `README.md`: how the app works today: layout, data flow, settings, development. Update it when you change any of that.
- GitHub Issues: work that's ready to build.
- `TODO.md`: ideas still being designed; discuss them with sinback before building. sinback edits this file too, so keep their changes.
- `docs/`: designs, setup steps and research; `docs/handoff/` has briefs for other agents.
- `~/dotfiles` (Stow-managed, only on sinback's computer): their Hyprland, waybar, khal and vdirsyncer config. `docs/examples/` has safe versions of the last two.

## Where things stand

- **Working:** the redbeansand workspace with its waybar button, the animated bean, clock and calendar cards, one-way Google Calendar sync, desktop notifications for event alarms, selectable card styles, a timer card with sequences, and a dismissable notification list on it.
- **Calendar, still to do:** adding reminders from the app (storage and two-way sync for redbeansand's own reminders calendar already work), then creating events in Google Calendar. Every other Google calendar stays read-only for now.
- **Notifications** go through dunst. Whether to build our own is undecided.
- **Later:** stopwatches, TODOs, quests, and cooking (recipes tied into timers, pantry info). Recipes will use CookCLI; see `docs/recipes-research.md`. Pantry tools are on hold while sinback looks into them.

## In a cloud session

There's no Hyprland, Google account or `~/dotfiles` there, and you don't need them. Run `dev/cloud-setup` once, then use `dev/test` and `dev/screenshot`. `docs/cloud-agents.md` says what you can't verify there; list those things in the PR for sinback to check.

## Working on the app

- It's built with AGS **v3** (Astal, Gnim, GTK4, TypeScript). Much of the AGS code online is v1/v2 and doesn't apply.
- Run `dev/test` after changing code. Keep pure logic in its own module, apart from I/O and reactive state, so it can be tested.
- After UI changes, run `dev/screenshot OUT.png --theme classic|gothic|crt` and look at the result.
- Get the time from `app/lib/time.ts`, so screenshots can stop the clock.
- Test calendar changes against sample data (`dev/make-fixture`), not sinback's real calendars.
- New cards use `app/widget/Framed.tsx`, and need to look right in all three styles: Classic, Gothic and CRT.
- Retries in the app use exponential backoff (`app/lib/retry.ts`), never fixed delays. This doesn't apply to CI or agent setup scripts.
- Timers, pomodoros and stopwatches are local app state, never calendar events (see `docs/reminders.md`).
- Art and visual design need sinback's eye: show them a preview before calling it finished.
- The GitHub repo is public. Keep credentials, calendar contents and other personal data out of commits and issues.
- Several agents may share this checkout. Leave changes you didn't make alone, and commit only your own files.

## Git workflow guidelines:
Each git commit should encapsulate a specific, atomic change.

Apply Torvalds' "rebase in private, merge in public" guidelines. For us, that means you should rebase commits on your working branches to keep git history pure; only main needs to keep linear history.

If you're a local agent and notice diff outside of what you've written, mention it to sinback but keep working in the same repository. If you need to clarify behavior independent of changes you haven't written, you may do a private checkout of the project to investigate, but if you're a local agent doing this, use cloud-agent guidelines (the most important being: don't hijack sinback's compositor.)

## Pull Request & Commit Guidelines

Your goal is to produce **small, atomic PRs** that a human can review in under 15 minutes with low cognitive load. Every PR must represent a single, self-contained logical change. It's not required that a PR contain only one commit, but it can be a good sign.

### 1. Strict Scope Boundaries
* **One logical concern per PR:** Never mix bug fixes, new features, dependency updates, and formatting changes in the same PR. If you fix a bug while working on a new feature, simply open a PR for the bug separately from your feature work. You may stack PRs to indicate dependencies.
* **Isolate refactors:** If a feature requires refactoring existing code first, stop and submit the pure refactoring (no behavior change) as a separate prerequisite PR.
* **No drive-by cleanups:** Do not rename variables, reorder imports, or fix unrelated lint/style issues outside the exact lines required for your task.
* **Size target:** Aim for **under 400 lines of meaningful diff** (excluding lockfiles, snapshots, and generated code). If a plan exceeds ~500 lines, pause and propose how to split it into stacked or sequential PRs before writing code.
* **Red diff, best diff:** Deleting obsolte code is a core part of completing tasks, not an optional cleanup. Replace, don't accumulate.

### 2. Diff Hygiene & Structure
* **Tests accompany behavior:** Every behavior change must include unit or integration tests in the same PR—never in a follow-up PR.
* **Separate mechanical changes:** If you must move/rename files or apply a codemod across many files, put that in its own commit with zero logic edits so Git rename detection stays clean. Mass renames (such as renames for multiple files of generated code or for project directories) should get their own PR; renames of one or two files can be folded into already-planned PRs if the rename is tied in to the logic of the change.

### 3. Reviewer-First PR Descriptions
* **The "Why" & "What" (2–3 sentences max):** State the problem being solved and the core approach at a high level.
* **Intentional Omissions / Follow-ups:** Briefly note anything deliberately left out of scope (e.g., *"UI wiring will follow in the next PR"*).
* **Verification:** List the exact commands run or manual steps taken to prove the change works.
