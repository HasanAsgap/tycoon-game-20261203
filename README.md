# KEDAI SENJA

[![make.fun](https://make.fun/badge/best-tycoon-game-20261203-0400.svg)](https://make.fun/c/best-tycoon-game-20261203-0400)
[![Rank](https://make.fun/badge/best-tycoon-game-20261203-0400/HasanAsgap/tycoon-game-20261203/rank.svg)](https://make.fun/c/best-tycoon-game-20261203-0400)
[![Reward](https://make.fun/badge/best-tycoon-game-20261203-0400/HasanAsgap/tycoon-game-20261203/reward.svg)](https://make.fun/c/best-tycoon-game-20261203-0400)

An original street-food tycoon game built for the [make.fun Best Tycoon Game](https://make.fun/c/best-tycoon-game-20261203-0400) competition.

## Premise

You own one lively dusk-lit street with 12 buildable plots. Spend your
starting $500 on food buildings, serve walking customers, hire cooks and
waiters, upgrade your stalls, and survive 30 days of shifting demand —
rain, festivals, a visiting food critic — to reach a net worth of $10,000.

## Buildings

- **Gerobak Kopi** ($80) — coffee cart, 1 serving spot, $4 a cup
- **Warung Mie** ($200) — noodle stall, 2 spots, $9 a bowl
- **Toko Roti** ($500) — bakery, 3 spots, $18 a loaf
- **Resto Senja** ($1,400) — evening restaurant, 5 spots, $45 a dinner

Each building upgrades twice (faster service, higher prices, a new look),
and takes a cook (double speed, $6/day) and up to two waiters (+1 spot
each, $4/day). Reputation stars rise with happy customers and raise both
prices and foot traffic.

## Controls

- **Mouse** — click a plot to build, click a building to upgrade, hire or sell
- **1–4** — pick a building type from the palette
- **Space** — pause · **F** — fast-forward x2 · **M** — mute · **Esc** — close panels

## The day

One day lasts about 75 seconds. Every day ends with a profit ledger:
income by building, wages, $15 rent, net profit and running net worth.
Reach $10,000 before Day 30 ends to win; hit $0 with nothing earning and
the street goes bankrupt.

## Running Locally

Serve `game/` with any static HTTP server and open `index.html` in desktop Chrome (zero dependencies, zero network requests). Build the submission dossier with Node 22+:

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
