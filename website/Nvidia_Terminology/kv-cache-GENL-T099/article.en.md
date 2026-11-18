## What is KV cache?

It stores the Keys and Values computed for earlier tokens so later generation steps can reuse them.

Prefill processes the input tokens; decode generates subsequent tokens one at a time. Reusing cached historical K/V reduces repeated computation, but consumes memory.

## Cache grows as generation proceeds

![Prefill builds historical K/V; decode reuses the cache and adds K/V for each new token](Nvidia_Terminology/kv-cache-GENL-T099/kv-cache.svg "Original process illustration based on [NVIDIA Inference Optimization](https://developer.nvidia.com/blog/mastering-llm-techniques-inference-optimization/); it shows a conceptual workflow, not a specific engine's memory layout.")

## The trade-off between speed and memory

Longer sequences and larger batches increase KV cache memory requirements. Inference optimization therefore needs to consider not only compute speed, but also the context length and number of requests the system can support.

KV cache and Prefix Caching, which reuses prefixes across requests, are related but distinct concepts.

## Questions to check your understanding

> **What does caching save, and what does it cost?**
>
> Explain why historical K/V is reused and why longer contexts increase memory requirements.
