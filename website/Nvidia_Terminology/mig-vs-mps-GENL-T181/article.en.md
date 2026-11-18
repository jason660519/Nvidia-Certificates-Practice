## What are MIG and MPS?

Two ways to run multiple workloads on a single GPU.

MIG partitions the GPU in hardware to create isolated instances. MPS lets multiple processes logically share a GPU.

## MIG: Hardware isolation

![MIG creates isolated hardware instances; MPS lets multiple processes share one GPU](Nvidia_Terminology/mig-vs-mps-GENL-T181/mig-vs-mps.svg "Original illustration based on the [NVIDIA MIG User Guide](https://docs.nvidia.com/datacenter/tesla/mig-user-guide/index.html); the number and configuration of instances depend on the GPU model and settings.")

MIG (Multi-Instance GPU) partitions a GPU into as many as seven instances, each with dedicated SMs, HBM, and cache. The instances are isolated from one another, making MIG suitable for multi-tenant environments or workloads that need strict QoS isolation.

## MPS: Logical sharing

MPS (Multi-Process Service) allows multiple CUDA processes to share the same compute engines, reducing the overhead of context switching. It does not provide hardware memory boundaries, so processes can still affect one another.

## When should you use each one?

- Choose **MIG** when hardware-level fault and bandwidth isolation are required.
- Choose **MPS** for lightweight concurrency among processes in the same application.
- They solve different problems. Select one based on isolation requirements and GPU support.

## Questions to check your understanding

> **How do isolation and sharing trade off against each other?**
>
> Give one example where MIG is appropriate and another where MPS is a better fit.
