## What is ConnectX-8?

The eighth-generation ConnectX SuperNIC provides 800 Gb/s per GPU in GB300 NVL72.

It supports both InfiniBand and Ethernet with RDMA, and offers twice the bandwidth of ConnectX-7.

## The role of a SuperNIC

![A GPU connected through a ConnectX-8 SuperNIC to InfiniBand and Ethernet networks](Nvidia_Terminology/connectx-8-X-224/connectx-8.svg "Original illustration based on [NVIDIA GB300 NVL72 AI Factory](https://docs.nvidia.com/enterprise-reference-architectures/nvl72-ai-factory/latest/overview.html); the rate is specific to this reference architecture, not a universal specification.")

GPU traffic can bypass the host CPU: the SuperNIC sends it directly to the fabric using RDMA. Each compute tray in GB300 NVL72 has multiple ConnectX-8 adapters connected to separate network rails.

## Generations and bandwidth

- **ConnectX-7:** 400 Gb/s per GPU.
- **ConnectX-8:** 800 Gb/s per GPU.
- Rates and port counts vary by generation and system configuration. Compare them against the relevant official reference architecture.

## Questions to check your understanding

> **Why must network bandwidth keep pace with GPU performance?**
>
> Explain what happens when the network cannot keep up with faster GPUs, and identify where the SuperNIC sits in the data path.
