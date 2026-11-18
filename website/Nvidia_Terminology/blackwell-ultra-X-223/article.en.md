## What is Blackwell Ultra?

An enhanced generation of the Blackwell platform (B300 and GB300), with about 288 GB of HBM3e per GPU and higher dense FP4 compute than B200.

It retains Blackwell's dual-die design. The key change is bringing more memory and faster low-precision compute into the same package, so a single GPU can hold larger models and longer contexts.

## Dual dies and more memory

![Blackwell Ultra dual-die design and HBM3e configuration](Nvidia_Terminology/blackwell-ultra-X-223/blackwell-ultra.svg "Original structural illustration based on [NVIDIA GB300 NVL72 AI Factory](https://docs.nvidia.com/enterprise-reference-architectures/nvl72-ai-factory/latest/overview.html); capacity and die arrangement are conceptual, not package dimensions.")

Blackwell Ultra connects two dies with a high-speed interconnect and places HBM3e stacks on both sides. With about 288 GB of memory, a GPU can hold a larger model and KV cache, enabling longer contexts or larger batches during inference.

## Why low-precision compute matters

- **FP4 inference:** Higher dense FP4 compute than B200 can further increase low-precision inference throughput.
- **Memory-to-compute balance:** More capacity can let the same model run across fewer GPU partitions, reducing communication and deployment complexity.
- **At the system level:** In rack-scale systems such as GB300 NVL72, Blackwell Ultra GPUs, Grace CPUs, and NVLink switches work together as a rack-scale compute system.

## Questions to check your understanding

> **What are the main changes in Blackwell Ultra compared with B200?**
>
> Explain the changes in memory capacity and FP4 compute, then give an inference scenario that benefits from the larger capacity.
