## What is InfiniBand?

A networking technology commonly used for GPU communication in AI clusters, known for lossless delivery, low latency, and high bandwidth.

It natively supports RDMA, credit-based flow control, and in-network computing with SHARP. A Subnet Manager, such as OpenSM or UFM, manages the fabric.

## From nodes to the fabric

![GPU nodes connected through HCAs to leaf and spine switches](Nvidia_Terminology/infiniband-X-001/infiniband.svg "Original topology illustration based on the [NVIDIA UFM Enterprise User Manual](https://docs.nvidia.com/networking/display/ufmenterpriseum); it does not show the actual cabling or port count of a specific cluster.")

Each node connects to the fabric through an HCA (Host Channel Adapter). Leaf switches connect to nodes, while spine switches connect the leaf layer, forming a scalable two-tier Clos architecture.

## Why lossless delivery matters

Collective communication such as All-Reduce is sensitive to congestion and packet loss. A retransmission can slow an entire job. InfiniBand uses credit-based flow control to prevent packet drops caused by congestion, and SHARP can offload some collective operations to switches.

Bandwidth and port counts vary by generation, such as NDR and XDR. Compare the generation, port count, and topology rather than relying on a single number.

## Questions to check your understanding

> **How does InfiniBand differ from standard Ethernet?**
>
> Explain its lossless delivery, low latency, and in-network computing, then describe the role of a Subnet Manager.
