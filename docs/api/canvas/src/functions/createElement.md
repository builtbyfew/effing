[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [canvas/src](../README.md) / createElement

# Function: createElement()

> **createElement**(`type`, `props`, ...`children`): [`JSXElement`](../interfaces/JSXElement.md)

Defined in: [canvas/src/jsx/jsx-runtime.ts:27](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/jsx-runtime.ts#L27)

What the compiler has to use for an element with a `key` after a spread, as
`<Card {...card} key={card.id} />`. It imports this from the package itself.

## Parameters

### type

`unknown`

### props

`object` \| `null`

### children

...[`JSXNode`](../type-aliases/JSXNode.md)[]

## Returns

[`JSXElement`](../interfaces/JSXElement.md)
