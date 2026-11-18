## What is Quantum-2?

NVIDIA's NDR 400 Gb/s InfiniBand switch family, including the QM9700.

The QM9700 provides 64 ports through 32 OSFP cages and supports SHARPv3 in-network computing. It is a key component of AI cluster networks.

## Port count and connectors

![OSFP cages and port count on a Quantum-2 QM9700](Nvidia_Terminology/quantum-2-X-042/quantum-2.svg "Original illustration based on the [NVIDIA UFM Enterprise User Manual](https://docs.nvidia.com/networking/display/ufmenterpriseum); cages and port counts are conceptual, not the actual front-panel layout.")

The QM9700 front panel has 32 OSFP cages, each of which can provide two 400 Gb/s ports, for a total of 64 ports. This design provides high port density using fewer physical cages.

## SHARPv3 in-network computing

SHARP offloads aggregation for collective operations such as All-Reduce to the switch ASIC. Data does not have to be sent to one GPU for aggregation and then broadcast back across the network. This can reduce collective-communication latency and host workload. SHARPv3 is the third generation of this mechanism supported by Quantum-2.

## Questions to check your understanding

> **Why does an NDR switch use two ports per cage?**
>
> Explain the benefits for port density and cabling, then describe which step SHARP removes from collective communication.
