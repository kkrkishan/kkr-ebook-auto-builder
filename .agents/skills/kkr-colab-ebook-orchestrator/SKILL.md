---
name: kkr-colab-ebook-orchestrator
description: End-to-end Antigravity + Google Colab CLI (primary, zero-browser-dependency) + kkr-ebook-auto-builder orchestration skill for producing, auditing, and shipping publication-ready Hindi exam e-books (PDF + standalone HTML). Use when offloading university SLM/PYQ downloads, scanned/legacy-font PDF extraction, modular 8-part e-book assembly, and strict word-count/QA verification to Google Colab CLI (`colab new/exec/download/stop`) while compiling and visually auditing PDF/HTML outputs through build.js and GitHub Actions.
---

# KKR Colab CLI + Antigravity E-Book Orchestrator (v2.0)

This skill defines the exact division of work and zero-browser-dependency execution protocol between **Google Colab CLI (`colab`)**, **Antigravity (`kkr-exam-ebook-builder` + `kkr-ebook-auditor`)**, and **`kkr-ebook-auto-builder` (`build.js` + Puppeteer + GitHub Actions)**.

## 1. Architecture & Division of Responsibilities

| Layer | Owned Tasks |
|---|---|
| **Google Colab CLI (`colab`)** | 1. Provision isolated session (`colab new -s <code_lower>`) and install PDF tools (`colab install -s <name> pymupdf pypdfium2`).<br>2. Crawl & download official university SLM and PYQ PDFs (verify HTTP 200 & `%PDF` header).<br>3. Handle legacy-encoded (`Chanakya`/`Kruti Dev`) & scanned PDFs (`pymupdf` + `pypdfium2` PNG rendering) and transfer compact PNGs/JSONs directly via `colab download`.<br>4. Store & execute modular Python e-book builders (`part1`..`part8` + `assemble_<code>.py`) via `colab exec -s <name> -f <script.py>`.<br>5. Enforce automated word-count checks (`bad_a=[]`, `bad_b=[]`, `bad_c=[]`) & `108` unique hints check, then always release VM via `colab stop -s <name>`. |
| **Antigravity Agent** | 1. Inspect downloaded SLM index & scanned PYQ PNGs visually via `read_file`.<br>2. Author natural, professor-grade Hindi notes, 4 anti-clipped inline `<svg>` diagrams, PYQ answers, & model papers strictly per `kkr-exam-ebook-builder` and `kkr-ebook-auditor` (V2.0).<br>3. Download `book-data.json` via `colab download` and verify SHA-256 checksum.<br>4. Run `npm run build` (`build.js`) and perform high-resolution visual inspection (`Cover`, `SVG 1-4`, `Tables`, `Last Page`).<br>5. Commit & push clean source updates to GitHub (`main`). |
| **`kkr-ebook-auto-builder` Repo** | 1. Compile `book-data.json` + `template.hbs` + `styles.css` via `build.js`.<br>2. Enforce Skill QA Gate (`normalizeTerms`, 0 forbidden strings, 0 raw LaTeX, 0 SLM page refs, SVG hygiene, full-border CSS, nested `.qa-box` word counts).<br>3. Emit standalone `.html` & A4 print-ready `.pdf` (`@page :first` clean cover, running headers/footers) locally and in GitHub Actions (`kkr-ebook-output`). |

---

## 2. Step-by-Step Cloud CLI Execution Protocol

### Step 1: Verify Auth & Provision Colab CLI Session (Zero Browser Needed)
1. Verify token once with `colab whoami` (uses saved OAuth2 token in OS keyring; no browser tab needed after initial setup).
2. Create a dedicated named session: `colab new -s <code_lower>` (e.g., `colab new -s maps04`) and install OSS PDF tools: `colab install -s <code_lower> pymupdf pypdfium2`.
3. *(Fallback only if CLI is unavailable)*: Use `colab-mcp` (`open_colab_browser_connection` + `add_code_cell`/`run_code_cell`).

### Step 2: Fetch & Visually Verify Official SLM + PYQs in Colab
1. Run `colab exec -s <name> -f fetch_sources.py` to download official SLM PDF(s) and crawl official university question-paper directories (e.g., `https://assets.vmou.ac.in/Question%20Papers/`). Keep only valid `%PDF` responses and log unavailable exam sessions explicitly for Part 5's disclaimer.
2. **Legacy Font & Scanned PDF Rule:**
   - If extracted text uses legacy font encoding (`Kruti Dev`/`Chanakya`) or returns empty (`len == 0`), render index pages and scanned question papers via `pypdfium2` to compact PNGs and pull them locally with `colab download -s <name> /content/.../slm_p3.png <local_path>` to inspect visually via `read_file` before recording unit lists or PYQ questions.

### Step 3: Modular 8-Part Assembly & Zero-Outlier Word-Count Gate
1. Write clean modular Python files locally (`part1_blueprint.py` .. `part8_mp6_10.py` + `assemble_<code>.py`) and execute them on the Colab VM via `colab exec -s <name> -f <script.py>` (or upload with `colab upload`).
2. Run `assemble_<code>.py` to enforce:
   - Exact 8 parts, 11+ unit Revision Boxes, 4 wide-`viewBox` inline SVGs (no `<sub>`/`<sup>` inside `<svg>`), 35+ `☐` checkboxes.
   - Section-A answers (`25–40` words), Section-B (`180–220` words), Section-C (`450–550` words) via `re.findall(r'\S+', strip_tags(ans))` -> iterate on flagged IDs until `bad_a == []`, `bad_b == []`, `bad_c == []`.
   - Model Papers 2–10: `72` full Section-A answers + `108` 100%-unique Section-B/C hints (`len(set(hints)) == 108`).

### Step 4: Direct File Download, Local/CI Build & VM Cleanup
1. Download the verified `book-data.json` directly from Colab via `colab download -s <name> /content/.../book-data.json book-data.json` and confirm exact `SHA-256` match.
2. Run `npm run build` locally and inspect the generated PDF via `read_file` at high resolution:
   - Page 1 Cover (`@page :first` with zero header/footer, full TOC on Page 1)
   - Every `<svg>` page (`चित्र 1`–`चित्र 4`) for zero text clipping
   - Sample comparison/scholar tables (full borders on all cells)
   - Last page (clean ending & Hindi page numbering)
3. Always release the Colab VM when finished: `colab stop -s <name>`.
4. Push `book-data.json` (never `node_modules/` or `output/`) to `main` and watch GitHub Actions (`gh run watch`) to confirm `kkr-ebook-output` cloud build succeeds.

---

## 3. Operational Guardrails
- Always pass `-s <name>` to `colab` commands and always run `colab stop -s <name>` when done so idle VMs do not burn compute units.
- Never run `colab repl`, bare `colab ssh`, `colab auth`, or `colab drivemount` from an automated agent (they expect a TTY).
- Keep local originals strictly read-only; never embed secrets, tokens, or `.env` values in scripts or repo commits.
- When `G:\My Drive` account mismatches Colab or `gdrive` CLI hits `403 RATE_LIMIT_EXCEEDED`, deliver via GitHub Actions artifacts (`kkr-ebook-output`) or manual Drive UI upload (`application/pdf` + `application/octet-stream` for `.html`).
