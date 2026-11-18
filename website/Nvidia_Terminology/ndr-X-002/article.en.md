## What is NDR?

One InfiniBand speed generation, delivering 400 Gb/s per port. HDR provides 200 Gb/s, while XDR provides 800 Gb/s.

NDR is commonly found in Quantum-2 switches and ConnectX-7 adapters and uses OSFP connectors. When selecting equipment or troubleshooting, the generation and connector type must match.

## Bandwidth by generation

![Per-port bandwidth comparison for InfiniBand HDR, NDR, and XDR](Nvidia_Terminology/ndr-X-002/ndr.svg "Original illustration based on the [NVIDIA UFM Enterprise User Manual](https://docs.nvidia.com/networking/display/ufmenterpriseum); rates are per-port generation values, not cable-length or signal specifications.")

Switches, adapters, and cables in a fabric must support compatible generations to operate at the intended rate. When generations are mixed, the link typically negotiates to the lower supported rate.

## Matching switches, adapters, and connectors

- **Switches:** NDR is associated with the Quantum-2 series, such as QM9700.
- **Adapters:** NDR is commonly used with ConnectX-7; newer platforms may use later generations.
- **Connectors:** NDR ports commonly use OSFP. Confirm that both the connector and supported rate match when planning cabling.

## Questions to check your understanding

> **How would you explain the difference among NDR, HDR, and XDR in one sentence?**
>
> Compare their per-port bandwidth and name one compatibility issue that is easy to overlook when planning a network.
