# QRoker rules and scoring

These are the rules of the [playable QRoker release](https://goalan70-eng.github.io/qroker-kiroween/). Four people share an 8×8 board and a standard 52-card deck marked with fragments of QRoker's optical code. Each seat can be controlled by a local player or, for the remaining seats, by the browser's AI (**Beginner**, **Advanced**, or **Expert**).

## Deal and place

By default, deal three cards to each player and four neutral cards to the central 2×2 square. The remaining 36 form the draw pile. The initial square is dealt once and earns no points. On your turn, place one card in an empty square sharing an edge with a card already on the board. Clubs and spades can rotate 180°.

Check each new 2×2 square containing the card you placed. Four correctly oriented marker fragments must meet at the center to make a code. If you complete no new code, draw one card, including on the first turn. If you complete one or more codes, skip the draw and score each new code.

## Predict and reveal

Each of the four players privately predicts the sum of each completed code. Ranks run from ace (1) to king (13), so a prediction ranges from 4 to 52. The player who placed the card participates on the same terms. Individual predictions stay private.

| Mode | What the board shows | After all four predictions |
| --- | --- | --- |
| Normal | Four face-up starting cards. Players can see their own placements and previously revealed codes. | Reveal all four cards in the completed code, its sum and the points. |
| Blind, correct sum and points | Your hand is visible. Every board card stays face down. | Show the correct sum and points. |
| Blind, points only | Your hand is visible. Every board card stays face down. | Show the points earned. |

## Score and finish

Default scoring table (editable in setup for new games):

| Distance from the correct sum | 0 | 1 | 2 | 3 | 4 | 5 | 6 or more |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Points earned | 10 | 5 | 4 | 3 | 2 | 1 | 0 |

For example, with a correct sum of 27, a guess of 25 and a guess of 29 each earn 4 points. Each player uses the same table, including the one who completed the code.

- Drawing the last card ends the game immediately with the points already earned.
- A hand that is empty after the applicable draw earns its player a **5-point bonus** (editable in setup) and ends the game.
- Reaching the target number of scored codes across the table (**5** by default) also ends the game. Score **every** code created by the final placement. For example, going from four codes to six scores both new codes. If that player also emptied their hand, award the bonus once.
- The highest total wins. Tied players share a rank.

## Optional match settings

Use the setup screen to customize a new match:

- **AI difficulty per seat**: Beginner, Advanced, or Expert.
- **Match limits**: starting hand size (`1–10` in the development build, default `3`) and completed-code target (`1–48`, default `5`).
- **Turn order and seating**: default `P0–P3`, manual order, or randomized order.
- **Timers**: set placement and prediction independently to a whole number from 1 to 1000 seconds or Unlimited. The defaults are 20 seconds for placement and 10 seconds for prediction. In the current development build, a human timeout places a random card in a legal space or submits a random integer from 4 to 52 for each pending code. AI waits 20% of the configured time for that phase. With Unlimited, AI waits 3 seconds before placement or 0.6 seconds before predictions. The [published `v0.3.2` build](https://github.com/goalan70-eng/qroker-kiroween/releases/tag/v0.3.2) still lets humans finish after time expires.
- **Custom scoring**: edit points for prediction errors `0–5` and the empty-hand bonus, or reset to defaults.
- **Unified table settings**: switch language, board orientation, sound and music volumes, seven built-in looping tracks, or your own uploaded music.

## At a physical table

The [Android scorekeeper (0.2.32)](https://github.com/goalan70-eng/qroker-kiroween/releases/tag/v0.3.2) locks the identities of four marked cards, takes one player's prediction and records the points locally. You can edit the point table for future rounds and display results as points or as the distance from the correct sum. The app identifies rank and suit. The same four cards can score once per game on that scorecard. Different sets can score even when their sums match. Players manage the shared board, turns and end of the game themselves. The scorekeeper totals round points only, so add the 5-point empty-hand bonus yourself.
