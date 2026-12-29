[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [canvas/src](../README.md) / DOMMatrix

# Class: DOMMatrix

Defined in: [canvas/src/matrix.ts:21](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L21)

A 4x4 matrix, as in a browser: `new DOMMatrix().rotate(0, 30)` turns the
canvas around its y axis, and an `m34` of -1 / 800 has it seen from 800
pixels away.

Its numbers go column by column. A method gives a new matrix, but for those
that end in `Self`, and applies its change before what is there already.

## Implements

- [`MatrixInit`](../interfaces/MatrixInit.md)

## Constructors

### Constructor

> **new DOMMatrix**(`numbers?`): `DOMMatrix`

Defined in: [canvas/src/matrix.ts:40](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L40)

From nothing, the 6 numbers of a flat matrix or all 16.

#### Parameters

##### numbers?

`ArrayLike`\<`number`\>

#### Returns

`DOMMatrix`

## Properties

### m11

> **m11**: `number` = `1`

Defined in: [canvas/src/matrix.ts:22](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L22)

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`m11`](../interfaces/MatrixInit.md#m11)

***

### m12

> **m12**: `number` = `0`

Defined in: [canvas/src/matrix.ts:23](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L23)

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`m12`](../interfaces/MatrixInit.md#m12)

***

### m13

> **m13**: `number` = `0`

Defined in: [canvas/src/matrix.ts:24](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L24)

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`m13`](../interfaces/MatrixInit.md#m13)

***

### m14

> **m14**: `number` = `0`

Defined in: [canvas/src/matrix.ts:25](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L25)

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`m14`](../interfaces/MatrixInit.md#m14)

***

### m21

> **m21**: `number` = `0`

Defined in: [canvas/src/matrix.ts:26](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L26)

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`m21`](../interfaces/MatrixInit.md#m21)

***

### m22

> **m22**: `number` = `1`

Defined in: [canvas/src/matrix.ts:27](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L27)

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`m22`](../interfaces/MatrixInit.md#m22)

***

### m23

> **m23**: `number` = `0`

Defined in: [canvas/src/matrix.ts:28](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L28)

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`m23`](../interfaces/MatrixInit.md#m23)

***

### m24

> **m24**: `number` = `0`

Defined in: [canvas/src/matrix.ts:29](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L29)

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`m24`](../interfaces/MatrixInit.md#m24)

***

### m31

> **m31**: `number` = `0`

Defined in: [canvas/src/matrix.ts:30](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L30)

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`m31`](../interfaces/MatrixInit.md#m31)

***

### m32

> **m32**: `number` = `0`

Defined in: [canvas/src/matrix.ts:31](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L31)

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`m32`](../interfaces/MatrixInit.md#m32)

***

### m33

> **m33**: `number` = `1`

Defined in: [canvas/src/matrix.ts:32](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L32)

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`m33`](../interfaces/MatrixInit.md#m33)

***

### m34

> **m34**: `number` = `0`

Defined in: [canvas/src/matrix.ts:33](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L33)

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`m34`](../interfaces/MatrixInit.md#m34)

***

### m41

> **m41**: `number` = `0`

Defined in: [canvas/src/matrix.ts:34](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L34)

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`m41`](../interfaces/MatrixInit.md#m41)

***

### m42

> **m42**: `number` = `0`

Defined in: [canvas/src/matrix.ts:35](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L35)

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`m42`](../interfaces/MatrixInit.md#m42)

***

### m43

> **m43**: `number` = `0`

Defined in: [canvas/src/matrix.ts:36](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L36)

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`m43`](../interfaces/MatrixInit.md#m43)

***

### m44

> **m44**: `number` = `1`

Defined in: [canvas/src/matrix.ts:37](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L37)

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`m44`](../interfaces/MatrixInit.md#m44)

## Accessors

### a

#### Get Signature

> **get** **a**(): `number`

Defined in: [canvas/src/matrix.ts:59](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L59)

##### Returns

`number`

#### Set Signature

> **set** **a**(`value`): `void`

Defined in: [canvas/src/matrix.ts:62](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L62)

##### Parameters

###### value

`number`

##### Returns

`void`

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`a`](../interfaces/MatrixInit.md#a)

***

### b

#### Get Signature

> **get** **b**(): `number`

Defined in: [canvas/src/matrix.ts:65](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L65)

##### Returns

`number`

#### Set Signature

> **set** **b**(`value`): `void`

Defined in: [canvas/src/matrix.ts:68](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L68)

##### Parameters

###### value

`number`

##### Returns

`void`

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`b`](../interfaces/MatrixInit.md#b)

***

### c

#### Get Signature

> **get** **c**(): `number`

Defined in: [canvas/src/matrix.ts:71](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L71)

##### Returns

`number`

#### Set Signature

> **set** **c**(`value`): `void`

Defined in: [canvas/src/matrix.ts:74](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L74)

##### Parameters

###### value

`number`

##### Returns

`void`

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`c`](../interfaces/MatrixInit.md#c)

***

### d

#### Get Signature

> **get** **d**(): `number`

Defined in: [canvas/src/matrix.ts:77](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L77)

##### Returns

`number`

#### Set Signature

> **set** **d**(`value`): `void`

Defined in: [canvas/src/matrix.ts:80](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L80)

##### Parameters

###### value

`number`

##### Returns

`void`

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`d`](../interfaces/MatrixInit.md#d)

***

### e

#### Get Signature

> **get** **e**(): `number`

Defined in: [canvas/src/matrix.ts:83](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L83)

##### Returns

`number`

#### Set Signature

> **set** **e**(`value`): `void`

Defined in: [canvas/src/matrix.ts:86](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L86)

##### Parameters

###### value

`number`

##### Returns

`void`

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`e`](../interfaces/MatrixInit.md#e)

***

### f

#### Get Signature

> **get** **f**(): `number`

Defined in: [canvas/src/matrix.ts:89](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L89)

##### Returns

`number`

#### Set Signature

> **set** **f**(`value`): `void`

Defined in: [canvas/src/matrix.ts:92](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L92)

##### Parameters

###### value

`number`

##### Returns

`void`

#### Implementation of

[`MatrixInit`](../interfaces/MatrixInit.md).[`f`](../interfaces/MatrixInit.md#f)

***

### is2D

#### Get Signature

> **get** **is2D**(): `boolean`

Defined in: [canvas/src/matrix.ts:97](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L97)

Whether it stays on the flat canvas.

##### Returns

`boolean`

***

### isIdentity

#### Get Signature

> **get** **isIdentity**(): `boolean`

Defined in: [canvas/src/matrix.ts:103](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L103)

##### Returns

`boolean`

## Methods

### flipX()

> **flipX**(): `DOMMatrix`

Defined in: [canvas/src/matrix.ts:140](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L140)

#### Returns

`DOMMatrix`

***

### flipY()

> **flipY**(): `DOMMatrix`

Defined in: [canvas/src/matrix.ts:144](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L144)

#### Returns

`DOMMatrix`

***

### inverse()

> **inverse**(): `DOMMatrix`

Defined in: [canvas/src/matrix.ts:149](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L149)

What undoes it; all `NaN` when nothing does.

#### Returns

`DOMMatrix`

***

### invertSelf()

> **invertSelf**(): `this`

Defined in: [canvas/src/matrix.ts:206](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L206)

#### Returns

`this`

***

### multiply()

> **multiply**(`other`): `DOMMatrix`

Defined in: [canvas/src/matrix.ts:107](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L107)

#### Parameters

##### other

[`MatrixInit`](../interfaces/MatrixInit.md)

#### Returns

`DOMMatrix`

***

### multiplySelf()

> **multiplySelf**(`other`): `this`

Defined in: [canvas/src/matrix.ts:153](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L153)

#### Parameters

##### other

[`MatrixInit`](../interfaces/MatrixInit.md)

#### Returns

`this`

***

### preMultiplySelf()

> **preMultiplySelf**(`other`): `this`

Defined in: [canvas/src/matrix.ts:157](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L157)

#### Parameters

##### other

[`MatrixInit`](../interfaces/MatrixInit.md)

#### Returns

`this`

***

### rotate()

> **rotate**(`x?`, `y?`, `z?`): `DOMMatrix`

Defined in: [canvas/src/matrix.ts:122](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L122)

Turns around the x, y and z axis, in degrees. One angle is around z.

#### Parameters

##### x?

`number` = `0`

##### y?

`number`

##### z?

`number`

#### Returns

`DOMMatrix`

***

### rotateAxisAngle()

> **rotateAxisAngle**(`x?`, `y?`, `z?`, `angle?`): `DOMMatrix`

Defined in: [canvas/src/matrix.ts:127](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L127)

Turns around an axis of its own, in degrees.

#### Parameters

##### x?

`number` = `0`

##### y?

`number` = `0`

##### z?

`number` = `0`

##### angle?

`number` = `0`

#### Returns

`DOMMatrix`

***

### rotateAxisAngleSelf()

> **rotateAxisAngleSelf**(`x?`, `y?`, `z?`, `angle?`): `this`

Defined in: [canvas/src/matrix.ts:178](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L178)

#### Parameters

##### x?

`number` = `0`

##### y?

`number` = `0`

##### z?

`number` = `0`

##### angle?

`number` = `0`

#### Returns

`this`

***

### rotateSelf()

> **rotateSelf**(`x?`, `y?`, `z?`): `this`

Defined in: [canvas/src/matrix.ts:171](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L171)

#### Parameters

##### x?

`number` = `0`

##### y?

`number`

##### z?

`number`

#### Returns

`this`

***

### scale()

> **scale**(`x?`, `y?`, `z?`, `originX?`, `originY?`, `originZ?`): `DOMMatrix`

Defined in: [canvas/src/matrix.ts:116](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L116)

Scales around a point. `y` is `x` when it is left out.

#### Parameters

##### x?

`number` = `1`

##### y?

`number` = `x`

##### z?

`number` = `1`

##### originX?

`number` = `0`

##### originY?

`number` = `0`

##### originZ?

`number` = `0`

#### Returns

`DOMMatrix`

***

### scaleSelf()

> **scaleSelf**(`x?`, `y?`, `z?`, `originX?`, `originY?`, `originZ?`): `this`

Defined in: [canvas/src/matrix.ts:165](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L165)

#### Parameters

##### x?

`number` = `1`

##### y?

`number` = `x`

##### z?

`number` = `1`

##### originX?

`number` = `0`

##### originY?

`number` = `0`

##### originZ?

`number` = `0`

#### Returns

`this`

***

### skewX()

> **skewX**(`angle?`): `DOMMatrix`

Defined in: [canvas/src/matrix.ts:132](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L132)

Slants, by degrees.

#### Parameters

##### angle?

`number` = `0`

#### Returns

`DOMMatrix`

***

### skewXSelf()

> **skewXSelf**(`angle?`): `this`

Defined in: [canvas/src/matrix.ts:196](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L196)

#### Parameters

##### angle?

`number` = `0`

#### Returns

`this`

***

### skewY()

> **skewY**(`angle?`): `DOMMatrix`

Defined in: [canvas/src/matrix.ts:136](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L136)

#### Parameters

##### angle?

`number` = `0`

#### Returns

`DOMMatrix`

***

### skewYSelf()

> **skewYSelf**(`angle?`): `this`

Defined in: [canvas/src/matrix.ts:201](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L201)

#### Parameters

##### angle?

`number` = `0`

#### Returns

`this`

***

### toFloat32Array()

> **toFloat32Array**(): `Float32Array`

Defined in: [canvas/src/matrix.ts:222](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L222)

#### Returns

`Float32Array`

***

### toFloat64Array()

> **toFloat64Array**(): `Float64Array`

Defined in: [canvas/src/matrix.ts:226](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L226)

#### Returns

`Float64Array`

***

### toString()

> **toString**(): `string`

Defined in: [canvas/src/matrix.ts:231](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L231)

As CSS.

#### Returns

`string`

***

### transformPoint()

> **transformPoint**(`__namedParameters?`): [`DOMPoint`](DOMPoint.md)

Defined in: [canvas/src/matrix.ts:210](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L210)

#### Parameters

##### \_\_namedParameters?

`Partial`\<[`DOMPoint`](DOMPoint.md)\> = `{}`

#### Returns

[`DOMPoint`](DOMPoint.md)

***

### translate()

> **translate**(`x?`, `y?`, `z?`): `DOMMatrix`

Defined in: [canvas/src/matrix.ts:111](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L111)

#### Parameters

##### x?

`number` = `0`

##### y?

`number` = `0`

##### z?

`number` = `0`

#### Returns

`DOMMatrix`

***

### translateSelf()

> **translateSelf**(`x?`, `y?`, `z?`): `this`

Defined in: [canvas/src/matrix.ts:161](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L161)

#### Parameters

##### x?

`number` = `0`

##### y?

`number` = `0`

##### z?

`number` = `0`

#### Returns

`this`

***

### fromMatrix()

> `static` **fromMatrix**(`matrix`): `DOMMatrix`

Defined in: [canvas/src/matrix.ts:55](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/matrix.ts#L55)

#### Parameters

##### matrix

[`MatrixInit`](../interfaces/MatrixInit.md)

#### Returns

`DOMMatrix`
