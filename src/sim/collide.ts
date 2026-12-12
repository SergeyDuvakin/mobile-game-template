/** Пересечение круга с прямоугольником (AABB). */
export function circleVsRect(cx: number, cy: number, r: number, left: number, top: number, w: number, h: number): boolean {
  const nx = Math.max(left, Math.min(cx, left + w));
  const ny = Math.max(top, Math.min(cy, top + h));
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy <= r * r;
}

export function approach(value: number, target: number, maxDelta: number): number {
  if (value < target) return Math.min(value + maxDelta, target);
  return Math.max(value - maxDelta, target);
}
