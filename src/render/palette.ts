/**
 * Палитра в коде = зеркало tools/art/palette.hex (Sweetie 16 by GrafxKid).
 * Меняете палитру — меняйте оба места (тест tests/unit/palette.test.ts это проверяет).
 */
export const PALETTE = {
  ink: '#1a1c2c',
  plum: '#5d275d',
  red: '#b13e53',
  orange: '#ef7d57',
  yellow: '#ffcd75',
  lime: '#a7f070',
  green: '#38b764',
  teal: '#257179',
  night: '#29366f',
  navy: '#3b5dc9',
  blue: '#41a6f6',
  cyan: '#73eff7',
  white: '#f4f4f4',
  sky: '#94b0c2',
  steel: '#566c86',
  slate: '#333c57',
} as const;

export type PaletteColor = (typeof PALETTE)[keyof typeof PALETTE];
