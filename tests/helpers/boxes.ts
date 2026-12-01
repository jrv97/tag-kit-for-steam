import { vi } from "vitest";

/** Boxes in viewport pixels as `getBoundingClientRect` reads them: x, y, width and height. */
const BOXES = {
  /** An image box with no size yet, or one in a hidden tab. */
  none: [0, 0, 0, 0],
  /** An image too small for a badge. */
  small: [0, 0, 120, 45],
  /** An image of the compact text tier. */
  textTier: [0, 0, 231, 87],
  /** A store deal label in the text tier image's top-left corner. */
  labelOnImage: [6, 6, 120.4, 19],
  /** The same label after a font swap made it wider. */
  labelWide: [6, 6, 150.6, 19],
  /** The same label in the image's top-right corner, as on a right-to-left page. */
  labelOnImageEnd: [104.6, 6, 120.4, 19],
  /** A label under the image. */
  labelBelow: [6, 90, 120, 19],
  /** A label beside the image, past its inline start. */
  labelBeside: [-130, 6, 120, 19],
  /** A wishlist flag over the image's top-left corner, deeper in than a deal label. */
  flagOnImage: [20, 14, 64, 19],
  /** The same flag in the image's top-right corner, as on a right-to-left page. */
  flagOnImageEnd: [147, 14, 64, 19],
  /** Store text over the image's block-end half, as a price. */
  textLow: [6, 60, 120, 19],
  /** Store text that starts in the image's inline-start half and crosses its middle. */
  textMid: [100, 6, 40, 19],
  /** Store text in the image's inline-end half, where the chips sit. */
  textEnd: [150, 6, 60, 19],
  /** Text one pixel square, as a visually hidden label for screen readers. */
  dot: [6, 6, 1, 1],
} as const;

/** A fresh `DOMRect` of the named box. */
export function box(name: keyof typeof BOXES): DOMRect {
  const [x, y, width, height] = BOXES[name];
  return new DOMRect(x, y, width, height);
}

/** The boxes of words as a range over them reads them, by text node. */
const wordBoxes = new WeakMap<Node, DOMRect>();

/** Gives the words of `text` the box `rect`, as a range over them measures it. */
export function measureWords(text: Text, rect: DOMRect): void {
  wordBoxes.set(text, rect);
  vi.spyOn(Range.prototype, "getBoundingClientRect").mockImplementation(function(this: Range) {
    return wordBoxes.get(this.startContainer) ?? new DOMRect();
  });
}
