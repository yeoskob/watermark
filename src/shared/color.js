import { rgb } from 'pdf-lib'

/** '#rrggbb' -> a pdf-lib Color. Falls back to black on anything unparseable. */
export function hexToRgb(hex) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  if (!m) return rgb(0, 0, 0)
  return rgb(parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255)
}
