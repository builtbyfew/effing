import { describe, test, expect } from "vitest";
import { RollGroupsTransform } from "./mp4";

function box(type: string, ...content: (Buffer | string)[]): Buffer {
  const body = Buffer.concat(content.map((part) => Buffer.from(part)));
  const header = Buffer.alloc(8);
  header.writeUInt32BE(8 + body.length, 0);
  header.write(type, 4, "latin1");
  return Buffer.concat([header, body]);
}

const track = (media: string, stbl: Buffer) =>
  box("trak", box("tkhd"), box("mdia", box("minf", box(media), stbl)));
const ftyp = box("ftyp", "iso5");
const fragments = Buffer.concat([box("moof", "fragment"), box("mdat", "data")]);

const rollGroups = Buffer.concat([
  box(
    "sgpd",
    Buffer.from([1, 0, 0, 0]),
    "roll",
    Buffer.from([0, 0, 0, 2, 0, 0, 0, 1, 0xff, 0xff]),
  ),
  box("sbgp", Buffer.alloc(4), "roll", Buffer.alloc(4)),
]);

async function transform(input: Buffer, chunkSize: number): Promise<Buffer> {
  const stream = new RollGroupsTransform();
  for (let i = 0; i < input.length; i += chunkSize) {
    stream.write(input.subarray(i, i + chunkSize));
  }
  stream.end();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks);
}

describe("RollGroupsTransform", () => {
  test.each([1, 7, 1000])(
    "adds the roll groups to the sound track (chunks of %i bytes)",
    async (chunkSize) => {
      const file = (sound: Buffer) =>
        Buffer.concat([
          ftyp,
          box(
            "moov",
            box("mvhd"),
            track("vmhd", box("stbl", box("stsd", "avc1"))),
            track("smhd", sound),
            box("mvex"),
          ),
          fragments,
        ]);
      const stsd = box("stsd", "mp4a");

      expect(await transform(file(box("stbl", stsd)), chunkSize)).toEqual(
        file(box("stbl", stsd, rollGroups)),
      );
    },
  );

  test.each([
    [
      "an ordinary MP4",
      Buffer.concat([ftyp, box("mdat", "data"), box("moov")]),
    ],
    ["another format", Buffer.from("RIFF, or anything else")],
    [
      "a header that is cut off",
      Buffer.concat([ftyp, box("moov").subarray(4)]),
    ],
    [
      "a header it can't read",
      Buffer.concat([ftyp, box("moov", Buffer.alloc(12)), fragments]),
    ],
    [
      "a header of an unexpected size",
      Buffer.concat([ftyp, Buffer.alloc(4), Buffer.from("moov"), fragments]),
    ],
    ["a few bytes", Buffer.from("abc")],
    ["nothing", Buffer.alloc(0)],
    [
      "a sound track that has them",
      Buffer.concat([
        ftyp,
        box("moov", track("smhd", box("stbl", rollGroups))),
        fragments,
      ]),
    ],
  ])("leaves %s as it is", async (_name, input) => {
    expect(await transform(input, 5)).toEqual(input);
  });
});
