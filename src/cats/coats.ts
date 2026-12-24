/** The cast: names, colours and which coat pattern each one wears. */
import type { CatId, CatInfo, HatId } from '../core/types';

export const CATS: CatInfo[] = [
  { id: 'mochi', name: 'Mochi', breed: 'Cream Shorthair', tagline: 'Soft as a rice cake, twice as bouncy.', color: '#ff9fb0' },
  { id: 'biscuit', name: 'Biscuit', breed: 'Orange Tabby', tagline: 'Runs on snacks. Runs toward snacks.', color: '#ff9a3c' },
  { id: 'miso', name: 'Miso', breed: 'Calico', tagline: 'Three colours, zero brakes.', color: '#f0713a' },
  { id: 'pepper', name: 'Pepper', breed: 'Grey Tabby', tagline: 'Small paws, spicy corners.', color: '#7f93ab' },
  { id: 'luna', name: 'Luna', breed: 'Bombay', tagline: 'Midnight zoomies are her speciality.', color: '#8a72e8' },
  { id: 'pumpkin', name: 'Pumpkin', breed: 'Ginger Longhair', tagline: 'Ninety percent fluff, ten percent rocket.', color: '#ff7a2e' },
  { id: 'oreo', name: 'Oreo', breed: 'Tuxedo', tagline: 'Always dressed for the podium.', color: '#4a5272' },
  { id: 'duchess', name: 'Duchess', breed: 'Siamese', tagline: 'Expects to win. Politely.', color: '#58b4f0' },
];
export const HATS: { id: HatId; name: string; price: number }[] = [
  { id: 'none', name: 'No hat', price: 0 }, { id: 'bow', name: 'Ribbon Bow', price: 0 }, { id: 'cap', name: 'Racing Cap', price: 60 },
  { id: 'flower', name: 'Daisy Crown', price: 90 }, { id: 'beanie', name: 'Bobble Beanie', price: 120 }, { id: 'party', name: 'Party Hat', price: 150 },
  { id: 'shades', name: 'Cool Shades', price: 200 }, { id: 'headphones', name: 'Headphones', price: 250 }, { id: 'wizard', name: 'Wizard Hat', price: 320 }, { id: 'crown', name: 'Royal Crown', price: 400 },
];

export interface Coat {
  pattern: number;                       // see COAT in material.ts
  base: string; mark: string; third: string; light: string; // main fur, stripes or patches, second patches, belly and muzzle
  ear: string; pad: string; nose: string; blush: number; sheen: string;
  irisTop: string; irisLow: string; liner: string; whisker: string; lid: string;
  /** Keeps the arms clear of a round belly. */ armOut?: number;
  /** Resting rotation of the ear tips (left, right), for floppy ears. */ flop?: [number, number];
}
export const COATS: Record<CatId, Coat> = {
  mochi: { pattern: 0, base: '#fffaf3', mark: '#f5c792', third: '#f5c792', light: '#fffaf2', ear: '#ffb0b4', pad: '#ff9aa6', nose: '#ff8193', blush: 0.75, sheen: '#ffffff', irisTop: '#1f6f8f', irisLow: '#7ff0e6', liner: '#4a3038', whisker: '#c9b8b0', lid: '#ffeedd' },
  biscuit: { pattern: 1, base: '#ffa94a', mark: '#e8701c', third: '#e8701c', light: '#fff0d8', ear: '#ffb3a0', pad: '#ff9c94', nose: '#f47c78', blush: 0.4, sheen: '#ffe0a8', irisTop: '#3f7a1e', irisLow: '#c9f05a', liner: '#4c2412', whisker: '#fff6e6', lid: '#ffb35c', armOut: 0.2 },
  miso: { pattern: 2, base: '#fff8ee', mark: '#f98a35', third: '#3b3338', light: '#fffdf8', ear: '#ffaeb0', pad: '#ff9aa2', nose: '#fb7f8c', blush: 0.55, sheen: '#ffffff', irisTop: '#a34a08', irisLow: '#ffc84a', liner: '#33222a', whisker: '#a89a98', lid: '#fff0e2' },
  pepper: { pattern: 1, base: '#aab4c2', mark: '#59657a', third: '#59657a', light: '#f3f5f8', ear: '#f9b0ba', pad: '#8d7f8c', nose: '#e88a94', blush: 0.35, sheen: '#e8f2ff', irisTop: '#1d7a55', irisLow: '#8df7a4', liner: '#272c3a', whisker: '#ffffff', lid: '#b4bdca' },
  luna: { pattern: 3, base: '#403b58', mark: '#ffd977', third: '#2c2844', light: '#68618a', ear: '#b886b4', pad: '#8a6a96', nose: '#86648f', blush: 0.18, sheen: '#a99cf5', irisTop: '#c06a00', irisLow: '#ffe95c', liner: '#15121f', whisker: '#d9d2f2', lid: '#454060' },
  pumpkin: { pattern: 4, base: '#ff8a3a', mark: '#dd5a18', third: '#ffd9a4', light: '#fff0da', ear: '#ffb09c', pad: '#ff998c', nose: '#f27a72', blush: 0.4, sheen: '#ffdca0', irisTop: '#8f4a06', irisLow: '#ffd35a', liner: '#4a1f10', whisker: '#fff6e8', lid: '#ff9c50' },
  oreo: { pattern: 5, base: '#343746', mark: '#ffffff', third: '#343746', light: '#fdfbf6', ear: '#f7a9b2', pad: '#ff9aa8', nose: '#ff8d9c', blush: 0.2, sheen: '#a9bbf0', irisTop: '#2f7f2a', irisLow: '#d2f56a', liner: '#14151e', whisker: '#ffffff', lid: '#434759', flop: [0, 1] },
  duchess: { pattern: 6, base: '#fdeed8', mark: '#5b3f3a', third: '#8d6a5c', light: '#fff8ea', ear: '#d79a94', pad: '#a8746e', nose: '#6e4a48', blush: 0.25, sheen: '#fff4e0', irisTop: '#1650c8', irisLow: '#78d8ff', liner: '#271a1c', whisker: '#fff4e6', lid: '#7a574e' },
};
