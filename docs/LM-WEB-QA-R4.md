# QA R4 — Performance, Accessibility & SEO
- Baseline locked at 0641b937db6393b03a6c89b7ed19f237c5103162; candidate QA R3 631d8628b68df86240c28c35a8ae3bb3be94d853.
- Local only. No deployment, no production content changes.
- Lighthouse 12.8.2: five routes, mobile/desktop, baseline/candidate, 20 lab reports. Goal >=95 in four categories; intentional noindex qualification excluded only from SEO score gate.
- Axe 4.10.3 WCAG 2/2.1/2.2 AA tags; two engines, two widths, both versions, five routes plus three extra question states = 64 runs. Keyboard progression and candidate focus checks.
- Preserve reports even on threshold failure. Review incomplete findings manually; no claim of WCAG certification.
- LCP/CLS/TBT are lab observations; no field INP or p75 CWV measurement. Single runs are directional, not robust performance benchmarks.
- SEO metadata, sitemap and robots inspection; check canonical normalization and indexing before publication. Commercial checkout verification, analytics privacy, generated image integration and physical Safari/VoiceOver remain outside automated approval.
