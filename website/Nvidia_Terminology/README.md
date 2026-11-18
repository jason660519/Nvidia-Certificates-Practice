# NVIDIA Terminology Articles

Each illustrated term has one folder named `<slug>-<ID>`. Keep both language versions and all images for that term together:

```text
Nvidia_Terminology/
  README.md
  hbm-X-018/
    article.zh-TW.md
    article.en.md
    hbm.svg
```

## Add or update a term

1. Use the existing permanent term ID and the English slug recorded in `website/data/glossary-meta.json`.
2. Put the Traditional Chinese article in `<slug>-<ID>/article.zh-TW.md`.
3. Put the complete English translation in `<slug>-<ID>/article.en.md`. Translate headings, body text, image alt text and captions, and review questions; do not substitute only the short definition.
4. Keep the term's figures in that same folder. In Markdown, reference them from the website root, for example `Nvidia_Terminology/hbm-X-018/hbm.svg`.
5. Set `"article": true` and the existing `slug` in `glossary-meta.json`. Keep figure metadata paths consistent with the term folder.

The glossary loads `article.en.md` in English mode and `article.zh-TW.md` in bilingual mode. Official NVIDIA entries remain in `website/data/official-glossary.json`; do not edit that generated file here.
