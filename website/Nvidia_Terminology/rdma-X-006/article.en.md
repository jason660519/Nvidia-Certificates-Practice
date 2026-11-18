## What is RDMA?

Remote Direct Memory Access lets one machine read or write another machine's memory directly through a network adapter, bypassing the remote CPU and operating-system kernel.

RDMA provides low latency and high throughput. InfiniBand and RoCE both carry RDMA traffic, making it a foundation for collective communication in AI clusters.

## A data path that bypasses the kernel

![Network adapters directly accessing memory on two hosts](Nvidia_Terminology/rdma-X-006/rdma.svg "Original data-path illustration based on the [NVIDIA UFM Enterprise User Manual](https://docs.nvidia.com/networking/display/ufmenterpriseum); protocol details and queue-pair setup are omitted.")

Traditional network I/O passes through the kernel and may involve multiple memory copies. RDMA lets the network adapter exchange data directly with application memory or GPU memory, avoiding that overhead. With GPUDirect RDMA, an adapter can access GPU memory directly without first copying data to host memory.

## Related but distinct concepts

- **RoCE:** Carries RDMA over Ethernet.
- **GPUDirect RDMA:** Lets a network adapter access GPU memory directly.
- **SHARP:** Performs some collective operations in the switch to reduce data movement.

## Questions to check your understanding

> **Which steps does RDMA eliminate?**
>
> Compare it with a conventional network path, explain the benefits of bypassing the kernel and reducing memory copies, and describe why this matters for distributed training.
