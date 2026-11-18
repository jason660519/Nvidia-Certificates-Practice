## What is CUDA?

NVIDIA's platform and programming model for parallel computing on GPUs.

It includes language extensions, libraries, and a toolchain. The CUDA Toolkit version used by an application must be supported by the installed NVIDIA driver.

## Drivers, the Toolkit, and the runtime

![The software stack from an application to the GPU](Nvidia_Terminology/cuda-X-021/cuda.svg "Original stack diagram based on [NVIDIA CUDA Toolkit Documentation](https://docs.nvidia.com/cuda/); it shows the layers, not a complete list of components.")

An application calls the CUDA runtime and libraries. The runtime communicates through the CUDA Driver API (`libcuda`) with the kernel-mode driver, which then operates the GPU.

## What to know about version compatibility

- The driver must meet or exceed the minimum version required by the Toolkit.
- CUDA compatibility mechanisms can let a newer driver run applications built with an older Toolkit; the reverse is not generally true.
- Container images commonly include the application and CUDA Toolkit, but not the host's kernel driver. Check the full compatibility stack when upgrading.

## Questions to check your understanding

> **What roles do the Toolkit and driver play?**
>
> Explain how they differ between user space and kernel space, and why you should check compatibility before upgrading either one.
