[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [annie/src](../README.md) / trimTail

# Function: trimTail()

> **trimTail**(`frames`): `AsyncGenerator`\<`Buffer`\<`ArrayBufferLike`\>\>

Defined in: [annie/src/trim-tail.ts:22](https://github.com/builtbyfew/effing/blob/main/packages/annie/src/trim-tail.ts#L22)

Trim the tail of an annie: the repeated frames at its end, but not those of a
pause halfway. FFS holds an annie's last frame until its layer ends, so an
effie looks the same without that tail.

Frames are compared by their bytes, as an encoder makes the same bytes from
the same pixels. Copies are held back, and follow after all once the picture
changes again.

When a stream is cancelled while the frames stay the same, the drawing goes
on until the picture changes again or the animation ends.

## Parameters

### frames

`AsyncIterable`\<`Buffer`\<`ArrayBufferLike`\>\>

Async iterator yielding PNG, JPEG or QOI frame buffers

## Returns

`AsyncGenerator`\<`Buffer`\<`ArrayBufferLike`\>\>

The frames up to and including the last one that differs from the
one before it

## Example

```ts
yield* trimTail(tween(90, async ({ upper }) => renderFrame(upper)));
```
