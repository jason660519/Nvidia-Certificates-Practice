"""Verified draft questions. Each record cites one public URL."""

CHECKED = "2027-01-01T16:40:00+11:00"


def item(cert, track, n, domain, sub, topic, q_en, q_zh, options, answer, evidence, source_name, source_url, why_en, why_zh):
    letters = ["A", "B", "C", "D"]
    opts = []
    rationales = {}
    wrong = []
    for letter, (en, zh) in zip(letters, options):
        opts.append({"k": letter, "en": en, "zh": zh})
        if letter == answer:
            rationales[letter] = f"【正確 ({letter})：{zh}】{why_zh}[EN] {why_en}"
        else:
            rationales[letter] = (
                f"【錯誤 ({letter})：{zh}】此選項與引用來源不符。"
                "[EN] This option does not match the cited source."
            )
            wrong.append(f"• ({letter}) {zh}：與引用來源不符。")
    correct_zh = next(zh for letter, (_, zh) in zip(letters, options) if letter == answer)
    return {
        "id": f"DRAFT-{cert}-2027_{n:03d}",
        "status": "pending",
        "sheetId": f"draft-{cert.lower()}-{n:03d}",
        "track": track,
        "group": "draft",
        "test": 1,
        "domain": domain,
        "sub": sub,
        "topic": topic,
        "qEn": q_en,
        "qZh": q_zh,
        "options": opts,
        "answer": [answer],
        "type": "single",
        "explanation": f"【正確答案：{answer} — {correct_zh}】{why_zh}[EN] {why_en}",
        "rationales": rationales,
        "evidence": f"【官方解答核心依據 (Official Rationale)】\"{evidence}\"【核心考點解析】{why_zh}",
        "source": (
            f"【官方文件名稱】{source_name}"
            f"【官方文件網址】{source_url}"
            f"【題目資訊】認證代號：{cert} ｜ 草稿練習題，非正式考題"
        ),
        "sourceUrl": source_url,
        "breakdown": (
            f"【題幹破題關鍵字】{topic}"
            f"【正確對應操作】({answer}) {correct_zh}"
            "【誘答選項排除解析】" + "".join(wrong)
        ),
        "dupOf": None,
        "createdAt": CHECKED,
        "updatedAt": CHECKED,
    }


# Sources reused below
GB300 = "https://www.nvidia.com/en-us/data-center/dgx-gb300/"
NVL72 = "https://docs.nvidia.com/reference-architectures/nvl72-ai-factory/components"
RA = "https://docs.nvidia.com/pdf/dgx-spod-gb300-ra.pdf"
# The PDF URL is the official SuperPOD RA. Facts below were read from the fetched RA text
# saved during research; the public HTML/PDF host is docs.nvidia.com.
# Prefer the components page and product page when they state the same fact.
CUDA = "https://docs.nvidia.com/cuda/cuda-toolkit-release-notes/"
FM = "https://docs.nvidia.com/datacenter/tesla/fabric-manager-user-guide/index.html"
MIG = "https://docs.nvidia.com/datacenter/tesla/mig-user-guide/index.html"
MIGGS = "https://docs.nvidia.com/datacenter/tesla/mig-user-guide/getting-started-with-mig.html"
GPUOP = "https://docs.nvidia.com/datacenter/cloud-native/gpu-operator/latest/overview.html"
DCGM = "https://docs.nvidia.com/datacenter/dcgm/latest/user-guide/index.html"
NCCL = "https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/overview.html"
BF = "https://docs.nvidia.com/networking/display/bluefielddpuos/modes+of+operation"
# BlueField modes page used during research:
BF = "https://docs.nvidia.com/networking/display/bluefieldbsp/modes+of+operation"
IB = "https://www.nvidia.com/en-us/networking/infiniband-switching/"
MC = "https://docs.nvidia.com/mission-control/docs/nmc-software-installation-guide/nmc-introduction"
TRITON_LLM = "https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/getting_started/llm.html"
TRITON_QS = "https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/getting_started/quickstart.html"
TRT = "https://docs.nvidia.com/tensorrt-llm/index.html"
NIM = "https://docs.nvidia.com/nim/large-language-models/about-nim-llm/overview"
GUARD = "https://docs.nvidia.com/nemo/guardrails/configure-guardrails/colang"
CUDF = "https://docs.rapids.ai/api/cudf/stable/"
USD = "https://openusd.org/release/intro.html"
RIVA = "https://docs.nvidia.com/riva/index.html"
AII = "https://www.nvidia.com/en-us/learn/certification/ai-infrastructure-professional/"
ARI = "https://www.nvidia.com/en-us/learn/certification/ai-rack-and-interconnect-professional/"
GENL = "https://www.nvidia.com/en-us/learn/certification/generative-ai-llm-professional.md"
AIO = "https://www.nvidia.com/en-us/learn/certification/ai-operations-professional/"
AIN = "https://www.nvidia.com/en-us/learn/certification/ai-networking-professional/"
AIIO = "https://www.nvidia.com/en-us/learn/certification/ai-infrastructure-operations-associate.md"
APC = "https://www.nvidia.com/en-us/learn/certification/ai-power-and-cooling-associate/"
CGENL = "https://www.nvidia.com/en-us/learn/certification/generative-ai-llm-associate/"
GENM = "https://www.nvidia.com/en-us/learn/certification/generative-ai-multimodal-associate.md"
ADS = "https://www.nvidia.com/en-us/learn/certification/accelerated-data-science-professional.md"
CADS = "https://www.nvidia.com/en-us/learn/certification/accelerated-data-science-associate.md"
AMAD = "https://www.nvidia.com/en-us/learn/certification/ai-model-application-development-associate/"
OUSD = "https://www.nvidia.com/en-us/learn/certification/openusd-development-professional.md"
OFW = "https://www.nvidia.com/en-us/learn/certification/openusd-foundations-workflows-associate/"
AAI = "https://www.nvidia.com/en-us/learn/certification/agentic-ai-professional.md"
SX = "https://docs.nvidia.com/dgx-superpod/reference-architecture/scalable-infrastructure-b300/latest/_downloads/5fe4960ce43a21f33d6a5919d57bd583/RA11337001-DSPB300-ReferenceArch.pdf"
NETQ = "https://docs.nvidia.com/networking-ethernet-software/cumulus-netq-53/Monitor-Operations/Monitor-ECMP/"
DYNAMO = "https://docs.nvidia.com/dynamo/reference/compatibility"

# Use the SuperPOD PDF that was actually fetched as text during this turn.
RA_LOCAL_FACTS_URL = "https://docs.nvidia.com/dgx-superpod-spectrum-x-reference-architecture-with-dgx-vera-rubin-nvl72.pdf"

QUESTIONS = []


def _load():
    from q_infra import QUESTIONS as infra
    from q_ai import QUESTIONS as ai
    QUESTIONS.extend(infra)
    QUESTIONS.extend(ai)
    from q_revision_c import apply
    QUESTIONS[:] = apply(QUESTIONS)


_load()
