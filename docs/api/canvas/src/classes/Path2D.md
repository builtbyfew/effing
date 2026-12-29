[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [canvas/src](../README.md) / Path2D

# Class: Path2D

Defined in: [canvas/native/index.d.ts:166](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L166)

## Constructors

### Constructor

> **new Path2D**(`from?`): `Path2D`

Defined in: [canvas/native/index.d.ts:168](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L168)

An empty path, a copy of another, or what SVG path data draws.

#### Parameters

##### from?

`string` \| `Path2D` \| `null`

#### Returns

`Path2D`

## Methods

### addPath()

> **addPath**(`other`, `matrix?`): `void`

Defined in: [canvas/native/index.d.ts:169](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L169)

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

Defined in: [canvas/native/index.d.ts:175](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L175)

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

Defined in: [canvas/native/index.d.ts:174](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L174)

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

Defined in: [canvas/native/index.d.ts:173](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L173)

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

Defined in: [canvas/native/index.d.ts:179](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L179)

#### Returns

`void`

***

### ellipse()

> **ellipse**(`x`, `y`, `radiusX`, `radiusY`, `rotation`, `start`, `end`, `counterclockwise?`): `void`

Defined in: [canvas/native/index.d.ts:176](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L176)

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

Defined in: [canvas/native/index.d.ts:171](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L171)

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

Defined in: [canvas/native/index.d.ts:170](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L170)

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

Defined in: [canvas/native/index.d.ts:172](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L172)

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

Defined in: [canvas/native/index.d.ts:177](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L177)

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

Defined in: [canvas/native/index.d.ts:178](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L178)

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
