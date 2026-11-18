## What is GB300 NVL72?

A rack-scale computing platform that integrates GPUs, CPUs, and high-speed interconnects for large AI workloads.

This liquid-cooled system combines 72 Blackwell Ultra GPUs with 36 Grace CPUs. When reading hardware diagrams, distinguish the entire rack from an individual compute tray.

| Specification | Configuration |
| --- | --- |
| GPU | 72 Blackwell Ultra GPUs |
| CPU | 36 Grace CPUs |
| GPU interconnect | NVLink 5 |

## From the system to the compute tray

![Hierarchy of a GB300 NVL72 rack, compute tray, and GPUs](Nvidia_Terminology/gb300-nvl72-X-222/gb300.svg "Original hierarchy diagram based on the NVIDIA reference architecture; it does not show physical placement, cabling, or dimensions.")

The following image shows the logical design of an official compute tray. It presents CPU, GPU, networking, and storage connections together. It describes connectivity, not the physical placement of components on the board.

![NVIDIA logical diagram of a GB300 compute tray showing GPU, CPU, ConnectX-8, DPU, and storage connections](Nvidia_Terminology/gb300-nvl72-X-222/compute-tray-official.png "Official source: [NVIDIA System Hardware & Components](https://docs.nvidia.com/enterprise-reference-architectures/nvl72-ai-factory/latest/components.html). Original diagram for the reference configuration in that document; checked November 18, 2026.")

## Read the diagram at the right level

- **Rack:** The complete rack-scale system.
- **Compute tray:** One compute tray in the reference architecture, with four GPUs and two CPUs.
- **Logical diagram:** Describes connections. For installation or cabling, use the documentation for the specific OEM system.

More detailed content, including a front view of a specific rack and a top view of a tray, should be added with its own source and version information.

## Questions to check your understanding

> **Start with the system, then inspect its components.**
>
> Does a diagram show the rack, a tray, or logical connections between components? What type of interface does each line represent?
>
> This entry does not yet have an exam-subject tag. Add one only after its relationship to the exam objectives and content has been verified.
