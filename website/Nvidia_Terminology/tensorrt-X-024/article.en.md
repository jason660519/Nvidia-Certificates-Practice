## What is TensorRT?

An SDK that compiles trained models into optimized inference engines.

It uses layer fusion, kernel auto-tuning, and reduced precision (FP16, INT8, or FP8) to lower latency and increase throughput. TensorRT-LLM is an extension for large language models.

## From a model to an engine

![A model is built into an engine, then the runtime executes it on a GPU](Nvidia_Terminology/tensorrt-X-024/tensorrt.svg "Original workflow illustration based on [NVIDIA TensorRT-LLM](https://nvidia.github.io/TensorRT-LLM/); it does not represent the build workflow for a specific model.")

The builder takes a model and searches for optimized kernel combinations on the target GPU, producing a serializable engine, also called a plan. During deployment, the runtime loads the engine and runs inference.

## Precision and trade-offs

- Lower precision can improve throughput but may affect accuracy. Validate it with a representative dataset.
- Engines depend on the GPU architecture and TensorRT version; changing GPUs or upgrading often requires rebuilding the engine.
- Dynamic shapes, batch size, and available memory affect which optimizations can be used.

## Questions to check your understanding

> **Why compile a model before running inference?**
>
> Explain what the builder optimizes and why changing the GPU or software version often means rebuilding the engine.
