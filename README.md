# PageArena

**What if benchmarking OCR felt more like LLM Arena than spreadsheet archaeology?**

PageArena is a local-first battle UI for OCR / Document AI systems.

Instead of comparing raw JSON dumps or arguing over screenshots in Slack, you load one document page and multiple OCR outputs, then:

- inspect each model on the exact same region
- see grounding boxes over the source page
- compare reading-order / heading / bullet / small-text behavior side-by-side
- generate a shareable battle card for launches, evals, and model decisions

This repo is aimed at builders comparing systems like **GLM-OCR**, **PaddleOCR-VL**, **Qwen2.5-VL**, **Surya**, **LiteParse**, or any internal OCR stack that still gets judged with vibes.

## Why this exists

OCR teams keep shipping better models, but the comparison workflow is still weirdly primitive:

- raw text diff hides layout regressions
- screenshots hide reading-order problems
- JSON dumps hide what actually broke on-page
- benchmark spreadsheets are painful to share with non-specialists

PageArena turns a page into a **head-to-head battleground**.

## Breakout hook layer

- **Shocking angle:** you can turn a PDF page into an OCR fight card and inspect model failures like a replay system.
- **Contrarian take:** the next breakout Document AI tool probably is not another extractor — it is better *taste infrastructure* for choosing models fast.
- **“I did not know OCR can do this” moment:** the same document page can become an interactive battle board where you click a region and instantly see how each OCR system read it.

## Demo

The included demo uses a real LiteParse page plus **simulated contender variants** to show the workflow honestly without pretending to ship benchmark truth.

- `liteparse-reference` = base fixture from a real page
- `glm-ocr-sim` = intentionally merges / drifts some regions
- `paddleocr-vl-sim` = intentionally drops / fragments some structure

These are **demo fixtures**, not claims about actual production model quality.

## What ships today

- static side-by-side arena UI
- click-to-inspect region comparison
- overlay boxes on the source document page
- disagreement hotspot ranking so the most suspicious regions surface first
- battle metrics cards
- launch/social card generator output in `docs/`

## New April 1 update: disagreement hotspots

The newest upgrade adds a **disagreement hotspot rail**.

Instead of clicking around randomly, PageArena now ranks the page regions where two contenders diverge most across:

- text mismatch
- grounding drift
- structure split / fragmentation

That sounds small, but it changes the workflow a lot: you can jump straight to the 3-6 places most likely to cause review pain, regression bugs, or false confidence in evals.

## Quick start

```bash
cd pagearena
python3 -m http.server 8844
# then open http://localhost:8844/app/
```

## Repo structure

- `app/` — zero-build browser UI
- `data/demo.json` — normalized OCR arena fixture
- `docs/pagearena-card.png` — launch visual
- `scripts/build_demo.py` — generates demo fixtures from the sample OCR report

## Weird build finding

A text-only comparison looked much cleaner than the page actually was.

As soon as I forced the comparison onto the original page surface, the failure mode became obvious: one contender looked “fine” in plain text, but its boxes drifted enough to make region-level inspection annoying. That is the whole thesis here — **OCR eval is not just text quality; it is page behavior.**

## Who this is for

- OCR / IDP builders comparing candidate models
- teams doing regression review before a rollout
- framework authors who want better demos than raw JSON
- researchers who need a more legible artifact than benchmark tables alone

## Next directions

- import adapters for Surya / Tesseract / PaddleOCR / LiteParse / custom JSON
- crowd voting and battle result export
- diff-mode for “champion vs challenger” releases
- evaluation packs for invoices, forms, receipts, tables, and ugly scans

## License

MIT
