---
image: /assets/img/og/project-xylemvision.jpg
title: XylemVision
project: XylemVision
order: 5
lede: Measuring root anatomy in peanut from microscope cross-sections, with a data-efficient pipeline that needs only a small amount of labelled data and ships as an open-source web app.
pub_title: "XylemVision: A Knowledge-Distilled Deep Learning Framework for High-Throughput Quantification of Root Anatomy in Peanut"
---

## The problem

Root anatomy traits such as the number and size of xylem vessels and vascular bundles matter for crop improvement. Measuring them from microscope images by hand is slow, and training a standard detector usually needs far more labelled images than a root biology lab has.

## How it works

- **Knowledge distillation.** A DINOv2 foundation model acts as a teacher for compact YOLO and RT-DETR detectors, so they learn well from little labelled data.
- **Detection-guided segmentation.** The detected boxes prompt SAM (Segment Anything) to produce precise masks of each vessel, bundle and the whole root.
- **Traits, not just pictures.** Counts, areas and diameters are computed from the masks and calibrated in µm.

The framework detected accurately, produced precise masks for trait extraction, and transferred well to other species, including soybean.

## The web app

XylemVision is also a Django web app: upload a cross-section and get automatic detection and measurements. You can fix mistakes on an interactive canvas, export the results to Excel, and export corrected masks as new training data. It runs in Docker on GPU or CPU.
