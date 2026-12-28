---
name: kkr-ebook-auto-scheduler
description: Creates and manages 1-hour spaced automatic batch schedules (or sequential multi-agent batch runs) to execute an existing e-book builder skill (such as kkr-exam-ebook-builder) across a university course and semester across Gemini, Antigravity, Claude Code, Codex, Cursor, Gemini CLI, and GitHub Actions. Includes Google Drive / local output sync, duplicate prevention, pre-flight tool/source readiness checks, strict skill-compliance checks, and automatic termination once all e-books in the batch are uploaded. Use ONLY when the user wants to schedule or automate batch e-book production, start a new scheduled batch, or check/update an active e-book schedule. Do NOT use for creating, editing, or auditing a single e-book directly.
---

# kkr-ebook-auto-scheduler (Universal Multi-AI Batch Orchestrator)

A lightweight, cross-platform scheduling and batch orchestrator that runs an existing e-book builder skill (`kkr-exam-ebook-builder` at `.agents/skills/kkr-exam-ebook-builder/SKILL.md`) across a university, course, and semester — **1 paper per run**, spaced at 1-hour intervals (or sequential checkpointed runs where hourly timers are unavailable) — and automatically terminates once all e-books in the batch are built and uploaded, without overriding any of the builder skill's rules.

Works across:
- **Google Gemini (Web / App Scheduled Actions)**
- **Antigravity (IDE / App `schedule` & `automation`)**
- **CLI & IDE Coding Agents (Gemini CLI, Claude Code, OpenAI Codex, Cursor)**
- **Cloud / Local Automation (GitHub Actions `workflow_dispatch` / `schedule`, Windows Task Scheduler, Linux `cron`)**

## When to Use

- The user wants to start automatic 1-hour (or sequential) batch e-book generation for a university course or semester.
- The user wants to run an existing e-book builder skill sequentially across all remaining papers and stop automatically after completion.
- The user wants to check progress, update, cancel, or start the next batch of an existing e-book schedule.

Do **NOT** trigger this skill when the user asks to create, revise, or audit a single e-book directly (use `kkr-exam-ebook-builder` directly for single-paper tasks).

---

## Steps

### Step 1: Collect Only the Required Inputs

Check the user's message for these 4 inputs. Ask only for what is missing in one short message:

1. **Task / Builder Skill:** Which skill should be executed? (Default: `kkr-exam-ebook-builder` / `@kkr-exam-ebook-builder`)
2. **University Name:** Official university name (e.g., `VMOU`, `IGNOU`, `MLSU`, `RU`).
3. **Course Name:** Program name (e.g., `B.Sc.`, `B.A.`, `M.A. Hindi`, `M.A. Sociology`, `B.Ed.`).
4. **Semester / Year:** Target semester or year (e.g., `NEP Semester-I`, `1st Semester`, `Year-1`).

Smart defaults (only mention if needed):
- **Schedule Mode:** Sequential 1-hour spaced one-off tasks (`COUNT=1` / 1-hour offset timers, 1 paper per run) that automatically end once the batch finishes. **NEVER** use `FREQ=DAILY` unless the user explicitly asks for a daily schedule.
- **Google Drive Folder:** `<University>_<Course>_<Semester>_KKR_Ebooks`.
- **Paper Count:** Auto-verify official paper codes from the university website if not provided (default batch size: `5` papers if exact count is not given).
- **Build Target (when inside `kkr-ebook-auto-builder`):** Generate `book-data.json` per paper and compile both `.pdf` and standalone `.html` via `npm run build` (`build.js`) or GitHub Actions (`main` push / `workflow_dispatch`).

---

### Step 2: Pre-Flight Readiness Check (Environment, Tools, Sources & Drive Status)

Before creating the batch schedule, run this quick readiness check so scheduled slots do not fail with empty runs:

1. **Detect AI Runtime & Tooling Capabilities:**
   Identify which environment you are running in and verify required tools:
   - **Builder requirements:** Web/portal fetch for official SLM/PYQs, Python/Node execution for word-count & QA audits, PDF/HTML compilation (`build.js` + Puppeteer or WeasyPrint), and Google Drive access.
   - **Drive access check by tool:**
     - *Gemini Web:* Built-in Google Drive integration.
     - *Antigravity / CLI / IDE Agents:* `gdrive` CLI plugin, `G:\My Drive\<DRIVE_FOLDER>` local mount, or `rclone`.
   - If critical tools (web fetch, code execution, or Drive access) are missing in the current environment AND no pre-staged source files exist in `[DRIVE_FOLDER]`, **warn the user clearly BEFORE creating multiple hourly slots** and recommend running from a tool-enabled environment (or staging SLM/PYQ files in `[DRIVE_FOLDER]` first).

2. **Official Paper List & Duplicate Check:**
   Look up the official paper list if not provided, and inspect `[DRIVE_FOLDER]` (scoped check only — never scan the entire Drive) to see which papers already have both `.pdf` and raw `.html` uploaded, and which official SLM/PYQ files are already staged.

3. Calculate `N` = exact number of remaining papers to generate (default `N = 5` if the official list will be resolved at runtime).

---

### Step 3: Schedule or Orchestrate 1-Hour Sequential Auto-Ending Runs

Use the native scheduling mechanism of your active AI environment. Always enforce **1 paper per run**, **1-hour spacing**, and **automatic termination** once all `N` papers are completed.

#### Adapter A — Google Gemini (Scheduled Actions: `scheduler:schedule`)
Because Gemini's scheduler enforces a once-per-day limit on recurring tasks (`FREQ=HOURLY` is rejected), create **`N` individual one-off (`COUNT=1`) scheduled tasks spaced exactly 1 hour apart** (`Start+0h`, `Start+1h`, ..., `Start+(N-1)h`):

For each slot `i` from `1` to `N`, call `scheduler:schedule` with:
- **Title:** `<University> <Course> <Semester> #<i_of_N>` (max 5 words, sentence case)
- **Schedule:** One-off VEVENT with `COUNT=1` and NO `FREQ` property, spaced 1 hour apart in `Asia/Kolkata` timezone:
  ```ics
  BEGIN:VEVENT
  RRULE:COUNT=1;BYHOUR=<HH>;BYMINUTE=<MM>;BYSECOND=0
  DTSTART;TZID=Asia/Kolkata:<YYYYMMDD>
  END:VEVENT
  ```
- **Notification Text:** `<University> <Course> e-book ready` (under 60 characters)
- **Query Prompt:** Use the **Universal Batch Run Prompt** below.

#### Adapter B — Antigravity (`schedule` tool)
Create `N` one-shot timers (`schedule` with `DurationSeconds` set to `0` / `60`, `3600`, `7200`, ..., `(N-1)*3600` seconds, `IsDaemon: false`), OR trigger sequential runs chained via completion check, passing the **Universal Batch Run Prompt** as `Prompt`. Manage or cancel active timers via `manage_task`.
*(Do NOT use a daemon cron unless the user explicitly asks for recurring background automation.)*

#### Adapter C — CLI / IDE Coding Agents (Claude Code, Codex, Cursor, Gemini CLI) & OS Schedulers
Where no built-in cloud scheduler tool exists:
- **Option C1 (Sequential Single-Session Batch Loop — Recommended for CLI/IDE agents):** Execute slots `1..N` sequentially inside the session with a `batch-progress.json` checkpoint file (1 paper per iteration -> `npm run build` -> Drive upload -> verify -> next paper), stopping automatically as soon as `remaining == 0`.
- **Option C2 (OS / CI Timer):** Register one-off OS tasks (`schtasks` on Windows / `at` or single-run `cron` on Linux) or trigger `gh workflow run build-ebook.yml` sequentially after updating `book-data.json` per paper, removing the trigger once all `N` papers complete.

#### Universal Batch Run Prompt (Fill Placeholders; NEVER Override Builder Rules)

```text
Meri [BUILDER_SKILL] skill (`.agents/skills/[BUILDER_SKILL]/SKILL.md` ya `@[BUILDER_SKILL]`) ke 100% niyamon ka palan karte hue [UNIVERSITY] [COURSE] ([SEMESTER], [BATCH_NAME]) ki agli bachi hui e-book autonomous roop se taiyar karein aur Google Drive mein upload karein.

1. Sabse pehle [BUILDER_SKILL] skill ko poora padhein. E-book ki sanrachna, bhasha, shabd-seema, formatting, source verification aur self-audit ke liye keval [BUILDER_SKILL] ke niyam hi antim aur sarvopari honge. Kisi bhi niyam ko na todein aur na badlein.
2. Runtime Tool & Source Check: Kaam shuru karne se pehle check karein ki is run mein official portal/web fetch, Python/Node code audit aur PDF/HTML generation (`npm run build` ya builder pipeline) tools active hain ya nahi. Yadi web fetch uplabdh na ho, to pehle Google Drive ke `[DRIVE_FOLDER]` folder mein rakhi SLM/PYQ source files check karein. Yadi na tools active hon aur na Drive mein source files milen, to adhoori ya unverified file mat banayein - spasht karan likhkar run rok dein aur user ko batayein ki bache hue slots cancel kar sakte hain.
3. Google Drive mein `[DRIVE_FOLDER]` folder kholein (na milne par naya banayein; poora Drive kabhi scan na karein) aur check karein ki is course/semester ke sabhi papers ([PAPER_CODES_LIST]) mein se kaun-si final `.pdf` aur raw `.html` files pehle hi upload ho chuki hain.
4. Auto-Stop Check: Yadi is course/semester/batch ke sabhi papers (PDF + raw HTML dono) pehle hi Google Drive mein upload ho chuke hon, to koi nayi file na banayein - turant "Batch Completed" report dein aur is task ko yahin khatm karein.
5. Bache hue papers mein se kram ke anusaar keval pehla remaining paper chunein (per run 1 paper).
6. [UNIVERSITY] ke official portal (ya Drive folder mein rakhi official files) se us paper ka latest syllabus/SLM aur PYQs verify karein. Yadi kisi paper ka official source uplabdh na ho, to uska spasht karan report mein likhein aur batch rokne ke bajay agle available paper par badh jayein.
7. [BUILDER_SKILL] skill ke sabhi charanon aur audit standards ka 100% palan karte hue e-book taiyar aur audit karein. (`kkr-ebook-auto-builder` repo mein `book-data.json` update kar `npm run build` ya GitHub Actions se `.pdf` + standalone `.html` compile aur visually verify karein.)
8. Upload se pehle Skill-Compliance Check karein: sunishchit karein ki final output [BUILDER_SKILL] ke har niyam aur pass-criteria par 100% khara utarta hai. Yadi koi kami ho to pehle fix karein; bina pass hue upload na karein.
9. Final pass output (`.pdf` as `application/pdf` aur `.html` as `application/octet-stream` raw file) ko bina duplicate banaye Google Drive ke `[DRIVE_FOLDER]` folder mein upload karein. Yadi is upload ke saath hi batch ke sabhi papers poore ho gaye hon, to report mein saaf likhein ki "Sabhi E-books Upload Ho Chuki Hain - Batch Task Samapt (Completed)". Hindi mein report dein: taiyar paper ka naam, Google Drive link, Skill-Compliance status (sab niyam follow hue ya nahi), skipped paper (yadi koi ho) aur bache hue papers ki list.
```

---

### Step 4: Confirm Setup

After all `N` hourly slots (or the sequential batch runner) are configured:

1. Show a compact table with: **AI Environment / Adapter**, **Builder Skill**, **University**, **Course & Semester**, **Drive Folder**, **Total Slots (`N`)**, **Timings / Mode**, and **Auto-Stop behavior**.
2. Confirm that there is **no daily recurrence** — once the final slot finishes and all e-books are uploaded, the schedule automatically ends.
3. Remind the user how to inspect or stop it in their current tool (e.g., **"Scheduled"** in Gemini sidebar, `manage_task` in Antigravity, or stopping the local batch runner).

---

### Step 5: Manage Active Schedules

- **Check Progress:** Run a scoped check on `[DRIVE_FOLDER]` (and `batch-progress.json` if running locally) and list completed vs. remaining papers.
- **Stop Early / Cleanup:**
  - *Gemini:* List conversation tasks with `scheduler:show_all_in_conversation` and delete any unused slots.
  - *Antigravity:* Use `manage_task` (`list` / `kill`) to cancel pending timers.
  - *CLI / Local / CI:* Cancel queued OS tasks or stop the sequential runner cleanly after saving `batch-progress.json`.

---

## Gotchas

- **NEVER** set a `FREQ=DAILY` recurring schedule for this workflow unless the user explicitly asks for daily execution.
- **NEVER** attempt `FREQ=HOURLY` in Gemini Scheduled Actions because it rejects repeat intervals shorter than 24 hours; always use sequential `COUNT=1` one-off tasks spaced 1 hour apart.
- Always run the **Step 2 Pre-Flight Readiness Check** before creating multiple slots so the user is warned immediately if the current AI environment lacks Python/Node/PDF/web tools.
- **NEVER** hardcode e-book formatting, TOC, word counts, or audit specifics inside this scheduler skill or its prompt. All e-book rules belong strictly inside the builder skill (`kkr-exam-ebook-builder`).
- Always enforce **1 paper per run** (`book-data.json` holds 1 paper at a time in `kkr-ebook-auto-builder`), and always run the **Auto-Stop Check** and **Skill-Compliance Check** before uploading both `.pdf` and raw `.html` (`application/octet-stream`) to Google Drive.
