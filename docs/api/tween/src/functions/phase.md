[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [tween/src](../README.md) / phase

# Function: phase()

> **phase**(`t`, `start`, `duration`): `number`

Defined in: [tween/src/phase.ts:22](https://github.com/builtbyfew/effing/blob/main/packages/tween/src/phase.ts#L22)

How far a move has got: 0 until it starts, 1 once it's over, and evenly from
0 to 1 in between. Give it to an easing function for a move that isn't linear.

The three arguments share one unit, whichever suits the animation: seconds,
frames, or parts of the whole.

## Parameters

### t

`number`

Current time

### start

`number`

Time at which the move starts

### duration

`number`

How long the move takes; at 0 or less it goes from 0 to 1 at
`start`

## Returns

`number`

Progress of the move, in range [0, 1]
