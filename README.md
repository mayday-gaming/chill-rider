<div align="center">

<a href="https://mayday-gaming.github.io/chill-rider/"><img src="docs/cover.jpg" alt="A town seen from above: shops, trees and roads, with a bike courier, the minimap and an order card" width="860"></a>

# Chill Rider

**A lo-fi bike courier game. Deliver orders across town before the timer runs out, with the radio on.**

[![Play in your browser](https://img.shields.io/badge/▶_play-in_your_browser-e5896b?style=for-the-badge)](https://mayday-gaming.github.io/chill-rider/)

![version: 1.0.0](https://img.shields.io/badge/version-1.0.0-3f8f88) ![platform: phone + desktop](https://img.shields.io/badge/platform-phone_+_desktop-555)

</div>

Pick up orders at the little shops of each town and ride them to the right address before the timer runs out, on a bicycle with a flower basket, while a generative lo-fi radio plays.

## Features

- Generated towns with named streets and numbered houses: Peach Village, Seashell Bay, Pine Hollow and Old Town
- London: Westminster, South Bank and Tower & the City, with landmarks, the Thames, cycle tracks, red buses and black cabs
- Real shops with opening hours, traffic that drives, honks and stops at traffic lights, and other riders who ring their bells
- Hot food bonuses, fragile goods, rush orders, VIP customers, side quests and up to three orders at once
- A rider whose face in the HUD reacts to every bump, slip and bruise
- A bike workshop with ten upgrade lines and a tailor for scarves, beanies and paint
- A real 24-hour day, rain, secrets, postcards, twenty achievements and a polaroid of every delivery
- An isometric view in the style of Project Zomboid, or the classic top-down view (`V`)
- Five generative radio stations, tuned from a click-wheel iPod

## Controls

| Keyboard | Touch | Action |
| --- | --- | --- |
| `W` / `↑` | drag | Pedal (touch: the bike rides towards your finger) |
| `A` `D` / `←` `→` | drag | Steer |
| `S` / `↓` / `Space` | ■ | Brake |
| `B` | 🔔 | Bell (people step aside) |
| `L` | portrait | Logbook: stats, album, badges |
| `I` | radio pill | Open the iPod |
| `,` / `.` | ⏮ / ⏭ | Previous / next station |
| `R` / `N` | ▶❚❚ / Skip | Radio on/off, next song |
| `H` / `P` | | Hide the HUD, pause |

Pick up and deliver by **slowing down inside the ring** in front of a shop or the glowing door.

## Run it locally

```sh
npm install
npm run dev       # http://localhost:5173, also reachable from your phone on the same Wi-Fi
npm run build     # type-check + build in dist/
```

## Built with

- TypeScript and [Vite](https://vitejs.dev)
- Canvas 2D renderer, no game engine: everything is drawn procedurally
- [Tone.js](https://tonejs.github.io) for the radio and sound effects

## Project layout

```
src/
  game/    map generation, themes, rider physics, orders, input, day cycle
  render/  canvas renderer, rider sprite, minimap
  audio/   radio stations and world sounds
  ui/      DOM HUD
```

## Changelog and authors

- What changed in each version: [CHANGELOG.md](CHANGELOG.md)
- Who made what, and the work by others it uses: [AUTHORS.md](AUTHORS.md)

---

<div align="center">

<sub>Part of <a href="https://mayday-gaming.github.io/"><b>Mayday Gaming</b></a>, hand-made games that run in the browser · made by <a href="https://github.com/its-me-mayday">Luca Maggio</a></sub>

</div>
