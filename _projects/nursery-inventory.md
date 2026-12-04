---
image: /assets/img/og/project-nursery-inventory.jpg
title: Inventory & quality assessment
project: Inventory QA
order: 2
lede: An end-to-end robot and deep-learning system that counts container nursery stock and grades plant quality from overhead video.
pub_title: "Automated Inventory Management and Quality Assessment of Ornamental Nursery Crops Using End-to-End Deep Learning"
facts:
  - value: "95.6%"
    label: counting accuracy, azalea
  - value: "95.4%"
    label: counting accuracy, 'Sunshine'
  - value: "0.97"
    label: box precision & recall
---

## The problem

Inventory and quality checks drive sales, space planning and production timing in ornamental nurseries. Today they rely on manual counting, which is slow and often inaccurate.

## What we built

- **NurseryBot**, a teleoperated ground vehicle with downward-facing RGB cameras, collects video over the beds.
- **YOLOv11 detection and segmentation** models, trained on a panoramic dataset, find and outline each plant. We also tested cross-species knowledge adaptation so that a model trained on one crop works on another.
- **Image-based quality.** Shape measures from each mask (area, perimeter, eccentricity and circularity) give a consistent, repeatable read on plant quality.

## Results

YOLOv11-m performed best. Its box precision, recall and mAP@50 were 0.971, 0.970 and 0.941 on azalea, and 0.968, 0.966 and 0.915 on Ligustrum 'Sunshine'. Counting accuracy was 95.59% for azalea and 95.37% for 'Sunshine'.

A label-free follow-up, which removes the need for hand annotation, is in preparation. Tracking-based counting continues in [KBTrack]({{ '/research/kbtrack/' | relative_url }}).
