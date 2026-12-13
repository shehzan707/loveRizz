import QRCode from "qrcode";
import jsQR from "jsqr";
export function qrDesign(url: string, heart: boolean) {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: "H" });
  const n = modules.size,
    margin = heart ? Math.ceil(n * 0.65) : 4,
    size = 2 * margin + n;
  const rows = Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => {
      const col = x - margin,
        row = y - margin;
      if (col >= 0 && row >= 0 && col < n && row < n) return modules.get(row, col) ? 1 : 0;
      if (!heart || (col >= -5 && row >= -5 && col < n + 5 && row < n + 5)) return 0;
      const a = ((x + 0.5) / size - 0.5) * 2.4,
        b = (0.54 - (y + 0.5) / size) * 2.4;
      const shape = (a * a + b * b - 1) ** 3 - a * a * b ** 3;
      return shape < 0 && (shape > -0.045 || (x * 73 + y * 19 + x * y * 23) % 11 < 5) ? 2 : 0;
    }),
  );
  const color = heart ? "#792340" : "#181217";
  function render(mode: number) {
    const scale = 6,
      w = size * scale;
    const pixels = new Uint8ClampedArray(w * w * 4).fill(255);
    let path = "",
      decoration = "";
    rows.forEach((line, y) =>
      line.forEach((v, x) => {
        if (!v || (v === 2 && !mode)) return;
        const d = "M" + x + " " + y + "h1v1h-1z";
        if (v === 1) path += d;
        else decoration += d;
        for (let i = 0; i < scale; i++)
          for (let j = 0; j < scale; j++) {
            const at = 4 * ((y * scale + i) * w + x * scale + j);
            pixels.set(
              v === 2 && mode === 2 ? [251, 223, 227] : heart ? [121, 35, 64] : [24, 18, 23],
              at,
            );
          }
      }),
    );
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      size * 18 +
      '" height="' +
      size * 18 +
      '" viewBox="0 0 ' +
      size +
      " " +
      size +
      '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path fill="' +
      color +
      '" d="' +
      path +
      '"/><path fill="' +
      (mode === 2 ? "#fbdfe3" : color) +
      '" d="' +
      decoration +
      '"/></svg>';
    return { svg, decoded: jsQR(pixels, w, w, { inversionAttempts: "dontInvert" })?.data, mode };
  }
  let design = render(heart ? 1 : 0);
  if (design.decoded !== url && heart) design = render(2);
  if (design.decoded !== url) throw Error("Could not verify the code.");
  return design;
}
