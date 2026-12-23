# Tomato disease browser model

This directory contains the MobileNetV2 ONNX model and its validated safety metadata from
[`rabbive/plant-disease-detection`](https://github.com/rabbive/plant-disease-detection).

- License: MIT (see `LICENSE`)
- Scope: tomato leaves only; 9 disease classes plus healthy
- Reported held-out test accuracy: 91.33% on 2,734 PlantVillage images
- Safety rules: reject non-leaf images, require 90% before saying healthy, and mark results
  below 60% as inconclusive

This model provides general guidance, not a pesticide prescription or a substitute for an
agronomist. Field photos may perform worse than the controlled PlantVillage test images.
