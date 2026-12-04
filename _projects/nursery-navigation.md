---
image: /assets/img/og/project-nursery-navigation.jpg
title: Robots in the nursery
project: Nav
order: 6
lede: A fully autonomous navigation system for ornamental nurseries, tested in the field across dozens of beds, plus the farm-robotics competitions our team builds for.
pub_title: "Autonomous Robotic Navigation in Ornamental Crop Production Using Vision and Sensor Fusion"
facts:
  - value: "6.5 cm"
    label: mean lateral deviation, 36 beds
  - value: "1.5 cm"
    label: next-bed alignment error
  - value: "~13 FPS"
    label: real-time perception
---

## The problem

Nursery beds are narrow, repetitive and crowded with canopies of every shape, under harsh light and shadow. A robot driving through them needs centimetre-level lateral precision, stable steering and real-time perception. Fully autonomous, field-validated systems built for this setting have been largely missing.

## What we built

A complete navigation system for nursery production built around **STRIDE-Net**, a hybrid perception model. It combines YOLOv8-based segmentation with geometric refinement to find bed edges and track the centerline. Against classical methods (Hough transform, Canny edges, contours), the YOLOv8n-seg variant gave the best balance: smooth steering at about 12.9 frames per second.

## Field results

- **Within a bed:** across 36 beds, the mean lateral deviation was 6.47 cm (SD 1.89 cm), well inside the 20 cm limit set by bed spacing.
- **Between beds:** the robot lined up on the next bed with a final waypoint error of 1.49 cm.
- **End to end:** fully autonomous runs had a mean absolute deviation of 10.16 cm and recovered quickly from overshoot.

## Competitions

Our lab team brings robots like **Florabot** to farm-robotics challenges:

- **FIRA USA 2024:** *Excellence in Productivity* award. Read the [Auburn Engineering story](https://www.eng.auburn.edu/news/2025/02/florabot-wins-excellence-in-productivity-award.html) and [UC ANR's write-up](https://ucanr.edu/blog/food-blog/article/students-design-high-tech-solutions-through-farm-robotics-challenge).
- **Cyber Tractor Challenge 2025** (Iowa): recognized for excellence.
- **FIRA USA 2026:** finalist as *Smart Systems Pioneers*. See the [results](https://www.farmroboticschallenge.ai/2026results/v/auburn-university).
