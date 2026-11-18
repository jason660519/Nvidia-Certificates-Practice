## What is HBM?

Stacked DRAM packaged alongside a GPU die, providing bandwidth measured in several terabytes per second.

It stores model weights, activations, and KV cache, making it a key factor in whether a model fits on a GPU and how quickly it runs.

## Why stack memory?

![HBM stacks and a GPU die sharing an interposer](Nvidia_Terminology/hbm-X-018/hbm.svg "Original structural illustration based on the [NVIDIA DGX H100 User Guide](https://docs.nvidia.com/dgx/dgxh100-user-guide/index.html); stack count and arrangement are conceptual, not package dimensions.")

Compute performance has grown faster than the bandwidth of conventional memory. HBM addresses this gap by stacking memory dies close to the GPU and connecting them through an interposer, shortening the distance while increasing bandwidth.

## Consider capacity and bandwidth together

- **Capacity:** Determines whether model weights, cache, and a batch fit in GPU memory.
- **Bandwidth:** Determines how much data can move per unit of time, affecting training and inference throughput.
- **Generation:** HBM2e, HBM3, HBM3e, and other generations differ in capacity and speed. Compare the GPU model and memory generation together.

## Questions to check your understanding

> **How does HBM differ from conventional GPU memory?**
>
> Explain the design goals of stacking and bandwidth, then give an example of a workload limited by GPU memory capacity or bandwidth.
