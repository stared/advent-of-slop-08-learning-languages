# Learning languages

A fridge-magnet game about word order and Reverse Polish Notation for Day 8 of Advent of AI Slop. Drag or tap the words to build a sentence. Red threads connect the verb’s two sockets to the eater and the thing being eaten. A clipped checklist records each working order. The English game recognizes subject–verb–object and object–subject–verb readings. German and Japanese examples lead into Reverse Polish Notation. Try three-magnet arithmetic, reuse intermediate results on a small RPN calculator, and build two expressions on each of the two grouping puzzles. One drawing activity and three illustrated PostScript snippets close the game. Next is always available. The number on each title sticker opens a stage picker. A link ending in `#5`, for example, opens the arithmetic activity. Drawing targets cross out when the picture lands. An invalid move leaves the magnets in place and briefly explains what the next word needs. Back and Next keep your work as you move between lessons on the same fridge.

[Play the game](https://stared.github.io/advent-of-slop-08-learning-languages/)

## Sources

Alex and the apple are drawn in the browser. The fridge and magnets use CSS and the threads use SVG. The checklist uses the [Kalam handwriting font](https://fonts.google.com/specimen/Kalam). The progressive introduction was inspired by Piotr Migdał’s [The Tree of Tree](https://p.migdal.pl/tree-of-tree/).

The calculator postcard draws on the [HP-35 operating manual](https://literature.hpcalc.org/items/740). The graphics operators are documented in Adobe’s [PostScript Language Reference](https://pdfa.org/norm-refs/PLRM.pdf).

## How it was made

Piotr Migdał developed the lesson sequence in conversation with OpenAI Codex using GPT-6.2 Astra. The implementation uses TypeScript, Canvas and CSS, built with Vite. First-iteration usage through its pre-publication check was 1,799,886 input tokens (including 1,777,536 cached) and 16,044 output tokens. The slot-based revision through browser testing used 1,527,140 input tokens (including 1,512,320 cached) and 14,926 output tokens. The single-line drag revision through browser testing used 1,474,998 input tokens (including 1,458,176 cached) and 9,318 output tokens. The word-order discovery revision through browser testing used 2,115,560 input tokens (including 2,094,208 cached) and 8,017 output tokens.

## Local development

```sh
pnpm install
pnpm dev
pnpm build
```
