# Má Bit · Awakening

[Play Awakening](https://k-0-g.github.io/MaBit/game/index.html)

Two travellers arrive at a quiet Highland loch. The tree can send light to four homes once both travellers connect. The blue ring belongs to Zero, the Navigator. The red diamond belongs to One, the Sentinel. Either traveller can wait on their terminal while the other moves.

This is a browser prototype for a first 2D MonoGame project. One or two people can play on the same screen. There is no timer, server connection or account inside the game.

## Controls

| Action | Keyboard | Touch or mouse |
| --- | --- | --- |
| Move Zero | W A S D | Left pad or a stone on the left |
| Move One | Arrows or I J K L | Right pad or a stone on the right |
| Overview, fixed or tracking camera | 1 Örbit, 2 Pan, 3 Traverse | Camera buttons at the top left |
| Restart the current chamber | R | Pause and choose Restart chamber |
| Pause and resume | Esc | Pause button |
| Instructions | H | How to play |
| Sound or full screen | M or F | Speaker or full screen button, where available |
| Continue after restoration | Enter | Next chamber |

Hold a direction to repeat steps. Walking onto a switch, a spark or a terminal stops a held direction. A tap follows a walkable path one tile at a time. Manual input takes over immediately.

The game remembers your position, bridge states, sparks, unlocked chapters and sound choice in this browser under `mabit.awakening.2`. Closing the tab ends the session if local storage is unavailable. Restarting a chamber leaves later chapters unlocked.

## The first MonoGame milestone

Start with **Loch of Echoes**. Draw two coloured shapes and their matching targets before adding the scenery. Coordinates start at (0, 0) in the top left. Right increases X and down increases Y.

| Traveller | Start | Terminal | Quick route |
| --- | --- | --- | --- |
| Zero | (4, 9) | (6, 5) | W W W W D D |
| One | (15, 9) | (13, 5) | ↑ ↑ ↑ ↑ ← ← |

1. Keep both positions as integer points in a 20 × 12 grid. Give each player a current direction and a repeat timer.
2. In `Update`, turn each key press into a one-tile command. Reject steps into water, homes and lowered bridges. The browser repeats after 335 ms and then every 151 ms.
3. After each accepted move, check whether both travellers occupy their own terminals. Once both are in place, keep `Restored` true until the chamber restarts.
4. In `Draw`, use the same world for all three cameras. Illuminate the tree and all four homes when `Restored` becomes true. Let a player leave the terminal and confirm the lights stay on.
5. Match the first route in both versions before adding the other chambers. The browser uses a 720 × 360 logical scene with 36 × 30 tiles. A tile centre is at `((x + 0.5) * 36, (y + 0.5) * 30)`.

## Shared chamber data

[game.js](./game.js) contains the map rows and deterministic rules. [play.js](./play.js) handles input, progress, menus and sound. [scenery.js](./scenery.js) draws the sprites, camera and effects. The browser uses the same [Cormorant font](../assets/grove/OFL.txt) as the Grove.

From the repository root, run the tests or export a copy of the maps for a C# content loader. These commands use Node.js and need no package install.

```sh
node --test game/game.test.cjs
node -e "require('node:fs').writeFileSync('chambers.json', JSON.stringify(require('./game/game.js').CHAMBERS, null, 2))"
```

| Symbol in a map row | Behaviour |
| --- | --- |
| `~` or `h` | Water or a home. Neither is walkable. |
| `.` | A walkable stone |
| `Z` and `O` | Zero and One spawn here |
| `0` and `1` | Ring and diamond terminals |
| `a` and `b` | Zero's sun raises bridge B. One's sun raises bridge A. |
| `A` and `B` | Zero's and One's bridges stay open once raised |
| `*` and `+` | Sparks for Zero and One, each collected once |

## Rehearsal routes

In the two tables below, U, R, D and L mean up, right, down and left for the indicated player. Read the rows in order. These routes also work as repeatable checks in a MonoGame build.

### Star Wood

| Player | Steps | Expected change |
| --- | --- | --- |
| Zero | `LLUU` | One's bridge opens |
| One | `UUUURR` | Zero's bridge opens |
| Zero | `RUURURR` | Ring links |
| One | `LLULL` | Diamond links and the homes light up |

### Kára Village

| Player | Steps | Expected change |
| --- | --- | --- |
| Zero | `RRRLLUUR` | First spark and One's bridge |
| One | `LLLRRUUL` | First spark and Zero's bridge |
| Zero | `LDDLLUULUUURRRRD` | Three sparks and the ring |
| One | `RDDRRUURUUULLLL` | Six sparks in total. One is one tile above the diamond. |
| One | `D` | The village lights up |

Pause before the final Down input. All six sparks are present, but One is at (13, 4) and the diamond is at (13, 5). This is a useful demonstration of the difference between collecting the energy and connecting both terminals.

[The tests](./game.test.cjs) cover the starting layout, invalid moves, simultaneous activation, persistent light, both bridges, spark counts and that last Down input. The final test follows every reachable puzzle state and checks that a successful finish remains possible.
