# Word order

A pocket-sized explorable explanation of Reverse Polish Notation for Day 8 of Advent of AI Slop. Rearrange a sentence, draw with English words, combine pebbles, then solve three arithmetic puzzles. Drag tiles to reorder them or select two tiles to swap. Play runs a sequence and Step advances one tile.

[Play Word order](https://stared.github.io/advent-of-slop-08-learning-languages/)

## Sources

The puppets, shapes and pebbles are drawn in the browser. The locally bundled typefaces are [DM Sans](https://fontsource.org/fonts/dm-sans) and [DM Serif Text](https://fontsource.org/fonts/dm-serif-text). The progressive introduction was inspired by Piotr Migdał’s [The Tree of Tree](https://p.migdal.pl/tree-of-tree/).

## How it was made

Piotr Migdał developed the lesson sequence in conversation with OpenAI Codex using GPT-6.2 Astra. The implementation uses TypeScript, Canvas and CSS, built with Vite. Implementation usage through the pre-publication check was 1,799,886 input tokens (including 1,777,536 cached) and 16,044 output tokens.

## Local development

```sh
pnpm install
pnpm dev
pnpm build
```
