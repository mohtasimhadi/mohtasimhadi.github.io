---
title: "Review: Vision Transformers Need Registers"
description: Large vision transformers quietly hijack background patches as scratch space, and it shows up as artifacts in their attention maps. A handful of extra tokens fixes it.
tags: [Explainable AI, Computer vision, Paper review]
cover: /assets/img/blog/vit-registers/demo-norms.webp
image: /assets/img/og/post-review-vision-transformers-need-registers.jpg
cover_caption: "Token norms and attention maps for DINO, DINOv2 and DINOv2 with registers, from our class demo."
---

<p class="post-byline">A paper review I presented with <strong>Jonathan Pitts</strong> and <strong>Carlos Berrios</strong> in Dr. Anh Nguyen's Explainable AI course at Auburn. This article is the written version of our talk.</p>

**Paper:** [Vision Transformers Need Registers](https://arxiv.org/abs/2309.16588), by Timothée Darcet, Maxime Oquab, Julien Mairal and Piotr Bojanowski (FAIR at Meta and Univ. Grenoble Alpes, Inria). ICLR 2024.

**In one paragraph:** big, well-trained vision transformers (ViTs) produce strange bright spots in their attention and feature maps, usually on boring background patches. The authors show these are *high-norm tokens* that the model has repurposed to store global information. Their fix is almost embarrassingly simple: give the model a few extra, empty input tokens (*registers*) to use as scratch space instead. The artifacts disappear, dense-prediction scores go up a little, and attention maps become clean enough to use again.

## A quick refresher: what is a ViT?

A vision transformer cuts an image into patches (for example 14×14 or 16×16 pixels), turns each patch into a vector (a *token*), adds a learnable `[CLS]` token, and runs the whole sequence through a stack of transformer layers. The `[CLS]` output is used for image-level tasks such as classification. The patch outputs are used for dense tasks such as segmentation and depth. The attention maps, especially from `[CLS]` to the patches, are often shown as a picture of "where the model is looking".

## The problem: artifacts

<figure>
  <img src="/assets/img/blog/vit-registers/artifacts.webp" alt="A grid of attention maps for four images across DeiT-III, OpenCLIP, DINO and DINOv2. All models except DINO show isolated bright squares on background patches." loading="lazy">
  <figcaption>Attention maps from several ViTs. Only the original DINO is clean. The others show isolated bright patches, often on sky, wall or table. Figure from the paper.</figcaption>
</figure>

The story starts with a puzzle. **DINO**, the first self-supervised ViT from Meta, has famously clean attention maps that outline objects. Methods like **LOST** discover objects without any labels by reading those maps. **DINOv2** is a better model on almost every benchmark, yet it is *incompatible* with LOST. Its attention maps are full of bright, meaningless spots.

When the authors looked more broadly, the same artifacts appeared in label-supervised ViTs (DeiT-III) and text-supervised ViTs (OpenCLIP). So DINOv2 isn't the odd one out. **DINO is the exception**, and artifacts are the normal behavior of large vision transformers.

## What exactly are these spots?

The authors characterize them carefully, and this part of the paper is the most interesting:

- **They are high-norm tokens.** At the output, a small fraction of patch tokens has a norm roughly ten times larger than the rest. For DINOv2 ViT-g, anything above about 150 counts as high-norm.
- **They appear late, and only in big models.** They separate from normal tokens around layer 15 of a 40-layer model, only after about a third of training, and only in the three largest model sizes.
- **They sit on redundant patches.** High-norm tokens appear where a patch looks almost identical to its neighbors (high cosine similarity), so throwing away its local content costs little.
- **They forget local information.** A linear probe trained to predict a token's *position* in the image, or to *reconstruct its pixels*, does much worse on high-norm tokens than on normal ones.
- **They hold global information.** A linear classifier trained on a single high-norm token predicts the *image class* much better than one trained on a normal patch token.

Put together, the picture is clear. The model has learned to spot uninformative patches and recycle them as storage for global computation. That helps the model internally, but it pollutes the patch features and the attention maps that everyone downstream relies on.

### Why should we care?

- The local features at those patches are degraded, which hurts **dense prediction** (segmentation, depth).
- Attention maps get harder to **interpret**, which matters for anyone using them as explanations.
- **Unsupervised object discovery** methods such as LOST break, because they assume attention highlights objects.

## The fix: registers

<figure>
  <img src="/assets/img/blog/vit-registers/implementation.webp" alt="Diagram: input patches plus a CLS token plus N register tokens go into the transformer. At the output the register tokens are thrown away." loading="lazy">
  <figcaption>Registers are extra learnable tokens appended after the patch embedding. They take part in attention like any other token and are simply discarded at the output.</figcaption>
</figure>

**Hypothesis:** large, sufficiently trained models learn to recognize redundant tokens and use them as places to store, process and retrieve global information.

**Fix:** if the model needs scratch space, give it some. Append a few learnable tokens to the input sequence, just like `[CLS]` but not tied to the image, and drop them at the output. The idea itself isn't new. *Memory Transformers* (Burtsev et al., 2020) added memory tokens to improve machine translation. What's new is the diagnosis that vision transformers need them.

The authors are honest that they couldn't pin down exactly which parts of training cause the artifacts to appear in some models and not in others.

## Experimental setup

| Model | Supervision | Training data | Size |
|---|---|---|---|
| DeiT-III | labels (classification) | ImageNet-22k | ViT-B |
| OpenCLIP | text–image pairs | licensed Shutterstock corpus | ViT-B/16 |
| DINOv2 | self-supervised | ImageNet-22k | ViT-L |

Evaluation used ImageNet (classification), ADE20k (segmentation), NYUd (monocular depth), and PASCAL VOC 2007/2012 plus COCO 20k (object discovery). The experiments ask four questions. Do registers remove the artifacts? Do they cost performance? How many do you need? And what do the registers end up doing?

## Results

### The outliers disappear

<figure>
  <img src="/assets/img/blog/vit-registers/with-without.webp" alt="Attention maps for three images, without registers (noisy, with bright outliers) and with registers (clean, object-focused) for DeiT-III, OpenCLIP and DINOv2." loading="lazy">
  <figcaption>Without registers (left) and with registers (right). The outlier tokens vanish and the maps focus on the object. Figure from the paper.</figcaption>
</figure>

With registers, the distribution of output norms loses its long tail. The high-norm outliers are gone for all three training methods.

### No performance regression (and small gains)

Linear probes on frozen features:

| Model | ImageNet top-1 ↑ | ADE20k mIoU ↑ | NYUd RMSE ↓ |
|---|---|---|---|
| DeiT-III | 84.7 | 38.9 | 0.511 |
| DeiT-III + reg | 84.7 | 39.1 | 0.512 |
| OpenCLIP | 78.2 | 26.6 | 0.702 |
| OpenCLIP + reg | 78.1 | 26.7 | 0.661 |
| DINOv2 | 84.3 | 46.6 | 0.378 |
| DINOv2 + reg | 84.8 | 47.9 | 0.366 |
{: .num}

OpenCLIP zero-shot ImageNet accuracy also moves from 59.9 to 60.1. The numbers barely move, and that's the point. Registers fix the maps without hurting the model.

### How many registers?

<figure>
  <img src="/assets/img/blog/vit-registers/num-registers.webp" alt="Attention maps of a dog with 0, 1, 2, 4, 8 and 16 registers, and three small plots of ImageNet accuracy, segmentation mIoU and depth error versus the number of registers." loading="lazy">
  <figcaption>DINOv2 ViT-L/14 trained with 0 to 16 registers. One register removes the visible artifacts. Dense tasks peak at a handful. Figure from the paper.</figcaption>
</figure>

A single register already removes the visible artifacts. Dense-prediction scores have a sweet spot (around four registers), while ImageNet accuracy keeps creeping up with more. One register gets most of the benefit.

### Object discovery works again

LOST, run on features from each backbone (CorLoc, higher is better):

| Model | VOC 2007 | VOC 2012 | COCO 20k |
|---|---|---|---|
| DeiT-III | 11.7 | 13.1 | 10.7 |
| DeiT-III + reg | 27.1 | 32.7 | 25.1 |
| OpenCLIP | 38.8 | 44.3 | 31.0 |
| OpenCLIP + reg | 37.1 | 42.0 | 27.9 |
| DINOv2 | 35.3 | 40.2 | 26.9 |
| DINOv2 + reg | **55.4** | **60.0** | **42.0** |
{: .num}

For DINOv2 and DeiT-III the improvement is large. OpenCLIP gets slightly worse. The authors suspect its value projection already filters out high-norm tokens: the outliers seem to live in the null space of that layer. They leave this question for future work.

### What do the registers learn?

Registers don't all behave the same way. Nothing in training forces them to specialize, yet some attend to different objects in the scene, so their attention patterns show a natural diversity. How to regularize or steer that diversity is left open.

## Our demo

For the talk we put the claims to the test on our own images. The image at the top of this post compares token norms and attention for DINO, DINOv2 and DINOv2 with registers, using the public pre-trained checkpoints.

<figure>
  <img src="/assets/img/blog/vit-registers/demo-registers.webp" alt="Attention maps for three test images (a rice cooker, a fan, a flag) with 0, 1, 2, 4, 8 and 16 registers." loading="lazy">
  <figcaption>Attention maps with 0 to 16 registers on our own test images. From our class demo.</figcaption>
</figure>

<figure>
  <img src="/assets/img/blog/vit-registers/demo-imagenet1k.webp" alt="Line plot of ImageNet-1K top-1 accuracy for DINOv2 ViT-L against the number of register tokens, rising from 84.1 at zero to 84.8 at four and 84.9 at sixteen." loading="lazy">
  <figcaption>DINOv2 ViT-L on ImageNet-1K follows the same trend as the paper's ImageNet curve: 84.1 with no registers, 84.8 with four, 84.9 with sixteen.</figcaption>
</figure>

The demo recording and notebook are on Google Drive: [demo video](http://drive.google.com/file/d/1taFK-dtM0qpMCBm6C0T2-j8cl2JPJnBR/view) · [code](https://drive.google.com/file/d/113wkvpq4YqpYzXy3R4De4oXTHpUI-FeG/view?usp=sharing).

## Limitations

- **Little theory.** The paper shows *that* registers work and gives a convincing story, but not a theoretical account of why the artifacts form.
- **Some compute overhead.** A few extra tokens is cheap, but not free.
- **Not back to DINO-level object discovery.** Registers help LOST a lot, but the paper's DINOv2 + registers still doesn't match the original DINO on that task.
- **Unclear what a register stores.** We can see registers attend to different things, but not what information they actually hold.
- **Capacity.** It isn't clear how much a few registers can encode for complex scenes with many objects.
- **Small datasets.** Our guess: on small datasets, learned registers might overfit.

## Our take

- **The visual results are more convincing than the numbers.** Classification moves by tenths of a point. The real win is clean attention and feature maps, and a big jump in object discovery.
- **It feels like a quick fix,** in a good way. It treats the symptom (no place to store global information) rather than the cause (why the model wants to do this). It's cheap and effective, and it raises a better question than it answers.
- **For explainable AI, the lesson is bigger than the fix.** Attention maps are widely used as explanations, and here they were showing an artifact of the model's internal bookkeeping, not anything about the image. Cleaner maps after adding registers are nicer to look at, but "clean" isn't the same as "faithful". The paper is a good reminder to check what an explanation is really showing before trusting it.

*Figures marked "from the paper" are by Darcet et al. (2024). Demo figures are from our class presentation.*
