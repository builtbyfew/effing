import { Transform } from "stream";
import type { TransformCallback } from "stream";

/**
 * The boxes that say that an AAC packet needs the one before it to decode: an
 * `sgpd` with a roll distance of -1, and an `sbgp` that applies it to none of
 * the header's samples, as they are all in the fragments.
 */
const ROLL_GROUPS = Buffer.concat([
  box("sgpd", Buffer.from("01000000726f6c6c0000000200000001ffff", "hex")),
  box("sbgp", Buffer.from("00000000726f6c6c00000000", "hex")),
]);

function box(type: string, content: Buffer): Buffer {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(8 + content.length, 0);
  header.write(type, 4, "latin1");
  return Buffer.concat([header, content]);
}

/** The boxes in `content`. Throws if it isn't made up of whole boxes. */
function* boxesIn(content: Buffer) {
  let offset = 0;
  while (offset < content.length) {
    const size = content.readUInt32BE(offset);
    // 0 (to the end) and 1 (a 64-bit size) aren't used in FFmpeg's header.
    if (size < 8 || offset + size > content.length) {
      throw new RangeError(`Unexpected MP4 box size: ${size}`);
    }
    yield {
      type: content.toString("latin1", offset + 4, offset + 8),
      content: content.subarray(offset + 8, offset + size),
    };
    offset += size;
  }
}

/** `content` (of a `moov`) with ROLL_GROUPS in the sound track's `stbl`. */
function addRollGroups(content: Buffer): Buffer {
  const boxes = [...boxesIn(content)];
  const isSound = boxes.some(({ type }) => type === "smhd");
  return Buffer.concat(
    boxes.map(({ type, content }) => {
      if (type === "trak" || type === "mdia" || type === "minf") {
        return box(type, addRollGroups(content));
      }
      if (type === "stbl" && isSound && !content.includes("sbgp")) {
        return box(type, Buffer.concat([content, ROLL_GROUPS]));
      }
      return box(type, content);
    }),
  );
}

/**
 * FFmpeg's output with ROLL_GROUPS in its header, or undefined while `head`
 * doesn't hold the whole header yet.
 */
function patchHead(head: Buffer): Buffer | undefined {
  let offset = 0;
  for (const type of ["ftyp", "moov"]) {
    if (head.length < offset + 8) return undefined;
    // Not a fragmented MP4: leave it as it is.
    if (head.toString("latin1", offset + 4, offset + 8) !== type) return head;
    const end = offset + head.readUInt32BE(offset);
    if (end < offset + 8) return head;
    if (head.length < end) return undefined;
    if (type === "moov") {
      let content: Buffer;
      try {
        content = addRollGroups(head.subarray(offset + 8, end));
      } catch {
        // Not worth failing the render for.
        return head;
      }
      return Buffer.concat([
        head.subarray(0, offset),
        box(type, content),
        head.subarray(end),
      ]);
    }
    offset = end;
  }
  return head;
}

/**
 * Passes FFmpeg's output through, adding ROLL_GROUPS to the header of a
 * fragmented MP4 with AAC sound. FFmpeg leaves them out of a header without
 * samples, and Apple's players (Safari, QuickTime) then skip 2112 samples on
 * top of the encoder's priming, so that they play the sound about 45 ms early.
 *
 * What follows the header moves by the size of ROLL_GROUPS, so nothing in the
 * file may count from its start: that takes the movflags `default_base_moof`,
 * and `skip_trailer`, which leaves out the index of the fragments.
 */
export class RollGroupsTransform extends Transform {
  /** The output so far, until it holds the whole header. */
  private head: Buffer | undefined = Buffer.alloc(0);

  override _transform(
    chunk: Buffer,
    _encoding: BufferEncoding,
    callback: TransformCallback,
  ): void {
    if (this.head === undefined) {
      callback(null, chunk);
      return;
    }
    this.head = Buffer.concat([this.head, chunk]);
    const patched = patchHead(this.head);
    if (patched !== undefined) this.head = undefined;
    callback(null, patched);
  }

  override _flush(callback: TransformCallback): void {
    callback(null, this.head);
  }
}
