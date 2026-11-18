## What are Adaptive Routing and SHARP?

Two hardware-accelerated capabilities in NVIDIA Quantum InfiniBand switches.

Adaptive Routing (AR) avoids congested links in real time. SHARP offloads collective operations to the switch ASIC.

## Adaptive Routing: Avoiding congestion in real time

![Traffic taking an alternate path around congestion, with SHARP summing data inside the switch](Nvidia_Terminology/adaptive-routing-sharp-AII-T238/adaptive-routing-sharp.svg "Original conceptual diagram based on [NVIDIA UFM Enterprise User Manual](https://docs.nvidia.com/networking/display/ufmenterpriseum); paths and tree structures are illustrative.")

The switch uses per-port queue load to forward packets over less-congested links instead of always using the same path. This spreads traffic across multiple paths and reduces hotspots and queueing delays.

## SHARP: Moving All-Reduce into the switch

Traditional All-Reduce requires multiple rounds of communication among nodes. SHARP lets switches aggregate data directly and then broadcast the result. This can greatly reduce network traffic, in some cases by half, and lower collective-communication latency in large clusters.

Both capabilities must be enabled and configured in the fabric, including the Subnet Manager. Their effectiveness depends on the topology and workload.

## Questions to check your understanding

> **What problem does AR solve, and what problem does SHARP solve?**
>
> AR handles congestion; SHARP handles collective operations. Explain where each one acts in the data path.
