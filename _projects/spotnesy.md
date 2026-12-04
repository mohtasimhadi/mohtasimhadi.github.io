---
image: /assets/img/og/project-spotnesy.jpg
title: SpotNeSy
project: Peach Spot
order: 4
lede: Estimating bacterial spot severity on whole peach trees from hyperspectral imagery, with a neurosymbolic model grounded in laboratory measurements of diseased leaf tissue.
pub_title: "Estimating Foliar Bacterial Spot Severity in a Peach Orchard from Hyperspectral Imagery with Laboratory-Grounded Neurosymbolic Learning"
facts:
  - value: "0.11–0.13"
    label: mean absolute error (rating units)
  - value: "0.89–0.94"
    label: R² across seasons
  - value: "91%"
    label: exact rating matches
  - value: "~2×"
    label: lower error than the best baseline
---

## The problem

Bacterial spot (*Xanthomonas arboricola* pv. *pruni*) is one of the most damaging diseases of peach. Its severity is still judged by eye, which is slow, subjective and limited to coarse classes. Hyperspectral imaging is objective, but most studies use detached leaves or potted plants under controlled light. In a real orchard, one tree-level rating covers thousands of spectral measurements, and none of them carries its own label.

## How SpotNeSy works

- **Spectra as a graph.** Sampling points fused from neighbouring frames form a spatial graph, and message passing gives each point context from the canopy around it.
- **Knowledge from the lab.** A *tissue head* estimates how likely each point is to be lesion tissue. It is supervised by fuzzy rules calibrated on a laboratory library of healthy and lesioned tissue spectra.
- **From points to a tree.** Those lesion probabilities weight an attention-based multiple-instance aggregation over the whole tree. Temporal attention then combines the imaging dates before the model predicts a severity rating.
- **More supervision for free.** Rule-gated pseudo-labels from unrated guard trees extend the training signal.

{% include compare.html before="/assets/img/projects/spotnesy-rgb.webp" after="/assets/img/projects/spotnesy-attention.webp" before_label="Spectral RGB" after_label="Attention" alt="sampling points from one peach tree" caption="Fused sampling points from one tree, shown in spectral RGB (left) and coloured by the model's attention, low (blue) to high (red). Drag the handle to compare. From Rafi et al. 2026, CC BY 4.0." %}

## Results

Trained and tested on two seasons of a replicated spray-program trial, with cross-season validation in both directions, SpotNeSy reached a mean absolute error of 0.13 and 0.11 rating units (R² 0.89 and 0.94). The baselines (Mamba, 3D-CNN, transformer, random forest and PLS-DA models) ranged from 0.21 to 0.68. SpotNeSy matched the visual rating exactly on 91% of observations and reproduced the ranking of spray programs (Kendall τ of 0.81 and 1.00).
