## What is direct liquid cooling?

Coolant flows through cold plates attached to GPUs and CPUs to carry heat away. A Coolant Distribution Unit (CDU) circulates and distributes the coolant.

High-density racks, such as GB300 NVL72, consume substantial power. Air cooling alone may not be sufficient, so liquid cooling is required.

## How does the cold-plate loop work?

![Rack cold plates connected through a manifold and CDU to the facility water loop](Nvidia_Terminology/liquid-cooling-X-088/liquid-cooling.svg "Original loop illustration based on [NVIDIA DGX SuperPOD Data Center Design](https://docs.nvidia.com/dgx-superpod/design-guides/dgx-superpod-data-center-design-h100/latest/cooling.html); plumbing topology varies by deployment.")

The CDU supplies coolant to a manifold, which distributes it to cold plates in each tray. The coolant absorbs heat from GPUs and CPUs, returns to the CDU, and transfers that heat to the facility water loop.

## Why do high-density racks need liquid cooling?

- Rack power and heat density increase, so air cooling requires more airflow and becomes less efficient.
- Liquids carry much more heat than air, allowing more heat to be removed in the same space.
- Deployment planning must account for the CDU, piping, leak detection, and facility water-loop capacity.

## Questions to check your understanding

> **What additional components does liquid cooling introduce in a data center?**
>
> Trace the loop from cold plates in the tray to the facility water system, and explain the roles of the CDU and manifold.
