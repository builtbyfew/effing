[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [canvas/src](../README.md) / Path2D

# Class: Path2D

Defined in: [canvas/native/index.d.ts:179](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L179)

## Constructors

### Constructor

> **new Path2D**(`from?`): `Path2D`

Defined in: [canvas/native/index.d.ts:181](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L181)

An empty path, a copy of another, or what SVG path data draws.

#### Parameters

##### from?

`string` \| `Path2D` \| `null`

#### Returns

`Path2D`

## Methods

### addPath()

> **addPath**(`other`, `matrix?`): `void`

Defined in: [canvas/native/index.d.ts:182](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L182)

#### Parameters

##### other

`Path2D`

##### matrix?

[`MatrixInit`](../interfaces/MatrixInit.md) \| `null`

#### Returns

`void`

***

### arc()

> **arc**(`x`, `y`, `radius`, `start`, `end`, `counterclockwise?`): `void`

Defined in: [canvas/native/index.d.ts:188](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L188)

#### Parameters

##### x

`number`

##### y

`number`

##### radius

`number`

##### start

`number`

##### end

`number`

##### counterclockwise?

`boolean` \| `null`

#### Returns

`void`

***

### arcTo()

> **arcTo**(`x1`, `y1`, `x2`, `y2`, `radius`): `void`

Defined in: [canvas/native/index.d.ts:187](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L187)

#### Parameters

##### x1

`number`

##### y1

`number`

##### x2

`number`

##### y2

`number`

##### radius

`number`

#### Returns

`void`

***

### bezierCurveTo()

> **bezierCurveTo**(`x1`, `y1`, `x2`, `y2`, `x`, `y`): `void`

Defined in: [canvas/native/index.d.ts:186](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L186)

#### Parameters

##### x1

`number`

##### y1

`number`

##### x2

`number`

##### y2

`number`

##### x

`number`

##### y

`number`

#### Returns

`void`

***

### closePath()

> **closePath**(): `void`

Defined in: [canvas/native/index.d.ts:192](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L192)

#### Returns

`void`

***

### ellipse()

> **ellipse**(`x`, `y`, `radiusX`, `radiusY`, `rotation`, `start`, `end`, `counterclockwise?`): `void`

Defined in: [canvas/native/index.d.ts:189](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L189)

#### Parameters

##### x

`number`

##### y

`number`

##### radiusX

`number`

##### radiusY

`number`

##### rotation

`number`

##### start

`number`

##### end

`number`

##### counterclockwise?

`boolean` \| `null`

#### Returns

`void`

***

### lineTo()

> **lineTo**(`x`, `y`): `void`

Defined in: [canvas/native/index.d.ts:184](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L184)

#### Parameters

##### x

`number`

##### y

`number`

#### Returns

`void`

***

### moveTo()

> **moveTo**(`x`, `y`): `void`

Defined in: [canvas/native/index.d.ts:183](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L183)

#### Parameters

##### x

`number`

##### y

`number`

#### Returns

`void`

***

### quadraticCurveTo()

> **quadraticCurveTo**(`x1`, `y1`, `x`, `y`): `void`

Defined in: [canvas/native/index.d.ts:185](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L185)

#### Parameters

##### x1

`number`

##### y1

`number`

##### x

`number`

##### y

`number`

#### Returns

`void`

***

### rect()

> **rect**(`x`, `y`, `width`, `height`): `void`

Defined in: [canvas/native/index.d.ts:190](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L190)

#### Parameters

##### x

`number`

##### y

`number`

##### width

`number`

##### height

`number`

#### Returns

`void`

***

### roundRect()

> **roundRect**(`x`, `y`, `width`, `height`, `radii?`): `void`

Defined in: [canvas/native/index.d.ts:191](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L191)

#### Parameters

##### x

`number`

##### y

`number`

##### width

`number`

##### height

`number`

##### radii?

`number` \| [`CornerRadius`](../interfaces/CornerRadius.md) \| (`number` \| [`CornerRadius`](../interfaces/CornerRadius.md))[]

#### Returns

`void`
