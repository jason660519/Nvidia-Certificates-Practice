## What is `nvidia-smi`?

A command-line utility installed with the NVIDIA driver for querying and managing GPUs.

It is commonly used to check utilization, memory, temperature, and power. It can also report ECC errors, clocks, MIG configuration, and GPU topology.

## Check GPU status at a glance

![Illustration of fields in nvidia-smi output](Nvidia_Terminology/nvidia-smi-X-091/nvidia-smi.svg "Original screen illustration based on the [NVIDIA DGX H100 User Guide](https://docs.nvidia.com/dgx/dgxh100-user-guide/index.html); values are illustrative, not measurements from a specific system.")

The default output lists each GPU's model, temperature, power, memory usage, utilization, ECC status, and clocks. This makes it easier to spot a GPU fault or uneven load.

## Useful options

- **`nvidia-smi -q`:** Shows detailed information, including ECC error counts, clocks, power limits, and fans.
- **`nvidia-smi topo -m`:** Displays NVLink and PCIe connections among GPUs and the topology distance between GPUs and network adapters.
- **`nvidia-smi -L`:** Lists GPUs and MIG devices so you can confirm whether MIG partitioning is active.

## Use it for troubleshooting

If training or inference stalls, or a multi-GPU system has an uneven load, first check for missing GPUs, exhausted memory, high temperatures, or power limits. Use `topo -m` to confirm that multi-GPU communication follows the expected paths.

## Questions to check your understanding

> **A user reports that a GPU does not seem to be doing any work. Which fields would you check first with `nvidia-smi`?**
>
> Name utilization, memory, and temperature, then explain when `topo -m` is useful.
