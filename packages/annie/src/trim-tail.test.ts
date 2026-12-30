import { expect, test } from "vitest";

import { trimTail } from "./trim-tail";

/** An animation with one frame per character, which says what became of it. */
function animation(characters: string) {
  const state = { drawn: 0, stopped: false };
  async function* draw() {
    try {
      for (const character of characters) {
        state.drawn++;
        yield Buffer.from(character);
      }
    } finally {
      state.stopped = true;
    }
  }
  return { frames: draw(), state };
}

test.each([
  ["drops the copies at the end", "abccc", "abc"],
  ["keeps a pause halfway", "abbbc", "abbbc"],
  ["keeps a pause, but not the end", "aabbcbb", "aabbcb"],
  ["keeps an animation that moves until its end", "abc", "abc"],
  ["leaves one frame of a still", "aaaa", "a"],
  ["takes an animation without frames", "", ""],
])("trimTail %s", async (_, characters, expected) => {
  let left = "";
  for await (const frame of trimTail(animation(characters).frames)) {
    left += frame.toString();
  }
  expect(left).toBe(expected);
});

test("trimTail takes frames that share one buffer", async () => {
  async function* draw() {
    const buffer = Buffer.alloc(1);
    for (const character of "abbcc") {
      buffer.write(character);
      yield buffer;
    }
  }
  let left = "";
  for await (const frame of trimTail(draw())) left += frame.toString();
  expect(left).toBe("abbc");
});

test("trimTail hands a frame on before it asks for the next", async () => {
  const { frames, state } = animation("abc");
  await trimTail(frames).next();
  expect(state.drawn).toBe(1);
});

test("trimTail stops the animation when its reader does", async () => {
  const { frames, state } = animation("abc");
  for await (const _ of trimTail(frames)) break;
  expect(state.stopped).toBe(true);
});
