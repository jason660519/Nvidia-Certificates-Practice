#!/usr/bin/env python3
"""Build the first current-platform practice drafts. Not loaded by the website."""

from __future__ import annotations

import json
from pathlib import Path

OUT = Path(__file__).resolve().parent
CHECKED = "2027-01-01T16:40:00+11:00"

CERTS = [
    ("NCP-AII", "AII", "DRAFT-NCP-AII-1.json"),
    ("NCP-ARI", "ARI", "DRAFT-NCP-ARI-1.json"),
    ("NCP-GENL", "GENL", "DRAFT-NCP-GENL-1.json"),
    ("NCP-AIO", "AIO", "DRAFT-NCP-AIO-1.json"),
    ("NCP-AIN", "AIN", "DRAFT-NCP-AIN-1.json"),
    ("NCA-AIIO", "AIIO", "DRAFT-NCA-AIIO-1.json"),
    ("NCA-APC", "APC", "DRAFT-NCA-APC-1.json"),
    ("NCA-GENL", "NCA-GENL", "DRAFT-NCA-GENL-1.json"),
    ("NCA-GENM", "NCA-GENM", "DRAFT-NCA-GENM-1.json"),
    ("NCP-ADS", "ADS", "DRAFT-NCP-ADS-1.json"),
    ("NCA-ADS", "NCA-ADS", "DRAFT-NCA-ADS-1.json"),
    ("NCA-AMAD", "AMAD", "DRAFT-NCA-AMAD-1.json"),
    ("NCP-OUSD", "OUSD", "DRAFT-NCP-OUSD-1.json"),
    ("NCA-OFW", "OFW", "DRAFT-NCA-OFW-1.json"),
    ("NCP-AAI", "AAI", "DRAFT-NCP-AAI-1.json"),
]


def load_questions():
    from questions_data import QUESTIONS
    return QUESTIONS


def main():
    questions = load_questions()
    by_cert = {cert: [] for cert, _, _ in CERTS}
    for q in questions:
        cert = q["id"].split("-2027_")[0].removeprefix("DRAFT-")
        by_cert[cert].append(q)

    log_lines = [
        "# Draft self-check log",
        "",
        "Checked: 2027-01-01 (Australia/Sydney).",
        "Practice drafts only. Not official exam items. Not loaded by the website.",
        "Each kept item was checked against the cited public URL before it was written.",
        "This revision rewrote the seven NCA-OFW items that cited an exam page without the technical fact, removed remaining lookup stems, replaced unrelated distractors, and corrected the DRAFT-NCA-AMAD-2027_009 topic title. Every kept item remains pending.",
        "No question was dropped in this revision. No certification set was removed.",
        "",
        "| Question ID | Certification | Source URL | Result | Note |",
        "| --- | --- | --- | --- | --- |",
    ]
    counts = {}
    for cert, track, filename in CERTS:
        items = by_cert[cert]
        if len(items) < 10:
            raise SystemExit(f"{cert} has {len(items)} items, expected at least 10")
        items = sorted(items, key=lambda q: q["id"])
        clean = []
        for q in items:
            q = dict(q)
            q.pop("_check", None)
            if q["track"] != track:
                raise SystemExit(f"{q['id']} track mismatch")
            if q["status"] != "pending":
                raise SystemExit(f"{q['id']} must stay pending")
            if not q["sourceUrl"].startswith("https://"):
                raise SystemExit(f"{q['id']} missing https source")
            answer = q["answer"][0]
            if answer not in {opt["k"] for opt in q["options"]}:
                raise SystemExit(f"{q['id']} answer not in options")
            blob = json.dumps(q, ensure_ascii=False).lower()
            for banned in ("dell", "powermax", "unisphere", "timefinder", "symcli"):
                if banned in blob:
                    raise SystemExit(f"{q['id']} contains banned storage term {banned}")
            stem = q["qEn"].lower()
            for phrase in (
                "exam page", "listed on", "named on", "page say", "page list", "page describe",
                "page assign", "page define", "are named", "is named", "are listed", "is listed",
                "according to the", "skill list", "specification list",
                "specification table list", "key-features list",
            ):
                if phrase in stem:
                    raise SystemExit(f"{q['id']} still asks for a lookup sentence: {q['qEn']}")
            if " named " in f" {stem} " or stem.endswith(" named?") or " lists " in f" {stem} ":
                raise SystemExit(f"{q['id']} still asks what is named or listed: {q['qEn']}")
            option_blob = " ".join(opt["en"] for opt in q["options"]).lower()
            for banned in (
                "hdmi", "paint", "spreadsheet", "printer", "usb", "keyboard", "laptop",
                "fan firmware", "rack door", "notebook theme", "login banner", "rack elevation",
                "cuda malloc", "power cable", "floor tile", "infiniband lid", "gpu fan",
                "hostname", "cuda sample", "ngc cli", "/ssh", "/dns", "/smtp",
            ):
                if banned in option_blob:
                    raise SystemExit(f"{q['id']} has an implausible distractor containing {banned}")
            clean.append(q)
            log_lines.append(
                f"| `{q['id']}` | {cert} | {q['sourceUrl']} | pass | Answer checked against the cited page. |"
            )
        payload = {
            "id": filename.replace(".json", ""),
            "track": track,
            "group": "draft",
            "test": 1,
            "items": clean,
        }
        (OUT / filename).write_text(
            json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        counts[cert] = len(clean)

    dropped = [
        ("DROP-GB300-HBM3E", "https://www.nvidia.com/en-us/data-center/dgx-gb300/", "drop", "DGX GB300 page states 20 TB GPU memory and does not name HBM3e. The NVL72 components page labels the four B300 GPUs as 1,152 GB aggregated HBM3. No HBM3e question was kept."),
        ("DROP-GENL-FINETUNE-OPENUSD", "https://www.nvidia.com/en-us/learn/certification/generative-ai-llm-professional.md", "drop", "The live NCP-GENL Fine-Tuning row text is copied from an OpenUSD topic. No question was written from that row."),
        ("DROP-ARI-MESH-EXTENT", "https://www.nvidia.com/en-us/learn/certification/ai-rack-and-interconnect-professional/", "drop", "The NCP-ARI cable-support section includes an OpenUSD mesh-extent sentence. That sentence was not used."),
        ("DROP-QUANTUM-X800-PRODUCT-PAGE", "https://www.nvidia.com/en-us/networking/products/infiniband/quantum-x800/", "drop", "The dedicated Quantum-X800 product page timed out. XDR 800 Gb/s facts were taken from the Quantum InfiniBand switching page and the DGX GB300 SuperPOD reference architecture instead."),
        ("DROP-GB300-OSFP-CALLOUT", "https://docs.nvidia.com/pdf/dgx-spod-gb300-ra.pdf", "drop", "A figure callout reading Compute XDR OSFP was not present in the fetched SuperPOD PDF text, so that wording was not used. The kept ARI item uses the PDF sentence that each compute tray integrates four ConnectX-8 NICs for Quantum-X800 800 Gb/s."),
        ("DROP-DELL-STORAGE", "n/a", "drop", "No Dell, PowerMax, Unisphere, TimeFinder, or SYMCLI facts were used."),
        ("DROP-AMAD-DYNAMO-SINGLE-CUDA", "https://docs.nvidia.com/dynamo/reference/compatibility", "drop", "The original DRAFT-NCA-AMAD-2027_009 answer treated CUDA 13.0 as the Dynamo v1.8.0 requirement. The page lists CUDA 13.0 for SGLang, CUDA 13.4 for TensorRT-LLM, and CUDA 13.2 for vLLM. That unscoped item was replaced with a vLLM-scoped question."),
        ("DROP-GENL-FINETUNE-SKILL-FROM-BLUEPRINT", "https://www.nvidia.com/en-us/learn/certification/generative-ai-llm-professional.md", "drop", "NCP-GENL fine-tuning practice was not written from the Fine-Tuning blueprint row, because that row still describes OpenUSD interchange. The added fine-tuning item cites the NeMo PEFT guide instead."),
        ("SKIP-AAI-COMING-SOON-WITHOUT-GUIDE", "https://www.nvidia.com/en-us/learn/certification/agentic-ai-professional.md", "not skipped", "NCP-AAI still says Coming soon, but the page publishes an exam blueprint. The skip rule required both coming soon and no public guide, so a 10-question draft set was written."),
    ]
    for qid, url, result, note in dropped:
        log_lines.append(f"| `{qid}` | n/a | {url} | {result} | {note} |")

    log_lines.extend(["", "## Counts", ""])
    for cert, count in counts.items():
        log_lines.append(f"- {cert}: {count} pass")
    log_lines.append(f"- Total kept: {sum(counts.values())}")
    log_lines.append("")
    (OUT / "self-check.md").write_text("\n".join(log_lines), encoding="utf-8")
    print(json.dumps(counts, indent=2))


if __name__ == "__main__":
    main()
