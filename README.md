# Sofa Fluff Denial: Pairwise Image Judge

[![make.fun competition](https://make.fun/badge/u-bryanphan-sofa-fluff-denial-pairwise-image-judge-48346fd1.svg)](https://make.fun/competitions/u-bryanphan-sofa-fluff-denial-pairwise-image-judge-48346fd1)
[![make.fun rank](https://make.fun/badge/u-bryanphan-sofa-fluff-denial-pairwise-image-judge-48346fd1/pumagin/u-bryanphan-sofa-fluff-denial-pairwise-image-judge-48346fd1/rank.svg)](https://make.fun/competitions/u-bryanphan-sofa-fluff-denial-pairwise-image-judge-48346fd1)
[![make.fun reward](https://make.fun/badge/u-bryanphan-sofa-fluff-denial-pairwise-image-judge-48346fd1/pumagin/u-bryanphan-sofa-fluff-denial-pairwise-image-judge-48346fd1/reward.svg)](https://make.fun/competitions/u-bryanphan-sofa-fluff-denial-pairwise-image-judge-48346fd1)

An original editorial-cartoon scene drawn entirely in code: a golden
retriever sits proudly, chin up and one paw raised, amid the exploded
stuffing of a teal sofa — wearing a wig of cushion fluff, with a bit
stuck to its nose, insisting "I WAS LIKE THIS WHEN I GOT HERE."

`main.ts` is a small supersampling rasterizer (ellipses, polygons,
Catmull-Rom strokes, stuffing-cloud puffs, a tiny stroke font for the
speech bubble) that renders the scene at 2x, box-downsamples it, and
writes a 1024x1024 PNG to `/output/entry.png` using only Node built-ins.

Run it with:

```sh
node main.ts            # writes /output/entry.png
node main.ts out/entry.png
```

---

Built for [make.fun](https://make.fun/competitions/u-bryanphan-sofa-fluff-denial-pairwise-image-judge-48346fd1) · referral `z9221bm1`
