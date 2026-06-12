export const KOSHER_CATEGORIES = ['meat', 'dairy', 'pareve'] as const;
export type KosherCategory = (typeof KOSHER_CATEGORIES)[number];

export const CATEGORY_LABEL: Record<KosherCategory, string> = {
  meat: 'Meat',
  dairy: 'Dairy',
  pareve: 'Pareve',
};

// Hex used by the map pins (Tailwind classes cover the rest of the UI)
export const CATEGORY_HEX: Record<KosherCategory, string> = {
  meat: '#b3262e',
  dairy: '#2563ae',
  pareve: '#2c8a4b',
};

export const KOSHER_ATTRIBUTES = [
  'Glatt',
  'Cholov Yisroel',
  'Cholov Stam',
  'Pas Yisroel',
  'Yoshon',
  'Bishul Yisroel',
  'Mashgiach Temidi',
  'Shomer Shabbos',
  'Open Motzei Shabbos',
  'Kemach Yoshon',
] as const;

export const FORMALITY = [
  { level: 1, label: 'Grocery Counter', blurb: 'Takeout counter inside a market' },
  { level: 2, label: 'Grab & Go', blurb: 'Pizza, bagels, falafel — quick bites' },
  { level: 3, label: 'Casual Sit-Down', blurb: 'Family restaurant, table service' },
  { level: 4, label: 'Trendy Bistro', blurb: 'Upscale-casual night out' },
  { level: 5, label: 'Fine Dining', blurb: 'Steakhouse date night' },
] as const;

export const formalityLabel = (l: number) =>
  FORMALITY.find((f) => f.level === l)?.label ?? 'Casual Sit-Down';

export const CUISINES = [
  { id: 'steakhouse', label: 'Steakhouse', glyph: '🥩' },
  { id: 'burgers', label: 'Burgers', glyph: '🍔' },
  { id: 'pizza', label: 'Pizza', glyph: '🍕' },
  { id: 'bagels', label: 'Bagels & Breakfast', glyph: '🥯' },
  { id: 'sushi', label: 'Sushi', glyph: '🍣' },
  { id: 'israeli', label: 'Israeli / Middle Eastern', glyph: '🥙' },
  { id: 'chinese', label: 'Chinese', glyph: '🥡' },
  { id: 'asian-fusion', label: 'Asian Fusion', glyph: '🍜' },
  { id: 'deli', label: 'Deli & Sandwiches', glyph: '🥪' },
  { id: 'dairy-cafe', label: 'Dairy Café', glyph: '☕' },
  { id: 'fish', label: 'Fish & Seafood', glyph: '🐟' },
  { id: 'italian', label: 'Italian / Pasta', glyph: '🍝' },
  { id: 'mexican', label: 'Mexican', glyph: '🌮' },
  { id: 'bbq', label: 'BBQ & Smokehouse', glyph: '🍖' },
  { id: 'mediterranean', label: 'Mediterranean', glyph: '🫒' },
  { id: 'chicken', label: 'Chicken & Wings', glyph: '🍗' },
  { id: 'poke', label: 'Poke & Bowls', glyph: '🥗' },
  { id: 'bakery', label: 'Bakery', glyph: '🥐' },
  { id: 'desserts', label: 'Ice Cream & Desserts', glyph: '🍦' },
  { id: 'grocery', label: 'Grocery Takeout', glyph: '🛒' },
] as const;

export type CuisineId = (typeof CUISINES)[number]['id'];
export const cuisine = (id: string) => CUISINES.find((c) => c.id === id);

export const NY_METRO = { lat: 40.72, lng: -73.95, zoom: 9.5 };
