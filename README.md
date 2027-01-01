# NVIDIA Certification Practice & Review

Static practice site for the current NVIDIA certification tracks. Pages: Login, Home, Flashcards, Glossary, Quiz, Review, Progress, and Old questions.

The website lives in `website/`. Open it over HTTP; `file://` cannot load the JSON data files.

## Run locally

```bash
python3 website/tools/serve.py --port 8765 --no-sync
```

Then open `http://127.0.0.1:8765`. Default accounts and the optional Supabase sync settings are in `website/js/config.js`. Change the default passwords before any public deploy.

`--no-sync` serves the JSON already in `website/data/`. `website/data/reviewed-bank.lock` also stops `website/tools/build-data.py` from overwriting the reviewed practice bank.

## What practice uses

Quiz, Flashcards, and Progress practice the current verified question sets only.

Current counts in `website/data/index.json`:

| Item | Count |
| --- | ---: |
| Current practice questions | 170 |
| Verified / ready to practice | 170 |
| Pending review | 0 |
| Retired | 0 |
| Old questions kept for reference | 3547 |

The previous live bank is copied, with the original ids, to `old-questions/` and to the site-readable copy at `website/data/old-questions/`. Those questions are not in the normal practice sets. Open them from the site at `#/old-questions`.

The draft files in `drafts/nvidia-practice-2027-01/` stay in the repository. The published copies in `website/data/questions/` are marked verified because the independent source review passed.

Glossary still uses `website/data/terminology.json`.

## Data sources

- Current practice questions come from the reviewed draft set in `drafts/nvidia-practice-2027-01/`.
- `website/data/index.json` lists the current practice tracks and question locations.
- `website/data/official-glossary.json` is synced from the NVIDIA official glossary.
- `website/data/glossary-meta.json` and `website/Nvidia_Terminology/` are local illustrated articles.
- `website/data/questions-rewrite/` holds unreviewed rewrite batches. The site does not merge them into the practice bank.

See `PROJECT-STRUCTURE.md` for file layout and `GLOSSARY-REDESIGN-PLAN.md` for the glossary redesign still awaiting owner review.

## Tests

```bash
node website/tools/data.test.mjs
```
