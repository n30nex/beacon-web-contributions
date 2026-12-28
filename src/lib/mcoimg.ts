import { base91Decode, base91Encode } from "../../third_party/mcoimg/base91";
import { PaletteProfileName } from "../../third_party/mcoimg/v3/constants";
import { decodeV3AppPayload, type McoImageV3 } from "../../third_party/mcoimg/v3/decoder";
import { v3ToRgba } from "../../third_party/mcoimg/v3/rgba";
import { collectV4Captions } from "../../third_party/mcoimg/v4/captions";
import { decodeV4Body } from "../../third_party/mcoimg/v4/decoder";
import type { McoImageV4Document } from "../../third_party/mcoimg/v4/model";
import { paintMcoImageV4 } from "../../third_party/mcoimg/v4/paint";

type Picture =
  | { format: "im3"; image: McoImageV3; caption: string }
  | { format: "im4"; image: McoImageV4Document; caption: string };

// Keep the decoded data out of row state. A maximum-size document can include 262,144 raster pixels.
const recent = new Map<string, Picture | null>();

function parse(text: string): Picture | null {
  try {
    const body = text.slice(4);
    const bytes = base91Decode(body);
    // A partial Base91 tail can otherwise silently become a valid last byte.
    if (base91Encode(bytes) !== body) return null;
    if (text.startsWith("im3:")) {
      return { format: "im3", image: decodeV3AppPayload(bytes), caption: "" };
    }
    const { document } = decodeV4Body(bytes);
    return { format: "im4", image: document, caption: collectV4Captions(document).join(" · ") };
  } catch {
    return null;
  }
}

export function readPicture(input: string): Picture | null {
  const text = input.trim();
  if (text.length > 512 || !/^im(?:3:.{6,}|4:.{5,})$/.test(text)) return null;
  const cached = recent.get(text);
  const picture = cached === undefined ? parse(text) : cached;
  recent.delete(text);
  recent.set(text, picture);
  if (recent.size > 8) {
    const first = recent.keys().next();
    if (!first.done) recent.delete(first.value);
  }
  return picture;
}

// Validate the whole body before hiding raw text. Allocate the drawing surface only on reveal.
export function pictureInfo(text: string) {
  const value = readPicture(text);
  if (!value) return null;
  const { width, height, paletteProfile } = value.image;
  return { width, height, format: value.format, profile: PaletteProfileName[paletteProfile], caption: value.caption };
}

export function drawPicture(canvas: HTMLCanvasElement, text: string, scale: number): boolean {
  try {
    const value = readPicture(text);
    if (!value) return false;
    const { width, height } = value.image;
    const multiplier = value.format === "im3" ? 1 : scale;
    canvas.width = width * multiplier;
    canvas.height = height * multiplier;
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;

    if (value.format === "im3") {
      const pixels = ctx.createImageData(width, height);
      pixels.data.set(v3ToRgba(value.image));
      ctx.putImageData(pixels, 0, 0);
    } else {
      paintMcoImageV4(ctx, value.image, {
        pixelWidth: canvas.width,
        pixelHeight: canvas.height,
        fontFamily: getComputedStyle(canvas).fontFamily,
      });
    }
    return true;
  } catch {
    return false;
  }
}
