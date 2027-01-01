"""Review revisions: rewrite lookup items, fix AMAD 009, add coverage items."""

from questions_data import item

CUDA_INTRO = "https://docs.nvidia.com/cuda/cuda-programming-guide/01-introduction/introduction.html"
CDU = "https://docs.nvidia.com/base-command-manager/manuals/11/admin-manual.pdf"
GBHW = "https://docs.nvidia.com/dgx/dgxgb200-user-guide/hardware.html"
NVL72 = "https://docs.nvidia.com/reference-architectures/nvl72-ai-factory/components"
VR = "https://www.nvidia.com/en-us/data-center/vera-rubin-nvl72/"
GB300 = "https://www.nvidia.com/en-us/data-center/dgx-gb300/"
CLUSTERKIT = "https://networking-docs.nvidia.com/hpcxum/2.52/clusterkit.md"
GDS = "https://docs.nvidia.com/gpudirect-storage/overview-guide/"
MFT = "https://networking-docs.nvidia.com/mftswum/4.37.0/mlxfwmanager-firmware-update-and-query-tool"
BCM = "https://docs.nvidia.com/base-command-manager/product-manuals/admin/workloadmanagement"
TRIAGE = "https://docs.nvidia.com/deploy/gpu-debug-guidelines/latest/gpu-node-triage.html"
NVUE = "https://docs.nvidia.com/networking-ethernet-software/cumulus-linux-516/System-Configuration/NVIDIA-User-Experience-NVUE/NVUE-CLI/"
WJH = "https://docs.nvidia.com/networking-ethernet-software/cumulus-linux-516/Monitoring-and-Troubleshooting/Network-Troubleshooting/Mellanox-WJH/"
CLRES = "https://docs.nvidia.com/networking-ethernet-software/cumulus-linux-510/Monitoring-and-Troubleshooting/Resource-Diagnostics-Using-cl-resource-query/"
TE = "https://docs.nvidia.com/deeplearning/transformer-engine/examples/attention/attention.html"
TOK = "https://developer.nvidia.com/blog/mastering-llm-techniques-training/"
PROMPT = "https://developer.nvidia.com/blog/selecting-large-language-model-customization-techniques/"
PEFT = "https://docs.nvidia.com/nemo-framework/user-guide/25.11/sft_peft/peft_nemo2.html"
EVAL = "https://docs.nvidia.com/nemo/evaluator/evaluation/scoring"
NIMMET = "https://docs.nvidia.com/nim/large-language-models/reference/logging-and-observability"
RAILS = "https://docs.nvidia.com/nemo/guardrails/about-nemo-guardrails-library/rail-types"
DYNAMO = "https://docs.nvidia.com/dynamo/reference/compatibility"
IB = "https://www.nvidia.com/en-us/networking/infiniband-switching/"
AIN = "https://www.nvidia.com/en-us/learn/certification/ai-networking-professional/"
AIO = "https://www.nvidia.com/en-us/learn/certification/ai-operations-professional/"
ARI = "https://www.nvidia.com/en-us/learn/certification/ai-rack-and-interconnect-professional/"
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
USD = "https://openusd.org/release/intro.html"
CUDF = "https://docs.rapids.ai/api/cudf/stable/"
MC = "https://docs.nvidia.com/mission-control/docs/nmc-software-installation-guide/nmc-introduction"
BF = "https://docs.nvidia.com/networking/display/bluefielddpuos/modes+of+operation"
SX = "https://docs.nvidia.com/dgx-superpod/reference-architecture/scalable-infrastructure-b300/latest/_downloads/5fe4960ce43a21f33d6a5919d57bd583/RA11337001-DSPB300-ReferenceArch.pdf"
NETQ = "https://docs.nvidia.com/networking-ethernet-software/cumulus-netq-53/Monitor-Operations/Monitor-ECMP/"
TRITON_LLM = "https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/getting_started/llm.html"
TRT = "https://docs.nvidia.com/tensorrt-llm/index.html"
NIM = "https://docs.nvidia.com/nim/large-language-models/about-nim-llm/overview"
RIVA = "https://docs.nvidia.com/riva/index.html"
RA = "https://docs.nvidia.com/pdf/dgx-spod-gb300-ra.pdf"


def _rebuild(old, ov):
    cert = old["id"].split("-2027_")[0].removeprefix("DRAFT-")
    n = int(old["id"].rsplit("_", 1)[1])
    return item(
        cert,
        old["track"],
        n,
        ov.get("domain", old["domain"]),
        ov.get("sub", old["sub"]),
        ov.get("topic", old["topic"]),
        ov["qEn"],
        ov["qZh"],
        ov["options"],
        ov["answer"],
        ov["evidence"],
        ov["source"],
        ov["sourceUrl"],
        ov["why_en"],
        ov["why_zh"],
    )


# Full replacements for lookup stems, the failed Dynamo item, and implausible distractors.
OVERRIDES = {}


def o(qid, **kwargs):
    OVERRIDES[qid] = kwargs


# --- NCP-ARI ---
o("DRAFT-NCP-ARI-2027_001",
  qEn="A liquid-cooled GB300 rack is in service. Which CDU readings does Base Command Manager expose for that liquid-cooled system?",
  qZh="一套液冷 GB300 機架已上線。Base Command Manager 為該液冷系統公開哪些 CDU 讀值？",
  options=[("Supply and return temperatures, differential and system pressure, liquid flow rate, and the racks served by each CDU","供回水溫度、差壓與系統壓力、液體流量，以及每台 CDU 服務的機架"),
           ("Only the hostname of the login node","僅登入節點的主機名稱"),
           ("Only GPU SM clock and CUDA occupancy","僅 GPU SM 時脈與 CUDA occupancy"),
           ("Only InfiniBand LID assignments","僅 InfiniBand LID 指派")],
  answer="A",
  evidence="The cduoverview command displays an overview of Cooling Distribution Units (CDUs) for liquid-cooled systems. It shows supply and return temperatures, differential and system pressure, liquid flow rate, and the racks served by each CDU",
  source="NVIDIA Base Command Manager Administrator Manual", sourceUrl=CDU,
  why_en="The BCM manual says cduoverview reports CDU supply and return temperatures, pressure, flow, and served racks.",
  why_zh="BCM 手冊指出 cduoverview 會顯示 CDU 供回水溫度、壓力、流量與所服務機架。")
o("DRAFT-NCP-ARI-2027_002",
  qEn="An installer is cabling the compute fabric of a new AI rack and is asked to use the current InfiniBand copper generation named for that work. Which generation should be deployed?",
  qZh="安裝人員正在為新的 AI 機架佈建計算網路，並被要求使用這項工作所點名的現行 InfiniBand 銅纜世代。應部署哪一個世代？",
  options=[("InfiniBand FDR copper only","僅 InfiniBand FDR 銅纜"),
           ("InfiniBand NDR/XDR copper cables","InfiniBand NDR/XDR 銅纜"),
           ("1 Gb/s RJ45 management copper only","僅 1 Gb/s RJ45 管理銅纜"),
           ("Fibre Channel storage cables only","僅 Fibre Channel 儲存纜線")],
  answer="B",
  evidence="Deploy InfiniBand NDR/XDR copper cables.",
  source="NVIDIA AI Rack and Interconnect Certification Exam", sourceUrl=ARI,
  why_en="NCP-ARI high-density cabling work includes deploying InfiniBand NDR/XDR copper cables.",
  why_zh="NCP-ARI 高密度佈線工作包含部署 InfiniBand NDR/XDR 銅纜。")
o("DRAFT-NCP-ARI-2027_007",
  qEn="A technician must open a powered 120 kW+ AI rack to replace a cable. Which electrical safety controls are required before that work?",
  qZh="技術人員必須打開已上電的 120 kW+ AI 機架以更換纜線。作業前需要哪些電氣安全控制？",
  options=[("Skip lockout/tagout when the rack is liquid cooled","機架為液冷時可省略上鎖掛牌"),
           ("Lockout/tagout and appropriate personal protective equipment","上鎖掛牌與適當的個人防護裝備"),
           ("Disable leak detection and continue without PPE","停用漏液偵測並在沒有 PPE 的情況下繼續"),
           ("Work only from the hot aisle with the bus bar energized and no PPE","在匯流排仍帶電且沒有 PPE 的情況下，僅從熱通道作業")],
  answer="B",
  evidence="Adhere strictly to electrical safety protocols, including lockout/tagout (LOTO) and appropriate personal protective equipment inside demanding 120 kW+ environments.",
  source="NVIDIA AI Rack and Interconnect Certification Exam", sourceUrl=ARI,
  why_en="High-power rack work requires LOTO and appropriate PPE.",
  why_zh="高功率機架作業需要 LOTO 與適當 PPE。")
o("DRAFT-NCP-ARI-2027_008",
  qEn="While dressing high-density InfiniBand and fiber in an AI rack, which routing and bend limits apply?",
  qZh="在 AI 機架中整理高密度 InfiniBand 與光纖時，適用哪些佈線與彎曲限制？",
  options=[("A 50/50 left-right routing strategy and a 30 mm bend radius","50/50 左右分流佈線策略與 30 mm 彎曲半徑"),
           ("A single bundle with no bend-radius limit","單一纜線束且沒有彎曲半徑限制"),
           ("Unlabeled random routing across both aisles","在兩側通道間不標示的任意佈線"),
           ("A 5 mm bend radius on every copper and fiber run","每一段銅纜與光纖都使用 5 mm 彎曲半徑")],
  answer="A",
  evidence="strictly adhering to a 50/50 left-right routing strategy and 30 mm bend radius constraints.",
  source="NVIDIA AI Rack and Interconnect Certification Exam", sourceUrl=ARI,
  why_en="High-density cable installation uses 50/50 left-right routing and a 30 mm bend radius.",
  why_zh="高密度佈線使用 50/50 左右分流與 30 mm 彎曲半徑。")
o("DRAFT-NCP-ARI-2027_009",
  qEn="A transceiver inspection finds both OSFP and QSFP cages on an AI fabric. Which form-factor distinction should the installer be able to make?",
  qZh="收發器檢查發現 AI 網路上同時有 OSFP 與 QSFP 插槽。安裝人員應能做出哪一種外形區分？",
  options=[("Treat OSFP and QSFP as the same cage with no optical difference","把 OSFP 與 QSFP 當成相同插槽，沒有光學差異"),
           ("Distinguish OSFP from QSFP transceiver form factors","區分 OSFP 與 QSFP 收發器外形"),
           ("Replace both form factors with RJ45 copper only","把兩種外形都改成僅 RJ45 銅纜"),
           ("Use only SFP+ modules in every OSFP cage","每個 OSFP 插槽只使用 SFP+ 模組")],
  answer="B",
  evidence="Describe the different transceiver form factors (OSFP vs. QSFP).",
  source="NVIDIA AI Rack and Interconnect Certification Exam", sourceUrl=ARI,
  why_en="Installers are expected to distinguish OSFP and QSFP form factors.",
  why_zh="安裝人員需能區分 OSFP 與 QSFP 外形。")

# --- NCP-AIO ---
o("DRAFT-NCP-AIO-2027_006",
  qEn="During an NCP-AIO hands-on cluster lab, which operational tools should the administrator be able to use from a Linux shell?",
  qZh="在 NCP-AIO 實作叢集實驗中，管理員應能從 Linux shell 使用哪些維運工具？",
  options=[("Only the login node host firewall","僅登入節點的主機防火牆"),
           ("Slurm, Kubernetes, and Base Command Manager","Slurm、Kubernetes 與 Base Command Manager"),
           ("Only a desktop image editor","僅桌面影像編輯器"),
           ("Only an unmanaged consumer switch console","僅未受管的消費級交換器主控台")],
  answer="B",
  evidence="you should be comfortable using a Linux command-line interface operating on live clusters using Slurm, Kubernetes, and Base Command Manager.",
  source="NVIDIA AI Operations Certification Exam", sourceUrl=AIO,
  why_en="The NCP-AIO lab expects Slurm, Kubernetes, and Base Command Manager on live clusters.",
  why_zh="NCP-AIO 實驗要求在實際叢集上使用 Slurm、Kubernetes 與 Base Command Manager。")
o("DRAFT-NCP-AIO-2027_001",
  qEn="Where is NVIDIA Mission Control deployed, and what does the installation guide say about Vera Rubin NVL72?",
  qZh="NVIDIA Mission Control 部署在哪些系統上？安裝指南如何描述 Vera Rubin NVL72？",
  options=[("Only DGX A100 systems, with no Rubin support","僅 DGX A100 系統，不支援 Rubin"),
           ("DGX B200/B300 and GB200/GB300 NVL72, with early access support for Vera Rubin NVL72","DGX B200/B300 與 GB200/GB300 NVL72，並對 Vera Rubin NVL72 提供早期存取支援"),
           ("Only single-GPU workstations","僅單 GPU 工作站"),
           ("Only unmanaged Ethernet access switches","僅未受管的乙太網路存取交換器")],
  answer="B",
  evidence="This installation guide provides step-by-step instructions for deploying and configuring NVIDIA Mission Control software on NVIDIA DGX B200/B300 and GB200/GB300 NVL72 systems, with early access support for Vera Rubin NVL72.",
  source="NVIDIA Mission Control Introduction", sourceUrl=MC,
  why_en="Mission Control installs on DGX B200/B300 and GB200/GB300, with Vera Rubin NVL72 in early access.",
  why_zh="Mission Control 安裝於 DGX B200/B300 與 GB200/GB300，Vera Rubin NVL72 為早期存取。")
o("DRAFT-NCP-AIO-2027_002",
  qEn="An operator needs a browser UI, a command shell, and a programmatic interface on a BCM head node. Which Base Command Manager interfaces provide those?",
  qZh="操作人員需要在 BCM head node 上使用瀏覽器介面、命令 shell 與程式介面。Base Command Manager 提供哪些介面？",
  options=[("Only a serial console with no API","僅序列主控台，沒有 API"),
           ("GUI (Base Command View), CLI (CMSH), and API interfaces","GUI（Base Command View）、CLI（CMSH）與 API 介面"),
           ("Only a local image viewer","僅本機影像檢視器"),
           ("Only OpenUSD usdview","僅 OpenUSD usdview")],
  answer="B",
  evidence="GUI (Base Command View), CLI (CMSH), and API interfaces",
  source="NVIDIA Mission Control Introduction", sourceUrl=MC,
  why_en="BCM head nodes expose Base Command View, CMSH, and API interfaces.",
  why_zh="BCM head node 提供 Base Command View、CMSH 與 API。")
o("DRAFT-NCP-AIO-2027_004",
  qEn="A GPU must be placed into MIG mode before creating instances. Which command form does the MIG getting-started guide show?",
  qZh="在建立執行個體之前，必須先讓 GPU 進入 MIG 模式。MIG 入門指南顯示哪一種指令形式？",
  options=[("nvidia-smi -i <GPU IDs> -mig 1","nvidia-smi -i <GPU IDs> -mig 1"),
           ("kubectl drain --all","kubectl drain --all"),
           ("ibstat - mig","ibstat - mig"),
           ("curl localhost:8000/v2/health/ready","curl localhost:8000/v2/health/ready")],
  answer="A",
  evidence="nvidia-smi -i <GPU IDs> -mig 1",
  source="Getting Started with MIG", sourceUrl="https://docs.nvidia.com/datacenter/tesla/mig-user-guide/getting-started-with-mig.html",
  why_en="The MIG guide enables MIG mode with nvidia-smi -i <GPU IDs> -mig 1.",
  why_zh="MIG 指南以 nvidia-smi -i <GPU IDs> -mig 1 啟用 MIG 模式。")
o("DRAFT-NCP-AIO-2027_005",
  qEn="On a Linux NVSwitch node, how is the Fabric Manager daemon registered?",
  qZh="在 Linux NVSwitch 節點上，Fabric Manager 守護行程如何註冊？",
  options=[("As a user-space cron job with no service name","作為沒有服務名稱的使用者 cron 工作"),
           ("As a standalone executable registered as the nvidia-fabricmanager system service","作為獨立執行檔，並註冊為 nvidia-fabricmanager 系統服務"),
           ("Only as a TensorRT plugin library","僅作為 TensorRT 外掛函式庫"),
           ("As an OpenUSD plugin","作為 OpenUSD 外掛")],
  answer="B",
  evidence="The FM installation package installs the required core components and registers the daemon as the nvidia-fabricmanager system service.",
  source="NVIDIA Fabric Manager User Guide", sourceUrl="https://docs.nvidia.com/datacenter/tesla/fabric-manager-user-guide/index.html",
  why_en="Fabric Manager runs as the nvidia-fabricmanager service.",
  why_zh="Fabric Manager 以 nvidia-fabricmanager 服務執行。")
o("DRAFT-NCP-AIO-2027_007",
  qEn="On Mission Control user Kubernetes nodes for B200/B300, which GPU software service is listed with DRA and Network Operator?",
  qZh="在 B200/B300 的 Mission Control 使用者 Kubernetes 節點上，與 DRA 及 Network Operator 一起列出的 GPU 軟體服務是哪一項？",
  options=[("GPU Operator","GPU Operator"),
           ("OpenUSD Hydra","OpenUSD Hydra"),
           ("Riva speech synthesis only","僅 Riva 語音合成"),
           ("A desktop display compositor","桌面顯示合成器")],
  answer="A",
  evidence="Common Kubernetes services, including GPU Operator, DRA, and Network Operator",
  source="NVIDIA Mission Control Introduction", sourceUrl=MC,
  why_en="User Kubernetes nodes list GPU Operator with DRA and Network Operator.",
  why_zh="使用者 Kubernetes 節點列出 GPU Operator，以及 DRA 與 Network Operator。")

# --- NCP-AIN ---
o("DRAFT-NCP-AIN-2027_003",
  qEn="A fabric still has Quantum-2 NDR leaf switches and is adding Quantum-X800 XDR spines. Which switch does NVIDIA recommend to bridge those two generations?",
  qZh="網路仍有 Quantum-2 NDR leaf 交換器，並正在加入 Quantum-X800 XDR spine。NVIDIA 建議用哪一台交換器橋接這兩個世代？",
  options=[("Q3200","Q3200"),
           ("An unmanaged 1 Gb/s access switch","未受管的 1 Gb/s 存取交換器"),
           ("A BlueField-2 BMC used as the only fabric switch","把 BlueField-2 BMC 當成唯一的網路交換器"),
           ("A Quantum-2 switch with no speed conversion","沒有速率轉換的 Quantum-2 交換器")],
  answer="A",
  evidence="NVIDIA recommends the Q3200, a multi-speed switch purpose-built to bridge these two generations.",
  source="NVIDIA Quantum InfiniBand Switches FAQ", sourceUrl=IB,
  why_en="The Q3200 bridges Quantum-X800 XDR and Quantum-2 NDR.",
  why_zh="Q3200 用來橋接 Quantum-X800 XDR 與 Quantum-2 NDR。")
o("DRAFT-NCP-AIN-2027_004",
  qEn="In the DGX B300 SuperPOD Spectrum-X design, which switch and NIC are tightly coupled?",
  qZh="在 DGX B300 SuperPOD Spectrum-X 設計中，哪一種交換器與 NIC 被緊密結合？",
  options=[("A 1 Gb/s management switch and a host BMC port","1 Gb/s 管理交換器與主機 BMC 埠"),
           ("NVIDIA Spectrum-4 Ethernet switch and NVIDIA ConnectX-8 Smart NIC","NVIDIA Spectrum-4 乙太網路交換器與 NVIDIA ConnectX-8 Smart NIC"),
           ("Quantum-2 and ConnectX-5 only","僅 Quantum-2 與 ConnectX-5"),
           ("An out-of-band serial console and a BlueField BMC","頻外序列主控台與 BlueField BMC")],
  answer="B",
  evidence="Spectrum-X is built on network innovations powered by the tight coupling of the NVIDIA Spectrum-4 Ethernet switch and NVIDIA ConnectX-8 Smart NIC.",
  source="NVIDIA SuperPOD DGX B300 Spectrum-4 Reference Architecture", sourceUrl=SX,
  why_en="Spectrum-X tightly couples Spectrum-4 and ConnectX-8.",
  why_zh="Spectrum-X 緊密結合 Spectrum-4 與 ConnectX-8。")
o("DRAFT-NCP-AIN-2027_005",
  qEn="On a Spectrum-X compute fabric, which NVIDIA tool provides real-time telemetry and monitoring?",
  qZh="在 Spectrum-X 計算網路上，哪一套 NVIDIA 工具提供即時遙測與監控？",
  options=[("TensorRT-LLM engine builder","TensorRT-LLM engine 建置工具"),
           ("NVIDIA NetQ","NVIDIA NetQ"),
           ("The GPU driver installer only","僅 GPU 驅動安裝程式"),
           ("The CUDA toolkit installer","CUDA toolkit 安裝程式")],
  answer="B",
  evidence="NVIDIA NetQ delivers real-time network telemetry and monitoring for Spectrum-X",
  source="NVIDIA SuperPOD DGX B300 Spectrum-4 Reference Architecture", sourceUrl=SX,
  why_en="NetQ provides real-time telemetry and monitoring for Spectrum-X.",
  why_zh="NetQ 為 Spectrum-X 提供即時遙測與監控。")
o("DRAFT-NCP-AIN-2027_006",
  qEn="NetQ is not showing Spectrum adaptive-routing data. Which RoCE mode must be enabled for that display?",
  qZh="NetQ 沒有顯示 Spectrum 自適應路由資料。要顯示該資料必須啟用哪一種 RoCE 模式？",
  options=[("RoCE lossy mode only","僅 RoCE lossy 模式"),
           ("RoCE lossless mode","RoCE lossless 模式"),
           ("Best-effort Ethernet with PFC disabled and no RoCE","停用 PFC 且不使用 RoCE 的 best-effort 乙太網路"),
           ("Fibre Channel over the same ports","在相同連接埠上使用 Fibre Channel")],
  answer="B",
  evidence="RoCE lossless mode must be enabled to display adaptive routing data.",
  source="Cumulus NetQ Adaptive Routing", sourceUrl=NETQ,
  why_en="Adaptive routing data is displayed only when RoCE lossless mode is enabled.",
  why_zh="只有啟用 RoCE lossless 模式時才會顯示自適應路由資料。")
o("DRAFT-NCP-AIN-2027_007",
  qEn="A training job is spending time in AllReduce. What does NVIDIA SHARP do with that collective?",
  qZh="訓練工作在 AllReduce 上耗時。NVIDIA SHARP 如何處理這個集合運算？",
  options=[("It disables GPU communication until the job ends","在工作結束前停用 GPU 通訊"),
           ("It offloads collective operations like AllReduce directly onto the switches","將 AllReduce 等集合運算直接卸載到交換器上執行"),
           ("It converts the InfiniBand fabric to a management VLAN","把 InfiniBand 網路轉成管理 VLAN"),
           ("It only writes cable labels for the AllReduce path","只為 AllReduce 路徑寫入纜線標籤")],
  answer="B",
  evidence="The key capability is NVIDIA SHARP, which offloads collective operations like AllReduce directly onto the switches.",
  source="NVIDIA Quantum InfiniBand Switches FAQ", sourceUrl=IB,
  why_en="SHARP offloads collectives such as AllReduce onto the switches.",
  why_zh="SHARP 將 AllReduce 等集合運算卸載到交換器上執行。")
o("DRAFT-NCP-AIN-2027_008",
  qEn="A Kubernetes GPU cluster needs RDMA and InfiniBand devices exposed to pods. Which NVIDIA component should be deployed for that?",
  qZh="Kubernetes GPU 叢集需要把 RDMA 與 InfiniBand 裝置提供給 pod。應部署哪一個 NVIDIA 元件？",
  options=[("NVIDIA Network Operator","NVIDIA Network Operator"),
           ("The GPU device plugin alone, with no network device plugin","僅 GPU device plugin，不安裝網路 device plugin"),
           ("The Kubernetes dashboard alone, with no network device plugin","只有 Kubernetes dashboard，沒有網路 device plugin"),
           ("Only the desktop display driver","僅桌面顯示驅動")],
  answer="A",
  evidence="Deploy the NVIDIA Network Operator to manage RDMA interfaces and InfiniBand networks within Kubernetes clusters.",
  source="NVIDIA AI Networking Certification Exam", sourceUrl=AIN,
  why_en="Network Operator manages RDMA interfaces and InfiniBand networks in Kubernetes.",
  why_zh="Network Operator 管理 Kubernetes 中的 RDMA 介面與 InfiniBand 網路。")
o("DRAFT-NCP-AIN-2027_009",
  qEn="Two tenants share one InfiniBand fabric and must not see each other's traffic. Which fabric partition setting enforces that isolation?",
  qZh="兩個租戶共用同一個 InfiniBand 網路，且不可看到對方流量。哪一項網路分割設定可強制這種隔離？",
  options=[("Partition keys (PKeys)","分割區金鑰（PKeys）"),
           ("Disabling the subnet manager permanently","永久停用子網管理器"),
           ("Using one shared default partition for every tenant","所有租戶共用一個預設分割區"),
           ("Replacing the subnet manager with unmanaged switches","以未受管交換器取代子網管理器")],
  answer="A",
  evidence="Configure partition keys (PKeys) to ensure secure multi-tenancy in InfiniBand networks.",
  source="NVIDIA AI Networking Certification Exam", sourceUrl=AIN,
  why_en="PKeys provide secure multi-tenancy on InfiniBand.",
  why_zh="PKey 用於 InfiniBand 的安全多租戶。")

# --- NCA-AIIO ---
o("DRAFT-NCA-AIIO-2027_001",
  qEn="A workload is a long serial control loop with little parallelism. Another workload launches thousands of similar threads. According to the CUDA programming guide, which processor is designed for which case?",
  qZh="一個工作是平行度很低的長序列控制迴圈。另一個工作會啟動數千個相似執行緒。根據 CUDA 程式設計指南，哪一種處理器適合哪一種情況？",
  options=[("A CPU is designed for fast serial threads; a GPU is designed to run thousands of threads in parallel","CPU 為快速序列執行緒而設計；GPU 則設計來平行執行數千個執行緒"),
           ("A CPU and a GPU are designed for the same serial-only execution","CPU 與 GPU 都只為相同的序列執行而設計"),
           ("A GPU can execute only one thread, and a CPU executes thousands of threads","GPU 只能執行一個執行緒，CPU 則執行數千個執行緒"),
           ("Neither processor executes more than one thread","兩種處理器都不會執行一個以上的執行緒")],
  answer="A",
  evidence="While a CPU is designed to excel at executing a serial sequence of operations (called a thread) as fast as possible and can execute a few tens of these threads in parallel, a GPU is designed to excel at executing thousands of threads in parallel",
  source="CUDA Programming Guide Introduction", sourceUrl=CUDA_INTRO,
  why_en="The CUDA guide contrasts CPU serial execution with GPU execution of thousands of parallel threads.",
  why_zh="CUDA 指南對照 CPU 的序列執行與 GPU 平行執行數千個執行緒。")
o("DRAFT-NCA-AIIO-2027_002",
  qEn="On a GB300 NVL72 compute tray, which traffic does the BlueField-3 DPU handle, and which adapter handles GPU-to-GPU traffic?",
  qZh="在 GB300 NVL72 計算托盤上，BlueField-3 DPU 處理哪一種流量？哪一種介面卡處理 GPU 之間的流量？",
  options=[("BlueField-3 handles north/south traffic; ConnectX-8 handles east/west GPU traffic","BlueField-3 處理南北向流量；ConnectX-8 處理東西向 GPU 流量"),
           ("BlueField-3 replaces every GPU and carries no network traffic","BlueField-3 取代每顆 GPU，且不承載網路流量"),
           ("ConnectX-8 is used only for BMC management, and BlueField-3 is unused","ConnectX-8 只用於 BMC 管理，BlueField-3 不使用"),
           ("Both adapters are used only as display outputs","兩種介面卡都只作為顯示輸出")],
  answer="A",
  evidence="Each tray within the GB300 NVL72 rack has one dual-port NVIDIA BlueField-3 B3240 DPUs for North/South traffic. Each tray within the GB300 NVL72 rack has four dual-port ConnectX-8 SuperNICs for GPU to GPU (East/West) traffic.",
  source="NVIDIA GB300 NVL72 System Hardware and Components", sourceUrl=NVL72,
  why_en="On GB300 NVL72, BlueField-3 is the north/south DPU and ConnectX-8 is the east/west compute NIC.",
  why_zh="在 GB300 NVL72 上，BlueField-3 是南北向 DPU，ConnectX-8 是東西向計算 NIC。")
o("DRAFT-NCA-AIIO-2027_003",
  qEn="What form factor does NVIDIA publish for DGX GB300?",
  qZh="NVIDIA 為 DGX GB300 公布的外形是什麼？",
  options=[("A single desktop workstation GPU","單一桌上型工作站 GPU"),
           ("A rack-scale, liquid-cooled system that uses NVIDIA MGX racks","採用 NVIDIA MGX 機架的機架級液冷系統"),
           ("A dual-slot PCIe GPU in one air-cooled server","單一氣冷伺服器中的雙槽 PCIe GPU"),
           ("An air-cooled 1U server with no rack manifold","沒有機架歧管的氣冷 1U 伺服器")],
  answer="B",
  evidence="DGX GB300 is a rack-scale, liquid-cooled system designed to fit into modern data centers using NVIDIA MGX racks.",
  source="NVIDIA DGX GB300", sourceUrl=GB300,
  why_en="DGX GB300 is a rack-scale liquid-cooled MGX system.",
  why_zh="DGX GB300 是採用 MGX 機架的機架級液冷系統。")
o("DRAFT-NCA-AIIO-2027_004",
  qEn="Which software manages DGX GB300 SuperPOD deployments, according to the GB300 SuperPOD reference architecture?",
  qZh="根據 GB300 SuperPOD 參考架構，哪一套軟體管理 DGX GB300 SuperPOD 部署？",
  options=[("NVIDIA Mission Control","NVIDIA Mission Control"),
           ("A local text editor used only for node hostnames","僅用於節點主機名稱的本機文字編輯器"),
           ("An unmanaged rack PDU web page only","僅未受管的機架 PDU 網頁"),
           ("The GPU display driver with no cluster manager","沒有叢集管理器的 GPU 顯示驅動")],
  answer="A",
  evidence="NVIDIA Mission Control software is used to manage all DGX GB300 SuperPOD deployments.",
  source="NVIDIA DGX SuperPOD Reference Architecture Featuring DGX GB300", sourceUrl=RA,
  why_en="Mission Control manages DGX GB300 SuperPOD deployments.",
  why_zh="Mission Control 管理 DGX GB300 SuperPOD 部署。")
o("DRAFT-NCA-AIIO-2027_007",
  qEn="A cluster trains a model overnight and later serves online requests with a tight latency budget. Which architecture comparison does that planning require?",
  qZh="叢集在夜間訓練模型，之後以嚴格延遲預算提供線上請求。這種規劃需要哪一種架構比較？",
  options=[("Training and inference architecture requirements and considerations","訓練與推論的架構需求與考量"),
           ("Only the training job, because inference uses the same batch size and latency target","只考慮訓練工作，因為推論使用相同的批次大小與延遲目標"),
           ("Only the inference service, because training never needs a network fabric","只考慮推論服務，因為訓練從不需要網路"),
           ("Only the rack elevation drawing","只考慮機架立面圖")],
  answer="A",
  evidence="Compare and contrast training and inference architecture requirements and considerations.",
  source="NVIDIA AI Infrastructure and Operations Associate Exam", sourceUrl=AIIO,
  why_en="Training and inference have different architecture requirements, and the NCA-AIIO blueprint asks candidates to compare them.",
  why_zh="訓練與推論的架構需求不同，NCA-AIIO 藍圖要求比較兩者。")
o("DRAFT-NCA-AIIO-2027_009",
  qEn="An operations team is defining GPU health dashboards. Which monitoring concern is part of NCA-AIIO operations practice?",
  qZh="維運團隊正在定義 GPU 健康儀表板。哪一項監控重點屬於 NCA-AIIO 維運實務？",
  options=[("The key measures and criteria used to monitor GPUs","用來監控 GPU 的關鍵衡量項目與準則"),
           ("Only the color of the rack doors","只看機架門顏色"),
           ("Only the container runtime version","只看容器執行環境版本"),
           ("Disabling telemetry after the first job","第一個工作結束後停用遙測")],
  answer="A",
  evidence="Articulate the key measures and criteria related to monitoring GPUs.",
  source="NVIDIA AI Infrastructure and Operations Associate Exam", sourceUrl=AIIO,
  why_en="GPU monitoring measures and criteria are an NCA-AIIO operations topic.",
  why_zh="GPU 監控的衡量項目與準則是 NCA-AIIO 維運主題。")
o("DRAFT-NCA-AIIO-2027_010",
  qEn="Which network adapters are listed for one DGX GB300 system?",
  qZh="一套 DGX GB300 系統列出哪些網路介面卡？",
  options=[("72 ConnectX-8 VPI adapters and 18 dual-port BlueField-3 VPI adapters","72 個 ConnectX-8 VPI 介面卡與 18 個雙埠 BlueField-3 VPI 介面卡"),
           ("Only 1 Gb/s BMC management ports and no compute NICs","僅 1 Gb/s BMC 管理埠，沒有計算 NIC"),
           ("Only ConnectX-5 adapters at 100 Gb/s","僅 100 Gb/s 的 ConnectX-5 介面卡"),
           ("Only Fibre Channel HBAs","僅 Fibre Channel HBA")],
  answer="A",
  evidence="72x OSFP single-port NVIDIA ConnectX-8 VPI with 800 Gb/s NVIDIA InfiniBand. 18x dual-port NVIDIA BlueField-3 VPI",
  source="NVIDIA DGX GB300", sourceUrl=GB300,
  why_en="DGX GB300 lists 72 ConnectX-8 adapters and 18 BlueField-3 adapters.",
  why_zh="DGX GB300 列出 72 個 ConnectX-8 與 18 個 BlueField-3 介面卡。")

# Continue in apply(): remaining overrides are added by _more()
print("partial revision module loaded", len(OVERRIDES))
