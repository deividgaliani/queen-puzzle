export interface RegionColor {
  id: number;
  name: string;
  hex: string;
  symbol: string;
}

export const REGION_PALETTE: readonly RegionColor[] = [
  { id: 0, name: 'Coral', hex: '#F4A6A6', symbol: 'A' },
  { id: 1, name: 'Pêssego', hex: '#F5C28B', symbol: 'B' },
  { id: 2, name: 'Amarelo', hex: '#F4E285', symbol: 'C' },
  { id: 3, name: 'Menta', hex: '#9CD9B3', symbol: 'D' },
  { id: 4, name: 'Oliva', hex: '#C7DA8E', symbol: 'E' },
  { id: 5, name: 'Turquesa', hex: '#8FD3D9', symbol: 'F' },
  { id: 6, name: 'Celeste', hex: '#9EC2F2', symbol: 'G' },
  { id: 7, name: 'Lavanda', hex: '#C5B4EE', symbol: 'H' },
  { id: 8, name: 'Rosa', hex: '#F3B2D4', symbol: 'I' },
  { id: 9, name: 'Areia', hex: '#D8B89E', symbol: 'J' },
  { id: 10, name: 'Ardósia', hex: '#BCC7D4', symbol: 'K' },
] as const;

export function getRegionColor(regionId: number): RegionColor {
  return REGION_PALETTE[regionId % REGION_PALETTE.length];
}
