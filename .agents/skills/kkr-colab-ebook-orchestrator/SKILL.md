---
name: kkr-colab-ebook-orchestrator
description: End-to-end Antigravity + Google Colab (colab-mcp) + kkr-ebook-auto-builder orchestration skill for producing, auditing, and shipping publication-ready Hindi exam e-books (PDF + standalone HTML). Use when offloading university SLM/PYQ downloads, scanned/legacy-font PDF extraction, modular 8-part e-book assembly, and strict word-count/QA verification to Google Colab while compiling and visually auditing PDF/HTML outputs through build.js and GitHub Actions.
---

# KKR Colab + Antigravity E-Book Orchestrator

This skill defines the exact division of work and execution protocol between **Google Colab (`colab-mcp`)**, **Antigravity (`kkr-exam-ebook-builder`)**, and **`kkr-ebook-auto-builder` (`build.js` + Puppeteer + GitHub Actions)**.

## 1. Architecture & Division of Responsibilities

| Layer | Owned Tasks |
|---|---|
| **Google Colab (`colab-mcp`)** | 1. Crawl & download official university SLM and PYQ PDFs (verify HTTP 200 & `%PDF` header).<br>2. Handle legacy-encoded (`Chanakya`/`Kruti Dev`) & scanned PDFs (`pymupdf` + `pypdfium2` PNG rendering).<br>3. Store & execute modular Python e-book builders (`part1`..`part8` + `assemble_<code>.py`).<br>4. Enforce automated word-count checks (`bad_a=[]`, `bad_b=[]`, `bad_c=[]`) & `108` unique hints check.<br>5. Export `book-data.json` as gzipped Base64 chunks (`<= 40 KB` per chunk) with SHA-256 checksum. |
| **Antigravity Agent** | 1. Inspect rendered SLM index & scanned PYQ PNGs visually via `read_file`.<br>2. Author natural, professor-grade Hindi notes, 4 anti-clipped inline `<svg>` diagrams, PYQ answers, & model papers strictly per `kkr-exam-ebook-builder`.<br>3. Reconstruct `book-data.json` locally and verify exact SHA-256 match.<br>4. Run `npm run build` (`build.js`) and perform high-resolution visual inspection (`Cover`, `SVG 1-4`, `Tables`, `Last Page`).<br>5. Commit & push clean source updates to GitHub (`main`). |
| **`kkr-ebook-auto-builder` Repo** | 1. Compile `book-data.json` + `template.hbs` + `styles.css` via `build.js`.<br>2. Enforce Skill QA Gate (`normalizeTerms`, 0 forbidden strings, 0 raw LaTeX, 0 SLM page refs, SVG hygiene, full-border CSS, nested `.qa-box` word counts).<br>3. Emit standalone `.html` & A4 print-ready `.pdf` (`@page :first` clean cover, running headers/footers) locally and in GitHub Actions (`kkr-ebook-output`). |

---

## 2. Step-by-Step Cloud Execution Protocol

### Step 1: Connect & Bootstrap Colab Safely
1. Call `open_colab_browser_connection` (must return `true`) and `get_cells` to find `len(cells)`.
2. **Never** edit or delete pre-existing user cells; always append new cells at `cellIndex = len(cells)`.
3. Install only missing free OSS PDF libraries (`pymupdf`, `pypdf`, `pypdfium2`) and inspect free disk/Python environment.

### Step 2: Fetch & Visually Verify Official SLM + PYQs in Colab
1. Download official SLM PDF(s) and crawl official university question-paper directories (e.g., `https://assets.vmou.ac.in/Question%20Papers/`). Keep only valid `%PDF` responses and log unavailable exam sessions explicitly for Part 5's disclaimer.
2. **Legacy Font & Scanned PDF Rule:**
   - If extracted text uses legacy font encoding or returns empty (`len == 0`), render index pages and scanned question papers via `pypdfium2` to compact grayscale/RGB PNG/JPG (`< 150 KB` per transfer) and inspect visually via `read_file` before recording unit lists or PYQ questions.
   - Always check `outputs[]` for `"output_type": "error"` on every `run_code_cell` call (`colab-mcp` returns normal MCP completion even when Python raises an exception).

### Step 3: Modular 8-Part Assembly & Zero-Outlier Word-Count Gate
1. Write clean modular Python files under `/content/kkr_<course>_build/<code_build>/` (`part1_blueprint.py` .. `part8_mp6_10.py` + `assemble_<code>.py`).
2. Run `assemble_<code>.py` to enforce:
   - Exact 8 parts, 11+ unit Revision Boxes, 4 wide-`viewBox` inline SVGs (no `<sub>`/`<sup>` inside `<svg>`), 35+ `☐` checkboxes.
   - Section-A answers (`25–40` words), Section-B (`180–220` words), Section-C (`450–550` words) via `re.findall(r'\S+', strip_tags(ans))` -> iterate on flagged IDs until `bad_a == []`, `bad_b == []`, `bad_c == []`.
   - Model Papers 2–10: `72` full Section-A answers + `108` 100%-unique Section-B/C hints (`len(set(hints)) == 108`).

### Step 4: Chunked SHA-256 Transfer & Local/CI Build
1. Compress `book-data.json` with `gzip` in Colab and print Base64 in `<= 40,000`-char chunks (prevents WebSocket/3-minute `run_code_cell` timeouts!) along with `RAW_SHA256`.
2. Reassemble `book-data.json` locally, verify `SHA-256` byte-for-byte, and run `npm run build`.
3. Inspect the generated PDF via `read_file` at high resolution:
   - Page 1 Cover (`@page :first` with zero header/footer, full TOC on Page 1)
   - Every `<svg>` page (`चित्र 1`–`चित्र 4`) for zero text clipping
   - Sample comparison/scholar tables (full borders on all cells)
   - Last page (clean ending & Hindi page numbering)
4. Push `book-data.json` (never `node_modules/` or `output/`) to `main` and watch GitHub Actions (`gh run watch`) to confirm `kkr-ebook-output` cloud build succeeds.

---

## 3. Operational Guardrails
- Keep every `run_code_cell` `stdout` under `~50 KB` to avoid WebSocket timeouts.
- Keep local originals strictly read-only; never embed secrets, tokens, or `.env` values in Colab cells or repo commits.
- When `G:\My Drive` account mismatches Colab or `gdrive` CLI hits `403 RATE_LIMIT_EXCEEDED`, report honestly and deliver via GitHub Actions artifacts (`kkr-ebook-output`) or manual Drive UI upload (`application/pdf` + `application/octet-stream` for `.html`).
- Remind the user to manually disconnect the Colab runtime in Chrome when the session finishes (`colab-mcp` has no `disconnect_runtime` tool).
