## What are BlueField DPU and DOCA?

BlueField is a data-center-on-a-chip that combines ConnectX networking, dedicated Arm cores, and hardware acceleration engines. DOCA is the software framework that runs on it.

With DOCA, virtual networking, NVMe-oF storage, zero-trust security isolation, and bare-metal provisioning can be offloaded from the host CPU to the DPU.

## Networking, CPU, and accelerators on one chip

![ConnectX networking, Arm cores, accelerators, and DOCA services in a BlueField DPU](Nvidia_Terminology/bluefield-dpu-doca-AII-T212/bluefield-dpu-doca.svg "Original block diagram based on [NVIDIA DOCA SDK](https://docs.nvidia.com/doca/sdk/index.html); blocks are conceptual, not the physical chip layout.")

One side of a DPU provides high-speed ConnectX networking; the other combines independent Arm compute with hardware accelerators. This lets the DPU run an operating system and services alongside the host, creating a parallel infrastructure layer without consuming host CPU cycles.

## Which workloads can be offloaded?

- **Software-defined networking:** The DPU handles virtual switching, overlays, and tenant networks.
- **Storage:** Distributed storage protocols such as NVMe-oF run on the DPU, reducing host overhead.
- **Security:** Encryption, zero-trust isolation, and tenant boundaries can use DPU hardware acceleration.
- **Provisioning:** Services on the DPU can configure networking and boot for bare-metal systems.

## Operational considerations

DPU firmware and system state are commonly updated with a BFB (BlueField Bundle) image and managed through tools such as `bfrec` or a Redfish interface. Before upgrading, check compatibility with the host driver and DOCA versions.

## Questions to check your understanding

> **What is the biggest difference between a DPU and a standard network adapter?**
>
> Explain how dedicated Arm cores and accelerators let a DPU offload networking, storage, and security, then name a service that could run on it.
