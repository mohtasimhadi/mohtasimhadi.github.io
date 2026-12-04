---
image: /assets/img/og/project-south-asian-music.jpg
title: LLMs & South Asian music
project: South Asian Music
order: 7
lede: The first systematic test of whether large language models understand and can write South Asian classical music, a tradition built on raga and tala rather than Western harmony.
pub_title: "Exploring LLMs for South Asian Music Understanding and Generation"
facts:
  - value: "504"
    label: benchmark questions
  - value: "33"
    label: LLMs evaluated
  - value: "85–90%"
    label: best frontier models
  - value: "40%"
    label: stylistically faithful generations, at best
---

## Why it matters

LLMs have shown promise in music understanding and generation, but almost all of that work is about Western tonal music. South Asian classical music follows different rules: raga grammar and tala-based melodic constraints instead of harmony. It is also a low-resource tradition with little machine-readable data.

## What we did

We grounded the evaluation in Hindustani classical theory and Bengali classical forms, including Rabindra and Nazrul Sangeet.

- **Understanding:** a 504-question benchmark on raga grammar, cultural knowledge and reasoning about symbolic notation, used to test 33 LLMs.
- **Generation:** a five-level controlled prompting framework that asks models to compose within increasingly strict constraints.

## What we found

Frontier models such as Gemini 2.5 Pro answered 85–90% of the questions correctly, while most open-source models scored 23–40%. In generation, even the strongest model produced stylistically faithful music only 40% of the time. A piece can follow the rules and still not sound like the tradition: structural validity and stylistic faithfulness turn out to be separate goals.
