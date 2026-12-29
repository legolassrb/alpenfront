/** A 3x5 pixel font. Each digit is one row of a letter, read as three bits. */
const GLYPHS: Record<string, string> = {
  A: "25755", B: "65656", C: "34443", D: "65556", E: "74647", F: "74644", G: "34553", H: "55755",
  I: "72227", J: "11152", K: "55655", L: "44447", M: "57755", N: "65555", O: "25552", P: "65644",
  Q: "25563", R: "65655", S: "34216", T: "72222", U: "55557", V: "55552", W: "55775", X: "55255",
  Y: "55222", Z: "71247",
  0: "75557", 1: "26227", 2: "71747", 3: "71317", 4: "55711", 5: "74717", 6: "74757", 7: "71122",
  8: "75757", 9: "75717", "-": "00700", ":": "02020", ".": "00002", "!": "22202",
};

export function textWidth(text: string, scale = 1): number {
  return (text.length * 4 - 1) * scale;
}

/** Draws capital letters, digits and basic punctuation with a small shadow. */
export function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  scale = 1,
): void {
  for (const [offset, fill] of [[scale, "#0b0b1e"], [0, color]] as const) {
    ctx.fillStyle = fill;
    [...text.toUpperCase()].forEach((letter, index) => {
      [...(GLYPHS[letter] ?? "")].forEach((bits, row) => {
        for (let column = 0; column < 3; column++) {
          if (Number(bits) & (4 >> column)) {
            const left = x + (index * 4 + column) * scale + offset;
            ctx.fillRect(left, y + row * scale + offset, scale, scale);
          }
        }
      });
    });
  }
}
