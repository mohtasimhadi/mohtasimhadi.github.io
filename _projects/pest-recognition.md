---
image: /assets/img/og/project-pest-recognition.jpg
title: Recognizing crop pests
project: Pest ID
order: 8
lede: Where my research started. A critical look at why deep learning struggles to classify crop pests in the wild, and a B.Sc. thesis on doing it better.
pub_title: "A Critical Analysis of Deep Learning Applications in Crop Pest Classification: Promising Pathways and Limitations"
extra_links:
  - label: B.Sc. thesis (PDF)
    url: https://github.com/mohtasimhadi/An-Efficient-Deep-Learning-Based-Approach-for-Recognizing-Agricultural-Pests-in-the-Wild/blob/main/ThesisPaper__An_Efficient_Deep_Learning_based_approach_for_Recognizing_Agricultural_Pests_in_the_Wild.pdf
---

## The question

Deep learning does well at spotting crop *diseases*, but it often falls short at telling crop *pests* apart. Why?

## What we found

Using IP102, a large real-world pest dataset, the ICCIT 2023 paper analyses the factors that hold models back:

- class imbalance;
- cluttered, complex backgrounds;
- several pests in one image;
- species that look alike;
- large variation within a single species;
- covariate shift between training and field images.

For each one, it suggests practical ways forward, combining insights from the literature with our own experiments.

## The thesis

My B.Sc. thesis at the Islamic University of Technology, *An Efficient Deep Learning Based Approach for Recognizing Agricultural Pests in the Wild*, builds on this analysis. It uses Grad-CAM visualizations to check where each model actually looks.
