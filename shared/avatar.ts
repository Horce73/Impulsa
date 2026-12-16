// Opciones del personaje. El índice elegido es lo que viaja y se guarda.
export const SKIN = [
  { name: 'Clara', color: '#f3d2b6' },
  { name: 'Media', color: '#d9a47a' },
  { name: 'Morena', color: '#a86f48' },
  { name: 'Oscura', color: '#6b4428' },
];
export const HAIR_STYLES = ['Corto', 'Largo', 'Rizado', 'Rapado'];
export const HAIR_COLORS = [
  { name: 'Negro', color: '#24201d' },
  { name: 'Castaño', color: '#6a4126' },
  { name: 'Rubio', color: '#d8b25a' },
  { name: 'Rojizo', color: '#a4462a' },
  { name: 'Canoso', color: '#b9b4ab' },
];
export const OUTFITS = [
  { name: 'Naranja', color: '#b4441f' },
  { name: 'Verde', color: '#2f6f5e' },
  { name: 'Azul', color: '#3d5a99' },
  { name: 'Mostaza', color: '#8a5a00' },
  { name: 'Morado', color: '#7b3f8c' },
  { name: 'Turquesa', color: '#1f6f8b' },
  { name: 'Vino', color: '#9c2f4f' },
  { name: 'Oliva', color: '#4d6b1f' },
];

export interface Look {
  skin: number;
  hair: number;
  hairColor: number;
  outfit: number;
}

export const DEFAULT_LOOK: Look = { skin: 1, hair: 0, hairColor: 1, outfit: 2 };

/** Valida lo que manda el navegador: cualquier valor fuera de rango vuelve al de por defecto. */
export function cleanLook(x: any): Look {
  const pick = (v: unknown, n: number, d: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < n ? (v as number) : d);
  return {
    skin: pick(x?.skin, SKIN.length, DEFAULT_LOOK.skin),
    hair: pick(x?.hair, HAIR_STYLES.length, DEFAULT_LOOK.hair),
    hairColor: pick(x?.hairColor, HAIR_COLORS.length, DEFAULT_LOOK.hairColor),
    outfit: pick(x?.outfit, OUTFITS.length, DEFAULT_LOOK.outfit),
  };
}
