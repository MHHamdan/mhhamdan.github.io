// Colour sums for the accent: its darker text shade, as in assets/site.css, and contrast between two colours.
const linear = (c) => (c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
const encode = (c) => Math.round(255 * Math.min(1, Math.max(0, c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055)));
const channels = (hex) => [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16)));

export const isHex = (value) => /^#[0-9a-f]{6}$/i.test(value || "");

export function contrast(a, b) {
  const [x, y] = [a, b].map((hex) => { const [r, g, l] = channels(hex); return .2126 * r + .7152 * g + .0722 * l; });
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}

// The accent with its lightness and strength changed, in the OKLCH colour space.
function shade(hex, lightness, strength) {
  const [r, g, b] = channels(hex);
  const [l, m, s] = [[.4122214708, .5363325363, .0514459929], [.2119034982, .6806995451, .1073969566], [.0883024619, .2817188376, .6299787005]].map((k) => Math.cbrt(k[0] * r + k[1] * g + k[2] * b));
  const L = lightness(.2104542553 * l + .793617785 * m - .0040720468 * s);
  const A = strength * (1.9779984951 * l - 2.428592205 * m + .4505937099 * s), B = strength * (.0259040371 * l + .7827717662 * m - .808675766 * s);
  const [x, y, z] = [L + .3963377774 * A + .2158037573 * B, L - .1055613458 * A - .0638541728 * B, L - .0894841775 * A - 1.291485548 * B].map((v) => v ** 3);
  return "#" + [4.0767416621 * x - 3.3077115913 * y + .2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - .3413193965 * z, -.0041960863 * x - .7034186147 * y + 1.707614701 * z].map((c) => encode(c).toString(16).padStart(2, "0")).join("");
}
export const strongShade = (hex) => shade(hex, (l) => Math.min(l * .885, .5), .85);
