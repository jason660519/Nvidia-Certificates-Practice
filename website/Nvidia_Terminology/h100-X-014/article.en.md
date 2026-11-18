## What is H100?

A data center GPU based on the Hopper architecture and a core compute component in DGX H100 and HGX H100 systems.

It features fourth-generation Tensor Cores, an FP8-capable Transformer Engine, 80 GB of HBM3, and fourth-generation NVLink.

## Key components

![Tensor Cores, Transformer Engine, HBM3, and NVLink in H100](Nvidia_Terminology/h100-X-014/h100.svg "Original illustration based on the [NVIDIA DGX H100 User Guide](https://docs.nvidia.com/dgx/dgxh100-user-guide/index.html); it highlights key components, not the physical chip layout.")

- **Tensor Cores:** Accelerate matrix multiply-accumulate operations.
- **Transformer Engine:** Dynamically selects FP8 or higher precision to balance speed and accuracy.
- **HBM3:** 80 GB of high-bandwidth memory.
- **NVLink 4:** Provides 900 GB/s per GPU for high-speed interconnects among eight GPUs on a baseboard.

## How it relates to the system

H100 is a GPU. DGX H100 is a server built with eight H100 GPUs, and a SuperPOD consists of multiple DGX systems. When discussing specifications, distinguish the chip, the server, and the cluster.

## Questions to check your understanding

> **How are H100, HGX H100, and DGX H100 different?**
>
> Explain the system levels they represent and identify the role of NVLink at the baseboard level.
