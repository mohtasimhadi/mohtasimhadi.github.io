---
title: "Review: Scaling Monosemanticity"
description: How Anthropic pulled millions of human-readable features out of Claude 3 Sonnet with sparse autoencoders, and used them to look inside, and steer, a production language model.
tags: [Explainable AI, Interpretability, Paper review]
---

<p class="post-byline">A paper review I wrote with <strong>Calvin Hirschler</strong> for Dr. Anh Nguyen's Explainable AI course at Auburn.</p>

**Paper:** [Scaling Monosemanticity: Extracting Interpretable Features from Claude 3 Sonnet](https://transformer-circuits.pub/2024/scaling-monosemanticity/), by Adly Templeton, Tom Conerly, et al. (Anthropic), published May 21, 2024.

<figure>
  <img src="/assets/img/blog/scaling-monosemanticity/cover.jpg" alt="Overview from the paper: a map of millions of features, the top dataset examples for a 'sycophantic praise' feature, and Claude's flattering completion when that feature is clamped high." loading="lazy">
  <figcaption>The paper in one picture: millions of features, each with examples that activate it, and the ability to steer the model by turning one up. Figure from the paper.</figcaption>
</figure>

We still know very little about what goes on inside a large language model. From filtering unwanted content to guiding a model's behavior, we need to see inside to trust these machines. Anthropic's interpretability team made a big step toward that here.

## Motivation

The stakes are no longer hypothetical:

- [BC Tribunal Confirms Companies Remain Liable for Information Provided by AI Chatbot](https://www.americanbar.org/groups/business_law/resources/business-law-today/2024-february/bc-tribunal-confirms-companies-remain-liable-information-provided-ai-chatbot/)
- [How Will the Law Deal with AI Getting Facts Wrong?](https://truthonthemarket.com/2023/03/03/how-will-the-law-deal-with-ai-getting-facts-wrong/)
- [Norwegian files complaint after ChatGPT falsely said he had murdered his children](https://www.theguardian.com/technology/2025/mar/21/norwegian-files-complaint-after-chatgpt-falsely-said-he-had-murdered-his-children)

AI failures are not rare, especially when opaque models make critical decisions without human understanding or oversight. Interpretability lets us see *why* a model made a decision. That helps us find biases, catch errors, and keep people accountable in high-stakes areas like healthcare, finance and autonomous systems. Without it, we are trusting systems that may be flawed or unsafe.

### Problem statement

- To interpret a neural network, we want to break it into smaller parts we can understand.
- The obvious part to look at is the neuron. But a single neuron often responds to several unrelated things. This is **polysemanticity**.

What we want is **monosemanticity**: units that each stand for one clear concept. Anthropic's earlier paper, [Towards Monosemanticity: Decomposing Language Models With Dictionary Learning](https://transformer-circuits.pub/2023/monosemantic-features), showed how to find such units, but only in a small, one-layer model. Two questions remained:

- **Does it work for large models?**
- **Can we use it to *steer* large models?**

*Scaling Monosemanticity* answers both by applying the same method to Claude 3 Sonnet, Anthropic's medium-sized production model at the time. It starts from two hypotheses.

## Hypothesis 1: linear representation

The linear representation hypothesis says that neural networks represent meaningful concepts, called **features**, as *directions* in their activation space.

<figure>
  <img src="/assets/img/blog/scaling-monosemanticity/linear-representation.jpg" alt="Two sketches. Left: arrows from Man to Woman, King to Queen and Uncle to Aunt are parallel. Right: Apple and Orange are close together, Trains is far from both." loading="lazy">
  <figcaption>Left: the same direction (male to female) shows up for many word pairs. Right: related concepts sit close together.</figcaption>
</figure>

The classic example is word arithmetic. Moving from "man" to "woman" is the same direction as moving from "king" to "queen":

<p class="math">v(king) − v(man) + v(woman) ≈ v(queen)</p>

In the same space, related concepts sit near each other: "apple" is close to "orange", and both are far from "trains".

## Hypothesis 2: superposition

**Superposition** is when a model represents *more features than it has dimensions*. When features are sparse (rarely active at the same time), the model can pack them into overlapping directions, at the cost of some interference.

<figure>
  <img src="/assets/img/blog/scaling-monosemanticity/superposition.jpg" alt="Three diagrams at 0%, 80% and 90% sparsity. As sparsity increases, the model packs more features into two dimensions, first as antipodal pairs and then as a pentagon." loading="lazy">
  <figcaption>As features get sparser, a model fits more of them into the same space: two features, then four, then five in two dimensions. Figure from Anthropic's <em>Toy Models of Superposition</em>.</figcaption>
</figure>

Superposition lets a model use its capacity efficiently, but it is also why single neurons are hard to read: each neuron takes part in many features. Sparsity, meaning only a few features are active for any input, is what makes it possible to pull them apart again.

## Sparse autoencoders

If you believe both hypotheses, the authors write, *the natural approach is to use* ***dictionary learning***.

**Dictionary learning** represents data as a sparse combination of basic elements (**atoms**) from a learned **dictionary**. Given data X (n dimensions, m samples), it looks for a dictionary D with k atoms and a sparse code matrix A such that

<p class="math">X ≈ D A</p>

where the columns of D are the atoms (usually unit length), most entries of A are zero, and k is usually *larger* than n, so the dictionary is **overcomplete**: more features than dimensions, just like superposition predicts.

The authors use a specific kind of dictionary learning, the **sparse autoencoder (SAE)**. An SAE is a small network that encodes an input into a much wider hidden layer, then decodes it back, while being pushed to use only a few hidden units at a time.

Think of describing a picture with a huge vocabulary but only a handful of words allowed per picture. You are forced to pick the most meaningful words. An SAE does the same with a model's activations.

<figure>
  <img src="/assets/img/blog/scaling-monosemanticity/sparse-autoencoder.jpg" alt="Diagram: the output of an MLP layer inside a transformer is fed to an encoder, a wide sparse hidden layer of feature activations, and a decoder that reconstructs the input." loading="lazy">
  <figcaption>The SAE reads activations from the middle of the model, expands them into many sparse features, and reconstructs them.</figcaption>
</figure>

<figure>
  <img src="/assets/img/blog/scaling-monosemanticity/why-saes.jpg" alt="The SAE equations: encoder f(x) = ReLU(W_e x + b_e), decoder x-hat = W_d f(x) + b_d, and a loss made of mean squared reconstruction error plus an L1 penalty on feature activations weighted by decoder norms." loading="lazy">
  <figcaption>The SAE in equations: a ReLU encoder, a linear decoder, and a loss that trades reconstruction error against sparsity.</figcaption>
</figure>

**Why SAEs?**

- They **force sparsity**, so only a few features fire per input.
- They **encourage specialization**, so each feature learns one clean concept.
- With enough data and the right regularization, they **avoid waste** (dead features that never fire).

### Where the interpretability comes from

<figure>
  <img src="/assets/img/blog/scaling-monosemanticity/sae-interpretability.jpg" alt="Pipeline: text goes through the LLM, the MLP output goes to the SAE, text is labeled with feature activations, and Claude is asked to describe what high-activating texts have in common, such as 'food places'." loading="lazy">
  <figcaption>To name a feature, collect the texts that activate it most and ask what they have in common.</figcaption>
</figure>

Because only a few features fire for any input, each feature tends to specialize in a recognizable pattern. To find out what a feature means, you look at the inputs that activate it most strongly. That is far easier than staring at dense activations where every unit does a little of everything.

## Data

The SAEs are trained on the model's activations, and the examples used to interpret features come from public text. In the authors' words: *we collect our text dataset examples over The Pile (excluding "books3") and Common Crawl datasets, two standard research datasets, rather than our internal training dataset.*

| | The Pile | Common Crawl |
|---|---|---|
| Type | Curated text dataset (825 GB) | Raw web scrape (100+ TB) |
| Created by | EleutherAI | Common Crawl Foundation |
| Content | Academic papers (arXiv), books (Project Gutenberg), Q&A (Stack Exchange), code (GitHub) and more | HTML pages crawled from the open web |

## Scaling to Claude 3 Sonnet

Claude 3 Sonnet is a large network, so which layer do you open up? The authors pick the **middle layer** (the residual stream halfway through the model):

- They expect the most interesting, abstract features there.
- It is neither too early (surface features) nor too late (output-specific).
- It matches prior work.
- Training an SAE on one layer is far cheaper than on all of them.

With a fixed compute budget, is it better to train longer or to learn more features? They answer this with scaling laws, measuring quality by the SAE's loss (reconstruction error plus the L1 sparsity penalty).

<figure>
  <img src="/assets/img/blog/scaling-monosemanticity/scaling-laws-loss.jpg" alt="Left: loss versus compute for SAEs with different numbers of features. Right: the compute-optimal loss falls as a straight line with compute on log-log axes." loading="lazy">
  <figcaption>For a fixed number of features, more compute gives diminishing returns. With the best choices at each budget, loss falls predictably. Figure from the paper.</figcaption>
</figure>

<figure>
  <img src="/assets/img/blog/scaling-monosemanticity/scaling-laws-optimal.jpg" alt="Loss versus number of features and versus training steps at fixed compute, and the compute-optimal number of features and training steps both rising as power laws." loading="lazy">
  <figcaption>The optimal number of features and the optimal number of training steps both grow as power laws of compute. Figure from the paper.</figcaption>
</figure>

**Takeaway:** scaling laws can [guide how to train sparse autoencoders](https://transformer-circuits.pub/2024/scaling-monosemanticity/#scaling-scaling-laws), just as they guide how to train language models.

## How many features?

They trained three SAEs, with roughly **1M, 4M and 34M** features. Ideally every feature would be monosemantic. In practice some are **dead** (no activation over a sample of 10<sup>7</sup> tokens) and some are still polysemantic.

| | 1M | 4M | 34M |
|---|---|---|---|
| Dead features | 2% | 35% | 65% |
| Alive features | ~980K | ~2.6M | ~11.9M |
| Polysemantic | ? | ? | ? |
{: .num}

How many alive features are still polysemantic? There is no definitive answer, because there is no reliable way to measure it.

### Feature quality

- **Sparse:** for all three SAEs, the average token activates fewer than 300 features, out of millions.
- **Faithful:** the features explain at least 65% of the variance of the model's activations (one minus MSE over variance). In other words, about a third of the fine detail is lost in reconstruction.

<figure>
  <img src="/assets/img/blog/scaling-monosemanticity/feature-activations.jpg" alt="Analogy: a landscape painting from the middle layer passes through the SAE and comes out as a coarse Lego-like version of the same scene." loading="lazy">
  <figcaption>An analogy: the SAE rebuilds the layer's activations from a small set of pieces. The picture is clearly the same scene, but some detail is lost.</figcaption>
</figure>

## Are the features interpretable?

<figure>
  <img src="/assets/img/blog/scaling-monosemanticity/assessing-interpretability.jpg" alt="Text highlighted by how strongly the Golden Gate Bridge feature fires: mentions of the Golden Gate Bridge light up strongly, San Francisco context weakly." loading="lazy">
  <figcaption>Feature 34M/31164353 fires on the Golden Gate Bridge, strongly on the name itself. Figure from the paper.</figcaption>
</figure>

There is no gold standard for measuring interpretability. The authors combine three approaches:

- quantitative metrics for monosemanticity,
- strong qualitative examples,
- comparisons against the model's raw neurons.

### Evidence 1: specificity

<figure>
  <img src="/assets/img/blog/scaling-monosemanticity/specificity-metric.jpg" alt="Diagram: a feature description and a text snippet are given to Claude, which scores the snippet from 0 (irrelevant) to 3 (cleanly identifies the text)." loading="lazy">
  <figcaption>Specificity scoring: Claude rates how well each activating snippet matches the feature's description, from 0 to 3.</figcaption>
</figure>

**Specificity** asks: when a feature fires, is its concept actually present? A specific feature is focused, fires for one clear concept, and is therefore easy to interpret. To measure it at scale, the authors write a description for a feature, sample texts where it fires, and have Claude score each text from **0** (irrelevant) to **3** (cleanly identifies the concept).

<figure>
  <img src="/assets/img/blog/scaling-monosemanticity/specificity-examples.jpg" alt="For the Golden Gate Bridge feature: a density plot of activations and a stacked plot showing that high activations are almost entirely rated 3 by Claude, while low activations are mixed." loading="lazy">
  <figcaption>For the Golden Gate Bridge feature, the rarer strong activations are almost always about the bridge. The far more common weak ones are mixed. Figure from the paper.</figcaption>
</figure>

The pattern is consistent across the features they check. **Strong activations are very specific**: almost all score 3. Most activations are weak, and those are more mixed, often related text rather than the concept itself. Still, the feature's meaning is driven by its strong activations, which are rarer but matter more.

### Evidence 2: influence on behavior (steering)

Specificity shows a feature is *correlated* with a concept. To show it is *used* by the model, the authors **clamp** a feature to a fixed value (for example, many times its normal maximum) during the forward pass and watch what changes.

The results are striking:

- Clamp the **Golden Gate Bridge** feature high, and Claude starts identifying *as* the bridge. Asked about its physical form, it describes itself as the iconic bridge. Anthropic briefly released this as a public demo, *Golden Gate Claude*.
- Clamp a **"sycophantic praise"** feature high, and Claude answers a user's mediocre saying with over-the-top flattery (the cover figure above).
- Clamping features can also turn off behaviors, or switch them on in unrelated contexts.

Steering is the strongest evidence in the paper. It shows that features aren't just labels we attach after the fact. They are part of how the model computes its answers.

### Evidence 3: features are richer than expected

- **Multilingual and multimodal.** Many features respond to the same concept across languages, and even to *images* of it, although the SAE was trained only on text activations. The Golden Gate Bridge feature fires on the bridge's name in several languages and on pictures of it.
- **Abstract features.** Some features track ideas rather than words: for example, a feature that fires on bugs in code across programming languages, and functions that perform addition. Clamping the code-error feature makes the model predict an error message even for correct code.
- **Neighborhoods.** Features whose decoder directions are close tend to have related meanings. Near the Golden Gate Bridge are other San Francisco landmarks and nearby places.
- **Feature splitting.** As the dictionary grows from 1M to 34M features, broad concepts split into finer ones.

### Evidence 4: features beat neurons

Compared with the model's raw neurons, SAE features are much easier to interpret, and most features are not well explained by any single neuron. Features really are a different, better unit of analysis than neurons. That is the core promise of dictionary learning.

## Coverage: how complete is the dictionary?

Even 34M features don't cover everything Claude knows. The authors check categories of known concepts (for example, places or chemical elements) and find that the chance a concept has its own feature depends on **how often it appears in training data**. Rare concepts need far bigger dictionaries to get a feature of their own. Claude can clearly talk about many things for which no feature was found.

## Safety-relevant features

The most important part of the paper, from a safety point of view, is that many features relate directly to risks people worry about:

- **unsafe code and security vulnerabilities**, including backdoors,
- **bias** and hateful content,
- **deception, manipulation and power-seeking**,
- **sycophancy**,
- **dangerous or criminal content**, such as weapons or scams.

Some of these can be steered. In one example, clamping a scam-email feature led the model to write a scam email it would normally refuse to write. The authors are careful: a feature's existence does not mean the model acts on it, and they treat these results as a starting point for safety tools, not as proof of safe or unsafe behavior.

## Limitations

The authors list many limitations themselves:

- **One layer only.** The SAEs read only the middle layer. Features that are spread across layers (cross-layer superposition) are missed.
- **No ground truth.** Interpretability is judged partly by Claude scoring Claude's features. It is practical, but a little circular.
- **Incomplete dictionaries and dead features.** 65% of the 34M SAE's features are dead, and even the alive ones miss rare concepts. Finding *all* the features might cost more compute than training the model itself.
- **Reconstruction error.** About a third of the activation variance is not explained, and the L1 penalty shrinks activations, so the SAE view of the model is lossy.
- **Features aren't circuits.** Knowing *what* the model represents isn't the same as knowing *how* it computes an answer. That requires understanding how features interact across layers.

## Our take

**Strengths**

- It shows dictionary learning **scales** from a toy model to a production LLM, which many people doubted.
- **Steering** turns interpretability from description into intervention, the clearest evidence that the features are real.
- The **safety framing** is concrete: features for deception, bias or dangerous content are exactly what we would want to monitor.
- The paper is unusually clear and visual. Its interactive figures make the ideas easy to explore.

**Weaknesses**

- Much of the evidence is **qualitative and hand-picked**. The Golden Gate Bridge is a memorable example, but we don't know how typical it is.
- The share of **polysemantic** features is unknown, and the specificity scores depend on an LLM judge.
- The work is **hard to reproduce**. The model and SAEs are not public, so outside researchers can't check or extend the results directly.
- The **compute cost** of more complete dictionaries is a real obstacle for anyone outside a large lab.

**Open questions**

- How do features combine into **circuits** that produce a specific answer? Anthropic has since moved in this direction with its circuit-tracing work, also published on [Transformer Circuits](https://transformer-circuits.pub/).
- Can feature-based monitoring or steering be made **reliable enough for deployment**, not just demonstrations?
- Do similar features exist in **vision and multimodal models**? For people like us working in computer vision, this is the natural next step.

*Figures marked "from the paper" are from Templeton et al. (2024) on transformer-circuits.pub. The superposition figure is from Elhage et al. (2022), Toy Models of Superposition.*
