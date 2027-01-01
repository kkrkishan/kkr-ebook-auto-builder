# KKR E-Book Source Manifests (Permanent Hard-Gate Receipts)

`build.js` will **refuse to compile (`exit code 1`)** unless `sources/<PAPER_CODE>.manifest.json` exists and satisfies every rule below. This prevents any future AI agent, script, or session from skipping official SLM verification or past-year question paper (PYQ) crawling.

## Required Schema (`sources/<PAPER_CODE>.manifest.json`)

```json
{
  "paperCode": "MAPS-05",
  "course": "M.A. Political Science (Final)",
  "slm_verified": true,
  "slm_url": "https://assets.vmou.ac.in/MAPS-05.pdf",
  "slm_sha256": "<sha256>",
  "pyq_portal_crawled": true,
  "years_checked": [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026],
  "included_sessions": ["June-2019"],
  "unavailable_sessions": ["Dec-2016", "..."],
  "audited_by": "kkr-ebook-auditor V2.0"
}
```

## Rules Enforced Automatically by `build.js`
1. `slm_verified === true`
2. `pyq_portal_crawled === true`
3. `years_checked.length >= 5`
4. `included_sessions.length > 0` (unless `no_online_pyq_disclaimer === true`)
5. Exact `8` chapters, `4` distinct inline `<svg>` diagrams, `>= 8` `.rev-box` blocks, `>= 35` `☐` checkboxes
6. Zero forbidden words, zero raw LaTeX, zero SLM page refs, zero SVG HTML tags
7. Zero word-count outliers on tagged `.qa-box[data-section="A|B|C"]` (`A:25-40`, `B:180-220`, `C:450-550`)
