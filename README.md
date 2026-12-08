# Learning languages

A pocket-sized explorable explanation of Reverse Polish Notation for Day 8 of Advent of AI Slop. Rearrange a sentence, draw with English words, combine pebbles, then solve three arithmetic puzzles. Drag or tap pieces to build a single line from left to right. Lifting a block lights up its drop targets. Discover and replay the four sentence orders the game accepts. Once you find them all, a color block starts the drawing lesson. Operators have labelled input sockets inside the piece. You can swap placed pieces or drag one back to the tray. Each completed drawing stays on the page. A short synthesized click marks each placement.

[Play the game](https://stared.github.io/advent-of-slop-08-learning-languages/)

## Sources

The puppets, shapes and pebbles are drawn in the browser. The typeface is [DM Sans](https://fontsource.org/fonts/dm-sans), bundled locally. The progressive introduction was inspired by Piotr Migdał’s [The Tree of Tree](https://p.migdal.pl/tree-of-tree/).

## How it was made

Piotr Migdał developed the lesson sequence in conversation with OpenAI Codex using GPT-6.2 Astra. The implementation uses TypeScript, Canvas and CSS, built with Vite. First-iteration usage through its pre-publication check was 1,799,886 input tokens (including 1,777,536 cached) and 16,044 output tokens. The slot-based revision through browser testing used 1,527,140 input tokens (including 1,512,320 cached) and 14,926 output tokens. The single-line drag revision through browser testing used 1,474,998 input tokens (including 1,458,176 cached) and 9,318 output tokens. The word-order discovery revision through browser testing used 2,115,560 input tokens (including 2,094,208 cached) and 8,017 output tokens.

## Local development

```sh
pnpm install
pnpm dev
pnpm build
```
