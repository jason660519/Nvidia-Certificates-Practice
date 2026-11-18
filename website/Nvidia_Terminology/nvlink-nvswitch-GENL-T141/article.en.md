## What are NVLink and NVSwitch?

Interconnect and switching technologies that let multiple GPUs exchange data at high speed.

NVLink is NVIDIA's high-speed GPU interconnect. NVSwitch chips connect multiple NVLinks to create a communication fabric for multiple GPUs.

## From links to a switched fabric

![Four conceptual GPUs connected through an NVSwitch fabric](Nvidia_Terminology/nvlink-nvswitch-GENL-T141/nvlink.svg "Original conceptual illustration based on [NVIDIA NVLink information](https://www.nvidia.com/en-us/data-center/nvlink/). Lines do not indicate the actual number of links and are not a cabling diagram for a specific system.")

## Why distinguish NVLink generations?

Link speed, scale, and configuration vary by generation and platform. When reading specifications, check the NVLink generation and GPU model, and whether a figure refers to one GPU or the entire system.

GB300 NVL72 and other platforms described on NVIDIA's current pages do not necessarily share the same specifications.

## Questions to check your understanding

> **What does NVLink do, and what does NVSwitch do?**
>
> Explain their roles as an interconnect and a switched fabric, then describe why bandwidth figures from one generation should not be treated as universal.
