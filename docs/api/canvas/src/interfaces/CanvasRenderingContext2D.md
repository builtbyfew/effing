[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [canvas/src](../README.md) / CanvasRenderingContext2D

# Interface: CanvasRenderingContext2D

Defined in: [canvas/src/context.ts:35](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L35)

What a browser's `CanvasRenderingContext2D` is, with matrices that can turn
the canvas in 3D, and with errors where a browser draws something else than
was asked for or nothing at all: for a font that isn't there, or a value that
isn't one.

## Extends

- `Context`

## Properties

### canvas

> `readonly` **canvas**: [`Canvas`](Canvas.md)

Defined in: [canvas/src/context.ts:36](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L36)

## Accessors

### direction

#### Get Signature

> **get** **direction**(): [`Direction`](../type-aliases/Direction.md)

Defined in: [canvas/native/index.d.ts:133](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L133)

##### Returns

[`Direction`](../type-aliases/Direction.md)

#### Set Signature

> **set** **direction**(`value`): `void`

Defined in: [canvas/native/index.d.ts:134](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L134)

##### Parameters

###### value

[`Direction`](../type-aliases/Direction.md)

##### Returns

`void`

#### Inherited from

`Context.direction`

***

### fillStyle

#### Get Signature

> **get** **fillStyle**(): `string` \| [`CanvasGradient`](CanvasGradient.md) \| [`CanvasPattern`](CanvasPattern.md)

Defined in: [canvas/native/index.d.ts:73](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L73)

##### Returns

`string` \| [`CanvasGradient`](CanvasGradient.md) \| [`CanvasPattern`](CanvasPattern.md)

#### Set Signature

> **set** **fillStyle**(`value`): `void`

Defined in: [canvas/native/index.d.ts:74](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L74)

##### Parameters

###### value

`string` \| [`CanvasGradient`](CanvasGradient.md) \| [`CanvasPattern`](CanvasPattern.md)

##### Returns

`void`

#### Inherited from

`Context.fillStyle`

***

### filter

#### Get Signature

> **get** **filter**(): `string`

Defined in: [canvas/native/index.d.ts:101](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L101)

##### Returns

`string`

#### Set Signature

> **set** **filter**(`value`): `void`

Defined in: [canvas/native/index.d.ts:102](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L102)

##### Parameters

###### value

`string`

##### Returns

`void`

#### Inherited from

`Context.filter`

***

### font

#### Get Signature

> **get** **font**(): `string`

Defined in: [canvas/native/index.d.ts:121](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L121)

##### Returns

`string`

#### Set Signature

> **set** **font**(`value`): `void`

Defined in: [canvas/native/index.d.ts:122](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L122)

##### Parameters

###### value

`string`

##### Returns

`void`

#### Inherited from

`Context.font`

***

### fontKerning

#### Get Signature

> **get** **fontKerning**(): [`FontKerning`](../type-aliases/FontKerning.md)

Defined in: [canvas/native/index.d.ts:127](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L127)

##### Returns

[`FontKerning`](../type-aliases/FontKerning.md)

#### Set Signature

> **set** **fontKerning**(`value`): `void`

Defined in: [canvas/native/index.d.ts:128](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L128)

##### Parameters

###### value

[`FontKerning`](../type-aliases/FontKerning.md)

##### Returns

`void`

#### Inherited from

`Context.fontKerning`

***

### fontStretch

#### Get Signature

> **get** **fontStretch**(): `string`

Defined in: [canvas/native/index.d.ts:129](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L129)

##### Returns

`string`

#### Set Signature

> **set** **fontStretch**(`value`): `void`

Defined in: [canvas/native/index.d.ts:130](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L130)

##### Parameters

###### value

`string`

##### Returns

`void`

#### Inherited from

`Context.fontStretch`

***

### fontVariantCaps

#### Get Signature

> **get** **fontVariantCaps**(): `string`

Defined in: [canvas/native/index.d.ts:131](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L131)

##### Returns

`string`

#### Set Signature

> **set** **fontVariantCaps**(`value`): `void`

Defined in: [canvas/native/index.d.ts:132](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L132)

##### Parameters

###### value

`string`

##### Returns

`void`

#### Inherited from

`Context.fontVariantCaps`

***

### globalAlpha

#### Get Signature

> **get** **globalAlpha**(): `number`

Defined in: [canvas/native/index.d.ts:77](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L77)

##### Returns

`number`

#### Set Signature

> **set** **globalAlpha**(`alpha`): `void`

Defined in: [canvas/native/index.d.ts:78](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L78)

##### Parameters

###### alpha

`number`

##### Returns

`void`

#### Inherited from

`Context.globalAlpha`

***

### globalCompositeOperation

#### Get Signature

> **get** **globalCompositeOperation**(): [`CompositeOperation`](../type-aliases/CompositeOperation.md)

Defined in: [canvas/native/index.d.ts:79](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L79)

##### Returns

[`CompositeOperation`](../type-aliases/CompositeOperation.md)

#### Set Signature

> **set** **globalCompositeOperation**(`value`): `void`

Defined in: [canvas/native/index.d.ts:80](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L80)

##### Parameters

###### value

[`CompositeOperation`](../type-aliases/CompositeOperation.md)

##### Returns

`void`

#### Inherited from

`Context.globalCompositeOperation`

***

### imageSmoothingEnabled

#### Get Signature

> **get** **imageSmoothingEnabled**(): `boolean`

Defined in: [canvas/native/index.d.ts:103](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L103)

##### Returns

`boolean`

#### Set Signature

> **set** **imageSmoothingEnabled**(`enabled`): `void`

Defined in: [canvas/native/index.d.ts:104](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L104)

##### Parameters

###### enabled

`boolean`

##### Returns

`void`

#### Inherited from

`Context.imageSmoothingEnabled`

***

### imageSmoothingQuality

#### Get Signature

> **get** **imageSmoothingQuality**(): [`SmoothingQuality`](../type-aliases/SmoothingQuality.md)

Defined in: [canvas/native/index.d.ts:105](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L105)

##### Returns

[`SmoothingQuality`](../type-aliases/SmoothingQuality.md)

#### Set Signature

> **set** **imageSmoothingQuality**(`value`): `void`

Defined in: [canvas/native/index.d.ts:106](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L106)

##### Parameters

###### value

[`SmoothingQuality`](../type-aliases/SmoothingQuality.md)

##### Returns

`void`

#### Inherited from

`Context.imageSmoothingQuality`

***

### letterSpacing

#### Get Signature

> **get** **letterSpacing**(): `string`

Defined in: [canvas/native/index.d.ts:123](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L123)

##### Returns

`string`

#### Set Signature

> **set** **letterSpacing**(`value`): `void`

Defined in: [canvas/native/index.d.ts:124](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L124)

##### Parameters

###### value

`string`

##### Returns

`void`

#### Inherited from

`Context.letterSpacing`

***

### lineCap

#### Get Signature

> **get** **lineCap**(): [`LineCap`](../type-aliases/LineCap.md)

Defined in: [canvas/native/index.d.ts:83](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L83)

##### Returns

[`LineCap`](../type-aliases/LineCap.md)

#### Set Signature

> **set** **lineCap**(`value`): `void`

Defined in: [canvas/native/index.d.ts:84](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L84)

##### Parameters

###### value

[`LineCap`](../type-aliases/LineCap.md)

##### Returns

`void`

#### Inherited from

`Context.lineCap`

***

### lineDashOffset

#### Get Signature

> **get** **lineDashOffset**(): `number`

Defined in: [canvas/native/index.d.ts:89](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L89)

##### Returns

`number`

#### Set Signature

> **set** **lineDashOffset**(`offset`): `void`

Defined in: [canvas/native/index.d.ts:90](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L90)

##### Parameters

###### offset

`number`

##### Returns

`void`

#### Inherited from

`Context.lineDashOffset`

***

### lineJoin

#### Get Signature

> **get** **lineJoin**(): [`LineJoin`](../type-aliases/LineJoin.md)

Defined in: [canvas/native/index.d.ts:85](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L85)

##### Returns

[`LineJoin`](../type-aliases/LineJoin.md)

#### Set Signature

> **set** **lineJoin**(`value`): `void`

Defined in: [canvas/native/index.d.ts:86](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L86)

##### Parameters

###### value

[`LineJoin`](../type-aliases/LineJoin.md)

##### Returns

`void`

#### Inherited from

`Context.lineJoin`

***

### lineWidth

#### Get Signature

> **get** **lineWidth**(): `number`

Defined in: [canvas/native/index.d.ts:81](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L81)

##### Returns

`number`

#### Set Signature

> **set** **lineWidth**(`width`): `void`

Defined in: [canvas/native/index.d.ts:82](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L82)

##### Parameters

###### width

`number`

##### Returns

`void`

#### Inherited from

`Context.lineWidth`

***

### miterLimit

#### Get Signature

> **get** **miterLimit**(): `number`

Defined in: [canvas/native/index.d.ts:87](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L87)

##### Returns

`number`

#### Set Signature

> **set** **miterLimit**(`limit`): `void`

Defined in: [canvas/native/index.d.ts:88](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L88)

##### Parameters

###### limit

`number`

##### Returns

`void`

#### Inherited from

`Context.miterLimit`

***

### shadowBlur

#### Get Signature

> **get** **shadowBlur**(): `number`

Defined in: [canvas/native/index.d.ts:99](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L99)

##### Returns

`number`

#### Set Signature

> **set** **shadowBlur**(`blur`): `void`

Defined in: [canvas/native/index.d.ts:100](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L100)

##### Parameters

###### blur

`number`

##### Returns

`void`

#### Inherited from

`Context.shadowBlur`

***

### shadowColor

#### Get Signature

> **get** **shadowColor**(): `string`

Defined in: [canvas/native/index.d.ts:93](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L93)

##### Returns

`string`

#### Set Signature

> **set** **shadowColor**(`value`): `void`

Defined in: [canvas/native/index.d.ts:94](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L94)

##### Parameters

###### value

`string`

##### Returns

`void`

#### Inherited from

`Context.shadowColor`

***

### shadowOffsetX

#### Get Signature

> **get** **shadowOffsetX**(): `number`

Defined in: [canvas/native/index.d.ts:95](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L95)

##### Returns

`number`

#### Set Signature

> **set** **shadowOffsetX**(`offset`): `void`

Defined in: [canvas/native/index.d.ts:96](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L96)

##### Parameters

###### offset

`number`

##### Returns

`void`

#### Inherited from

`Context.shadowOffsetX`

***

### shadowOffsetY

#### Get Signature

> **get** **shadowOffsetY**(): `number`

Defined in: [canvas/native/index.d.ts:97](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L97)

##### Returns

`number`

#### Set Signature

> **set** **shadowOffsetY**(`offset`): `void`

Defined in: [canvas/native/index.d.ts:98](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L98)

##### Parameters

###### offset

`number`

##### Returns

`void`

#### Inherited from

`Context.shadowOffsetY`

***

### strokeStyle

#### Get Signature

> **get** **strokeStyle**(): `string` \| [`CanvasGradient`](CanvasGradient.md) \| [`CanvasPattern`](CanvasPattern.md)

Defined in: [canvas/native/index.d.ts:75](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L75)

##### Returns

`string` \| [`CanvasGradient`](CanvasGradient.md) \| [`CanvasPattern`](CanvasPattern.md)

#### Set Signature

> **set** **strokeStyle**(`value`): `void`

Defined in: [canvas/native/index.d.ts:76](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L76)

##### Parameters

###### value

`string` \| [`CanvasGradient`](CanvasGradient.md) \| [`CanvasPattern`](CanvasPattern.md)

##### Returns

`void`

#### Inherited from

`Context.strokeStyle`

***

### textAlign

#### Get Signature

> **get** **textAlign**(): [`TextAlign`](../type-aliases/TextAlign.md)

Defined in: [canvas/native/index.d.ts:107](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L107)

##### Returns

[`TextAlign`](../type-aliases/TextAlign.md)

#### Set Signature

> **set** **textAlign**(`value`): `void`

Defined in: [canvas/native/index.d.ts:108](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L108)

##### Parameters

###### value

[`TextAlign`](../type-aliases/TextAlign.md)

##### Returns

`void`

#### Inherited from

`Context.textAlign`

***

### textBaseline

#### Get Signature

> **get** **textBaseline**(): [`TextBaseline`](../type-aliases/TextBaseline.md)

Defined in: [canvas/native/index.d.ts:109](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L109)

##### Returns

[`TextBaseline`](../type-aliases/TextBaseline.md)

#### Set Signature

> **set** **textBaseline**(`value`): `void`

Defined in: [canvas/native/index.d.ts:110](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L110)

##### Parameters

###### value

[`TextBaseline`](../type-aliases/TextBaseline.md)

##### Returns

`void`

#### Inherited from

`Context.textBaseline`

***

### wordSpacing

#### Get Signature

> **get** **wordSpacing**(): `string`

Defined in: [canvas/native/index.d.ts:125](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L125)

##### Returns

`string`

#### Set Signature

> **set** **wordSpacing**(`value`): `void`

Defined in: [canvas/native/index.d.ts:126](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L126)

##### Parameters

###### value

`string`

##### Returns

`void`

#### Inherited from

`Context.wordSpacing`

## Methods

### arc()

> **arc**(`x`, `y`, `radius`, `start`, `end`, `counterclockwise?`): `void`

Defined in: [canvas/native/index.d.ts:143](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L143)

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

#### Inherited from

`Context.arc`

***

### arcTo()

> **arcTo**(`x1`, `y1`, `x2`, `y2`, `radius`): `void`

Defined in: [canvas/native/index.d.ts:142](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L142)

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

#### Inherited from

`Context.arcTo`

***

### beginPath()

> **beginPath**(): `void`

Defined in: [canvas/native/index.d.ts:153](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L153)

#### Returns

`void`

#### Inherited from

`Context.beginPath`

***

### bezierCurveTo()

> **bezierCurveTo**(`x1`, `y1`, `x2`, `y2`, `x`, `y`): `void`

Defined in: [canvas/native/index.d.ts:141](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L141)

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

#### Inherited from

`Context.bezierCurveTo`

***

### clearRect()

> **clearRect**(`x`, `y`, `width`, `height`): `void`

Defined in: [canvas/native/index.d.ts:162](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L162)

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

#### Inherited from

`Context.clearRect`

***

### clip()

#### Call Signature

> **clip**(`rule?`): `void`

Defined in: [canvas/src/context.ts:81](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L81)

##### Parameters

###### rule?

`FillRule`

##### Returns

`void`

##### Overrides

`Context.clip`

#### Call Signature

> **clip**(`path`, `rule?`): `void`

Defined in: [canvas/src/context.ts:82](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L82)

##### Parameters

###### path

[`Path2D`](../classes/Path2D.md)

###### rule?

`FillRule`

##### Returns

`void`

##### Overrides

`Context.clip`

***

### closePath()

> **closePath**(): `void`

Defined in: [canvas/native/index.d.ts:147](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L147)

#### Returns

`void`

#### Inherited from

`Context.closePath`

***

### createConicGradient()

> **createConicGradient**(`start`, `x`, `y`): [`CanvasGradient`](CanvasGradient.md)

Defined in: [canvas/native/index.d.ts:113](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L113)

#### Parameters

##### start

`number`

##### x

`number`

##### y

`number`

#### Returns

[`CanvasGradient`](CanvasGradient.md)

#### Inherited from

`Context.createConicGradient`

***

### createImageData()

#### Call Signature

> **createImageData**(`width`, `height`): [`ImageData`](../classes/ImageData.md)

Defined in: [canvas/src/context.ts:285](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L285)

##### Parameters

###### width

`number`

###### height

`number`

##### Returns

[`ImageData`](../classes/ImageData.md)

#### Call Signature

> **createImageData**(`like`): [`ImageData`](../classes/ImageData.md)

Defined in: [canvas/src/context.ts:286](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L286)

##### Parameters

###### like

[`ImageData`](../classes/ImageData.md)

##### Returns

[`ImageData`](../classes/ImageData.md)

***

### createLinearGradient()

> **createLinearGradient**(`x0`, `y0`, `x1`, `y1`): [`CanvasGradient`](CanvasGradient.md)

Defined in: [canvas/native/index.d.ts:111](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L111)

#### Parameters

##### x0

`number`

##### y0

`number`

##### x1

`number`

##### y1

`number`

#### Returns

[`CanvasGradient`](CanvasGradient.md)

#### Inherited from

`Context.createLinearGradient`

***

### createPattern()

> **createPattern**(`image`, `repetition?`): [`CanvasPattern`](CanvasPattern.md)

Defined in: [canvas/src/context.ts:261](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L261)

#### Parameters

##### image

[`Canvas`](Canvas.md) \| [`Image`](Image.md)

##### repetition?

[`Repetition`](../type-aliases/Repetition.md) \| `null`

#### Returns

[`CanvasPattern`](CanvasPattern.md)

***

### createRadialGradient()

> **createRadialGradient**(`x0`, `y0`, `r0`, `x1`, `y1`, `r1`): [`CanvasGradient`](CanvasGradient.md)

Defined in: [canvas/native/index.d.ts:112](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L112)

#### Parameters

##### x0

`number`

##### y0

`number`

##### r0

`number`

##### x1

`number`

##### y1

`number`

##### r1

`number`

#### Returns

[`CanvasGradient`](CanvasGradient.md)

#### Inherited from

`Context.createRadialGradient`

***

### drawImage()

#### Call Signature

> **drawImage**(`image`, `x`, `y`): `void`

Defined in: [canvas/src/context.ts:237](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L237)

##### Parameters

###### image

[`Canvas`](Canvas.md) \| [`Image`](Image.md)

###### x

`number`

###### y

`number`

##### Returns

`void`

#### Call Signature

> **drawImage**(`image`, `x`, `y`, `width`, `height`): `void`

Defined in: [canvas/src/context.ts:238](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L238)

##### Parameters

###### image

[`Canvas`](Canvas.md) \| [`Image`](Image.md)

###### x

`number`

###### y

`number`

###### width

`number`

###### height

`number`

##### Returns

`void`

#### Call Signature

> **drawImage**(`image`, `fromX`, `fromY`, `fromWidth`, `fromHeight`, `x`, `y`, `width`, `height`): `void`

Defined in: [canvas/src/context.ts:246](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L246)

Draws a part of the image.

##### Parameters

###### image

[`Canvas`](Canvas.md) \| [`Image`](Image.md)

###### fromX

`number`

###### fromY

`number`

###### fromWidth

`number`

###### fromHeight

`number`

###### x

`number`

###### y

`number`

###### width

`number`

###### height

`number`

##### Returns

`void`

***

### ellipse()

> **ellipse**(`x`, `y`, `radiusX`, `radiusY`, `rotation`, `start`, `end`, `counterclockwise?`): `void`

Defined in: [canvas/native/index.d.ts:144](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L144)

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

#### Inherited from

`Context.ellipse`

***

### fill()

#### Call Signature

> **fill**(`rule?`): `void`

Defined in: [canvas/src/context.ts:75](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L75)

Without a path these are about the current one.

##### Parameters

###### rule?

`FillRule`

##### Returns

`void`

##### Overrides

`Context.fill`

#### Call Signature

> **fill**(`path`, `rule?`): `void`

Defined in: [canvas/src/context.ts:76](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L76)

##### Parameters

###### path

[`Path2D`](../classes/Path2D.md)

###### rule?

`FillRule`

##### Returns

`void`

##### Overrides

`Context.fill`

***

### fillRect()

> **fillRect**(`x`, `y`, `width`, `height`): `void`

Defined in: [canvas/native/index.d.ts:160](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L160)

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

#### Inherited from

`Context.fillRect`

***

### fillText()

> **fillText**(`text`, `x`, `y`, `width?`): `void`

Defined in: [canvas/src/context.ts:112](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L112)

Draws an empty box for a character that no font has, an emoji included. It
can't wait for a font with a `unicodeRange`: see `fonts.load`.

#### Parameters

##### text

`string`

##### x

`number`

##### y

`number`

##### width?

`number` \| `null`

#### Returns

`void`

#### Overrides

`Context.fillText`

***

### getImageData()

> **getImageData**(`x`, `y`, `width`, `height`): [`ImageData`](../classes/ImageData.md)

Defined in: [canvas/src/context.ts:296](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L296)

With a negative size the rectangle goes to the left, or up.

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

[`ImageData`](../classes/ImageData.md)

***

### getLineDash()

> **getLineDash**(): `number`[]

Defined in: [canvas/native/index.d.ts:91](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L91)

#### Returns

`number`[]

#### Inherited from

`Context.getLineDash`

***

### getTransform()

> **getTransform**(): [`DOMMatrix`](../classes/DOMMatrix.md)

Defined in: [canvas/src/context.ts:40](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L40)

#### Returns

[`DOMMatrix`](../classes/DOMMatrix.md)

***

### isPointInPath()

#### Call Signature

> **isPointInPath**(`x`, `y`, `rule?`): `boolean`

Defined in: [canvas/src/context.ts:87](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L87)

##### Parameters

###### x

`number`

###### y

`number`

###### rule?

`FillRule`

##### Returns

`boolean`

##### Overrides

`Context.isPointInPath`

#### Call Signature

> **isPointInPath**(`path`, `x`, `y`, `rule?`): `boolean`

Defined in: [canvas/src/context.ts:88](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L88)

##### Parameters

###### path

[`Path2D`](../classes/Path2D.md)

###### x

`number`

###### y

`number`

###### rule?

`FillRule`

##### Returns

`boolean`

##### Overrides

`Context.isPointInPath`

***

### isPointInStroke()

#### Call Signature

> **isPointInStroke**(`x`, `y`): `boolean`

Defined in: [canvas/src/context.ts:100](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L100)

##### Parameters

###### x

`number`

###### y

`number`

##### Returns

`boolean`

##### Overrides

`Context.isPointInStroke`

#### Call Signature

> **isPointInStroke**(`path`, `x`, `y`): `boolean`

Defined in: [canvas/src/context.ts:101](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L101)

##### Parameters

###### path

[`Path2D`](../classes/Path2D.md)

###### x

`number`

###### y

`number`

##### Returns

`boolean`

##### Overrides

`Context.isPointInStroke`

***

### lineTo()

> **lineTo**(`x`, `y`): `void`

Defined in: [canvas/native/index.d.ts:139](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L139)

#### Parameters

##### x

`number`

##### y

`number`

#### Returns

`void`

#### Inherited from

`Context.lineTo`

***

### measureText()

> **measureText**(`text`): [`TextMetrics`](TextMetrics.md)

Defined in: [canvas/src/context.ts:138](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L138)

An emoji that no font has counts as the picture that `renderJsx` draws for
it, and `fillText` draws a box as wide. It can't wait for a font with a
`unicodeRange`: see `fonts.load`.

#### Parameters

##### text

`string`

#### Returns

[`TextMetrics`](TextMetrics.md)

#### Overrides

`Context.measureText`

***

### moveTo()

> **moveTo**(`x`, `y`): `void`

Defined in: [canvas/native/index.d.ts:138](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L138)

#### Parameters

##### x

`number`

##### y

`number`

#### Returns

`void`

#### Inherited from

`Context.moveTo`

***

### putImageData()

> **putImageData**(`image`, `x`, `y`, `partX?`, `partY?`, `partWidth?`, `partHeight?`): `void`

Defined in: [canvas/src/context.ts:307](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L307)

Puts pixels in place of what is there, or only those in a part of `image`.

#### Parameters

##### image

[`ImageData`](../classes/ImageData.md)

##### x

`number`

##### y

`number`

##### partX?

`number` = `0`

##### partY?

`number` = `0`

##### partWidth?

`number` = `image.width`

##### partHeight?

`number` = `image.height`

#### Returns

`void`

***

### quadraticCurveTo()

> **quadraticCurveTo**(`x1`, `y1`, `x`, `y`): `void`

Defined in: [canvas/native/index.d.ts:140](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L140)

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

#### Inherited from

`Context.quadraticCurveTo`

***

### rect()

> **rect**(`x`, `y`, `width`, `height`): `void`

Defined in: [canvas/native/index.d.ts:145](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L145)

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

#### Inherited from

`Context.rect`

***

### renderAverage()

> **renderAverage**(`samples`, `draw`): `Promise`\<`void`\>

Defined in: [canvas/src/context.ts:211](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L211)

Draws the average of many drawings, each a little different: for motion
blur, depth of field, soft shadows and blurry reflections. In OpenGL this
is what the accumulation buffer is for.

`draw` is called `samples` times, one after the other, and awaited. Each
time it gets a clean `ctx` to draw on in place of this one: transparent,
with nothing set but the matrix that this one has, and for that drawing
only. It also gets the number of the drawing, from 0. What differs is up to
you: the moment, the place of the camera or that of the lamp. The more
samples, the smoother the blur and the longer it takes: 16 is enough for
something that moves a little, 64 for a wide blur.

Await it before you go on with `ctx`, as with `renderJsx`. The average goes
on the canvas as `drawImage` would put it there: once, under the clip,
alpha, blending, filter and shadow that are set. Nothing is drawn when
`draw` fails.

#### Parameters

##### samples

`number`

##### draw

(`ctx`, `index`) => `unknown`

#### Returns

`Promise`\<`void`\>

#### Example

```ts
// A ball that moves by 120 pixels while the shutter is open.
await ctx.renderAverage(32, (ctx, i) => {
  ctx.fillStyle = "tomato";
  ctx.beginPath();
  ctx.arc(480 + 120 * (i / 32), 540, 80, 0, 2 * Math.PI);
  ctx.fill();
});
```

***

### renderJsx()

> **renderJsx**(`element`, `options?`): `Promise`\<`void`\>

Defined in: [canvas/src/context.ts:169](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L169)

Draws JSX, laid out and painted as Chrome does.

Await it before you go on with `ctx`, unlike the other methods: it may have
fonts and images to load, and it draws when it has them all. What is drawn
or set on `ctx` in the meantime comes first.

It starts at the origin of `ctx`, and goes under everything that is set
there: its matrix, which can turn it in 3D, clip, alpha, filter and shadow.
Nothing is drawn when something in it can't be: a style that doesn't exist,
a font that isn't there, a font or an image that doesn't load. A character
that no font has is drawn as an empty box, which `effing render` reports.

#### Parameters

##### element

[`JSXNode`](../type-aliases/JSXNode.md)

##### options?

[`RenderOptions`](RenderOptions.md) = `{}`

#### Returns

`Promise`\<`void`\>

#### Example

```tsx
const canvas = createCanvas(1080, 1080, { fonts });
const ctx = canvas.getContext("2d");
await ctx.renderJsx(<Card />);
const png = await canvas.encode("png");
```

***

### reset()

> **reset**(): `void`

Defined in: [canvas/native/index.d.ts:152](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L152)

Makes the canvas as it was when it was new.

#### Returns

`void`

#### Inherited from

`Context.reset`

***

### resetTransform()

> **resetTransform**(): `void`

Defined in: [canvas/src/context.ts:71](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L71)

#### Returns

`void`

***

### restore()

> **restore**(): `void`

Defined in: [canvas/native/index.d.ts:150](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L150)

#### Returns

`void`

#### Inherited from

`Context.restore`

***

### rotate()

> **rotate**(`angle`): `void`

Defined in: [canvas/native/index.d.ts:137](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L137)

#### Parameters

##### angle

`number`

#### Returns

`void`

#### Inherited from

`Context.rotate`

***

### roundRect()

> **roundRect**(`x`, `y`, `width`, `height`, `radii?`): `void`

Defined in: [canvas/native/index.d.ts:146](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L146)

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

`number` \| [`CornerRadius`](CornerRadius.md) \| (`number` \| [`CornerRadius`](CornerRadius.md))[]

#### Returns

`void`

#### Inherited from

`Context.roundRect`

***

### save()

> **save**(): `void`

Defined in: [canvas/native/index.d.ts:149](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L149)

#### Returns

`void`

#### Inherited from

`Context.save`

***

### scale()

> **scale**(`x`, `y`): `void`

Defined in: [canvas/native/index.d.ts:136](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L136)

#### Parameters

##### x

`number`

##### y

`number`

#### Returns

`void`

#### Inherited from

`Context.scale`

***

### setLineDash()

> **setLineDash**(`lengths`): `void`

Defined in: [canvas/native/index.d.ts:92](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L92)

#### Parameters

##### lengths

`number`[]

#### Returns

`void`

#### Inherited from

`Context.setLineDash`

***

### setTransform()

#### Call Signature

> **setTransform**(`matrix?`): `void`

Defined in: [canvas/src/context.ts:44](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L44)

##### Parameters

###### matrix?

[`MatrixInit`](MatrixInit.md)

##### Returns

`void`

#### Call Signature

> **setTransform**(`a`, `b`, `c`, `d`, `e`, `f`): `void`

Defined in: [canvas/src/context.ts:45](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L45)

##### Parameters

###### a

`number`

###### b

`number`

###### c

`number`

###### d

`number`

###### e

`number`

###### f

`number`

##### Returns

`void`

***

### stroke()

> **stroke**(`path?`): `void`

Defined in: [canvas/native/index.d.ts:156](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L156)

#### Parameters

##### path?

[`Path2D`](../classes/Path2D.md) \| `null`

#### Returns

`void`

#### Inherited from

`Context.stroke`

***

### strokeRect()

> **strokeRect**(`x`, `y`, `width`, `height`): `void`

Defined in: [canvas/native/index.d.ts:161](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L161)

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

#### Inherited from

`Context.strokeRect`

***

### strokeText()

> **strokeText**(`text`, `x`, `y`, `width?`): `void`

Defined in: [canvas/src/context.ts:123](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L123)

The same with only the outlines of the letters.

#### Parameters

##### text

`string`

##### x

`number`

##### y

`number`

##### width?

`number` \| `null`

#### Returns

`void`

#### Overrides

`Context.strokeText`

***

### transform()

#### Call Signature

> **transform**(`matrix`): `void`

Defined in: [canvas/src/context.ts:58](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L58)

Unlike a browser's, this also takes a matrix, which can be a 3D one.

##### Parameters

###### matrix

[`MatrixInit`](MatrixInit.md)

##### Returns

`void`

#### Call Signature

> **transform**(`a`, `b`, `c`, `d`, `e`, `f`): `void`

Defined in: [canvas/src/context.ts:59](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/context.ts#L59)

Unlike a browser's, this also takes a matrix, which can be a 3D one.

##### Parameters

###### a

`number`

###### b

`number`

###### c

`number`

###### d

`number`

###### e

`number`

###### f

`number`

##### Returns

`void`

***

### translate()

> **translate**(`x`, `y`): `void`

Defined in: [canvas/native/index.d.ts:135](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L135)

#### Parameters

##### x

`number`

##### y

`number`

#### Returns

`void`

#### Inherited from

`Context.translate`
