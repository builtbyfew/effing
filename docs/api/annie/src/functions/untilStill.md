[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [annie/src](../README.md) / untilStill

# Function: untilStill()

> **untilStill**(`frames`): `AsyncGenerator`\<`Buffer`\<`ArrayBufferLike`\>\>

Defined in: [annie/src/until-still.ts:19](https://github.com/builtbyfew/effing/blob/main/packages/annie/src/until-still.ts#L19)

End an annie at its last change, by leaving out the copies of a frame at the
end. FFS holds an annie's last frame until its layer ends, so an effie looks
the same without them.

Frames are compared by their bytes, as an encoder makes the same bytes from
the same pixels. Copies are held back, and follow after all once the picture
changes again, so a pause halfway keeps its length.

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
yield* untilStill(tween(90, async ({ upper }) => renderFrame(upper)));
```
