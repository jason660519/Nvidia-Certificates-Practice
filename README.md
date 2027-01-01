# NVIDIA Certification Practice & Review

Static practice site for **NCP-AII**, **NCP-ARI**, and **NCP-GENL**. Pages: Login, Home, Flashcards, Glossary, Quiz, Review, Progress.

The website lives in `website/`. Open it over HTTP; `file://` cannot load the JSON data files.

## Run locally

```bash
python3 website/tools/serve.py --port 8765 --no-sync
```

Then open `http://127.0.0.1:8765`. Default accounts and the optional Supabase sync settings are in `website/js/config.js`. Change the default passwords before any public deploy.

`--no-sync` serves the JSON already in `website/data/`. Without that flag, `serve.py` periodically runs `website/tools/build-data.py`, which expects rclone access to the Google Sheet source.

## What practice uses

Quiz, Flashcards, and Review practice **verified** items only.

Current generated counts in `website/data/index.json` and `website/data/terminology.json`:

| Item | Count |
| --- | ---: |
| Catalog questions | 3547 |
| Verified / ready to practice | 6 |
| Pending review | 3158 |
| Retired | 383 |
| Verified exam terms | 1 |
| Pending exam terms | 247 |

Pending questions and exam terms stay in the bank. They are listed on Glossary and counted on Home, Quiz, Flashcards, and Progress, and they are not marked verified by the website.

Empty tests (`uniqueCount` 0) stay visible with their catalog size and are disabled until a question in that test is verified.

## Data sources

- Google Sheet **Nvidia Certificates** is the source for self-built questions and exam terms.
- `website/tools/build-data.py` writes `website/data/index.json`, `terminology.json`, and `questions/*.json`. Do not hand-edit those generated files.
- `website/data/official-glossary.json` is synced from the NVIDIA official glossary.
- `website/data/glossary-meta.json` and `website/Nvidia_Terminology/` are local illustrated articles.
- `website/data/questions-rewrite/` holds unreviewed rewrite batches. The site does not merge them into the practice bank.

See `PROJECT-STRUCTURE.md` for file layout and `GLOSSARY-REDESIGN-PLAN.md` for the glossary redesign still awaiting owner review.

## Tests

```bash
node website/tools/data.test.mjs
node website/tools/account-rename.test.mjs
```

## Still unfinished

- 3158 pending questions and 247 pending exam terms need owner review in the Google Sheet.
- Rewrite batches need review before any merge.
- Glossary tags currently cover a small illustrated subset.
- GitHub Pages is not enabled for this repository.
