---
image: /assets/img/og/project-kbtrack.jpg
title: KBTrack
project: KBTrack
order: 1
lede: Counting thousands of container plants from ground-robot video, once each, even when their canopies overlap and hide one another.
pub_title: "KBTrack: Cloud-Enabled Temporal Identity Inference for Accurate Counting in Ornamental Plant Inventory Management"
facts:
  - value: "98.7%"
    label: counting accuracy
  - value: "0.982"
    label: detection mAP@50
  - value: "0.981"
    label: segmentation mAP@50
  - value: "−53%"
    label: identity switches vs. worst baseline
extra_links:
  - label: Interactive explainer
    url: /research/kbtrack/how-it-works/
    internal: true
---

<p class="callout"><strong>New:</strong> <a href="{{ '/research/kbtrack/how-it-works/' | relative_url }}">See how KBTrack counts plants</a>, a step-by-step toy version you can scrub through.</p>

## The problem

Nurseries still keep inventory largely by hand. Counting from video sounds easy until you try it in a real bed: the plants are densely packed, their canopies overlap in the camera view, and a plant that disappears behind its neighbour for a few frames tends to come back with a *new* identity. Every such switch is a plant counted twice.

## How it works

1. **Find every plant.** An ensemble of two YOLOv11 segmentation models finds and outlines each plant. One is trained on CutMix-augmented images, the other by cross-species transfer learning (from dense Ligustrum 'Sunshine' canopies to sparser azaleas). Their predictions are fused with softmax weighting.
2. **Follow plants from frame to frame.** A ByteTrack-style tracker predicts where each plant should be next with a Kalman filter, then matches predictions to detections: confident detections first, low-confidence ones in a second pass.
3. **Catch identity switches.** The *Identity Switch Detection Module* keeps a rolling window of recent frames. IDs that show up only briefly, or vanish and reappear, are flagged and re-matched to the trajectories they most likely belong to.
4. **Undo merges.** When two canopies touch, the detector can see one big plant. The *Occlusion Detection Module* notices a mask that is suddenly far larger than its own history. When the plants separate, it links the new tracks back to the identities they had before the merge.
5. **Count.** The final count is the number of unique, confirmed track IDs.

KBTrack runs inside a cloud-enabled system that connects field video with georeferenced nursery records, so growers can monitor inventory at scale.
