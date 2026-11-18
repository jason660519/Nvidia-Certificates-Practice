## What is Prefix Caching?

It hashes and retains KV cache blocks computed for a shared system prompt or long document prefix, then reuses them across requests.

Subsequent requests can skip prefill computation for the shared prefix, reducing time to first token (TTFT).

## Reuse shared prefixes instead of recomputing them

![Multiple requests reusing KV cache blocks from a shared prefix](Nvidia_Terminology/prefix-caching-GENL-T168/prefix-caching.svg "Original mechanism illustration based on [NVIDIA TensorRT-LLM](https://nvidia.github.io/TensorRT-LLM/); blocks and flow are conceptual, not implementation details.")

During autoregressive inference, the prefill phase computes a Key and Value for each input token. When multiple requests share a prefix, such as a system prompt, rules, or a long document, those computations are identical. Prefix Caching uses hashes to identify matching prefix blocks and keep them in memory, allowing later requests to reuse them and compute only the new content.

## Where does it help most?

- **Multi-turn conversations:** Each turn repeats the same system prompt and history, so prefix reuse can avoid substantial repeated computation.
- **Shared long system prompts:** The benefit is greatest when all requests use the same lengthy instructions or rules.
- **With PagedAttention:** KV cache is managed in blocks, making block-level reuse and sharing practical.

## How does it relate to KV cache?

Prefix Caching is a cross-request reuse strategy built on KV cache. KV cache avoids recomputing earlier tokens during later steps of the same generation; Prefix Caching avoids recomputing an identical input prefix across different requests. Both save time by retaining computed Keys and Values.

## Questions to check your understanding

> **Which part of inference does Prefix Caching save?**
>
> Explain the prefill and decode phases, then give an example of a service that benefits from prefix reuse.
