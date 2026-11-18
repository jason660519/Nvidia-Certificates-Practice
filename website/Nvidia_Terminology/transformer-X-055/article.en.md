## What is a Transformer?

A neural-network architecture behind large language models, built from stacked self-attention and feed-forward blocks.

Each block includes residual connections and normalization. Decoder-only variants generate text one token at a time.

## What is inside a layer?

![A Transformer block with self-attention, Add & Norm, and a feed-forward network](Nvidia_Terminology/transformer-X-055/transformer.svg "Original block illustration based on [NVIDIA RAG Documentation](https://docs.nvidia.com/rag/index.html); positional encoding, multi-head details, and other components are omitted.")

- **Self-attention:** Lets each token combine information from other relevant tokens.
- **Add & Norm:** Uses residual connections and normalization to stabilize training.
- **Feed-forward network (MLP):** Applies a nonlinear transformation at each position.
- This block is repeated for N layers, updating representations before producing the output.

## Why does it work well on GPUs?

Most of the computation consists of matrix multiplication, and training can process many tokens in parallel. This maps well to the massively parallel compute and Tensor Cores in GPUs.

## Questions to check your understanding

> **What does attention do?**
>
> Explain in one sentence how self-attention lets tokens exchange information, then describe the role of residual connections.
