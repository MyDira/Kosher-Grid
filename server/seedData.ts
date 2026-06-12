import type { Hours, HoursRange } from '../shared/types';

const R = (open: string, close: string): HoursRange => ({ open, close });

// Sun..Thu same range, short Friday, closed Shabbos (typical kosher pattern)
const weekShortFri = (open: string, close: string, friClose: string): Hours => [
  [R(open, close)], [R(open, close)], [R(open, close)], [R(open, close)], [R(open, close)],
  [R(open, friClose)], [],
];

// Closed Friday + Saturday day, reopens Motzei Shabbos
const motzeiShabbos = (open: string, close: string, satOpen: string, satClose: string): Hours => [
  [R(open, close)], [R(open, close)], [R(open, close)], [R(open, close)], [R(open, close)],
  [], [R(satOpen, satClose)],
];

export interface SeedAgency {
  name: string;
  shortName: string;
  website: string | null;
}

export const SEED_AGENCIES: SeedAgency[] = [
  { name: 'Orthodox Union', shortName: 'OU', website: 'https://oukosher.org' },
  { name: 'OK Kosher Certification', shortName: 'OK', website: 'https://www.ok.org' },
  { name: 'Star-K Kosher Certification', shortName: 'Star-K', website: 'https://www.star-k.org' },
  { name: 'KOF-K Kosher Supervision', shortName: 'Kof-K', website: 'https://www.kof-k.org' },
  { name: 'Chicago Rabbinical Council', shortName: 'cRc', website: 'https://www.crcweb.org' },
  { name: 'Vaad HaKashrus of the Five Towns', shortName: 'Vaad 5T', website: null },
];

export interface SeedRestaurant {
  name: string;
  description: string;
  kosherCategory: 'meat' | 'dairy' | 'pareve';
  formality: number;
  priceLevel: number;
  agencyIndex: number; // index into SEED_AGENCIES
  kosherAttributes: string[];
  cuisines: string[];
  address: string;
  city: string;
  state: string;
  zip: string;
  lat: number;
  lng: number;
  phone: string;
  website: string | null;
  hours: Hours;
  googleRating: number;
  googleReviewCount: number;
  ubereats?: string;
}

export const SEED_RESTAURANTS: SeedRestaurant[] = [
  {
    name: 'Prime Flame Steakhouse',
    description:
      'Dry-aged glatt steaks, a serious wine list, and white-tablecloth service in the Financial District. The go-to for anniversaries and closing dinners.',
    kosherCategory: 'meat', formality: 5, priceLevel: 4, agencyIndex: 0,
    kosherAttributes: ['Glatt', 'Mashgiach Temidi', 'Shomer Shabbos'],
    cuisines: ['steakhouse'],
    address: '24 Broad Street', city: 'New York', state: 'NY', zip: '10005',
    lat: 40.7058, lng: -74.0119, phone: '(212) 555-0188', website: 'https://primeflame.example.com',
    hours: weekShortFri('17:00', '22:30', '14:00'),
    googleRating: 4.6, googleReviewCount: 412, ubereats: 'https://www.ubereats.com/store/prime-flame',
  },
  {
    name: 'Koi & Co. Sushi Bar',
    description:
      'Omakase counter and creative rolls in Cedarhurst — sleek room, date-night energy, and a mashgiach behind the bar.',
    kosherCategory: 'pareve', formality: 4, priceLevel: 3, agencyIndex: 5,
    kosherAttributes: ['Bishul Yisroel', 'Mashgiach Temidi', 'Shomer Shabbos'],
    cuisines: ['sushi', 'asian-fusion'],
    address: '470 Central Avenue', city: 'Cedarhurst', state: 'NY', zip: '11516',
    lat: 40.6254, lng: -73.7243, phone: '(516) 555-0142', website: null,
    hours: motzeiShabbos('12:00', '22:00', '20:30', '00:30'),
    googleRating: 4.7, googleReviewCount: 268, ubereats: 'https://www.ubereats.com/store/koi-co',
  },
  {
    name: 'Shipudei HaEsh',
    description:
      'Charcoal skewers, laffa straight from the taboon, and the full Israeli salatim spread. Loud, fast, and worth it.',
    kosherCategory: 'meat', formality: 3, priceLevel: 2, agencyIndex: 0,
    kosherAttributes: ['Glatt', 'Pas Yisroel', 'Shomer Shabbos'],
    cuisines: ['israeli', 'mediterranean'],
    address: '72-20 Main Street', city: 'Kew Gardens Hills', state: 'NY', zip: '11367',
    lat: 40.7321, lng: -73.8204, phone: '(718) 555-0117', website: null,
    hours: weekShortFri('11:30', '23:00', '14:30'),
    googleRating: 4.5, googleReviewCount: 530, ubereats: 'https://www.ubereats.com/store/shipudei-haesh',
  },
  {
    name: "Benny's Brick Oven",
    description:
      'Midwood institution: thin-crust pies out of a brick oven, garlic knots, and a line out the door on Motzei Shabbos.',
    kosherCategory: 'dairy', formality: 2, priceLevel: 1, agencyIndex: 1,
    kosherAttributes: ['Cholov Yisroel', 'Pas Yisroel'],
    cuisines: ['pizza', 'italian'],
    address: '1374 Coney Island Avenue', city: 'Brooklyn', state: 'NY', zip: '11230',
    lat: 40.6183, lng: -73.9641, phone: '(718) 555-0163', website: null,
    hours: motzeiShabbos('11:00', '23:00', '20:00', '01:00'),
    googleRating: 4.4, googleReviewCount: 891,
  },
  {
    name: 'Rise & Shine Bagels',
    description:
      'Hand-rolled, kettle-boiled bagels, whitefish salad, and strong coffee. Teaneck mornings start here.',
    kosherCategory: 'dairy', formality: 2, priceLevel: 1, agencyIndex: 3,
    kosherAttributes: ['Cholov Yisroel', 'Pas Yisroel', 'Yoshon'],
    cuisines: ['bagels', 'dairy-cafe'],
    address: '1400 Queen Anne Road', city: 'Teaneck', state: 'NJ', zip: '07666',
    lat: 40.8859, lng: -74.0108, phone: '(201) 555-0109', website: null,
    hours: weekShortFri('06:30', '16:00', '13:00'),
    googleRating: 4.6, googleReviewCount: 347,
  },
  {
    name: 'Café Shoshana',
    description:
      'Bright dairy café in Monsey — shakshuka all day, fresh salads, paninis, and serious cheesecake.',
    kosherCategory: 'dairy', formality: 3, priceLevel: 2, agencyIndex: 1,
    kosherAttributes: ['Cholov Yisroel', 'Pas Yisroel', 'Shomer Shabbos'],
    cuisines: ['dairy-cafe', 'fish'],
    address: '455 Route 306', city: 'Monsey', state: 'NY', zip: '10952',
    lat: 41.1112, lng: -74.0682, phone: '(845) 555-0186', website: 'https://cafeshoshana.example.com',
    hours: weekShortFri('09:00', '21:00', '13:30'),
    googleRating: 4.3, googleReviewCount: 224,
  },
  {
    name: 'Golden Wok Express',
    description:
      'Lakewood favorite for General Tso, lo mein, and family-size trays. Counter service, fast pickup, big portions.',
    kosherCategory: 'meat', formality: 2, priceLevel: 1, agencyIndex: 3,
    kosherAttributes: ['Glatt', 'Bishul Yisroel'],
    cuisines: ['chinese'],
    address: '230 2nd Street', city: 'Lakewood', state: 'NJ', zip: '08701',
    lat: 40.0962, lng: -74.2171, phone: '(732) 555-0131', website: null,
    hours: weekShortFri('11:00', '22:00', '14:00'),
    googleRating: 4.2, googleReviewCount: 467, ubereats: 'https://www.ubereats.com/store/golden-wok',
  },
  {
    name: "Mendel's Deli & Smokehouse",
    description:
      'Towering pastrami on rye, matzo ball soup, and house-smoked brisket on the Upper West Side since 1987.',
    kosherCategory: 'meat', formality: 3, priceLevel: 2, agencyIndex: 0,
    kosherAttributes: ['Glatt', 'Shomer Shabbos'],
    cuisines: ['deli', 'bbq'],
    address: '510 Amsterdam Avenue', city: 'New York', state: 'NY', zip: '10024',
    lat: 40.7864, lng: -73.9759, phone: '(212) 555-0177', website: 'https://mendelsdeli.example.com',
    hours: weekShortFri('10:00', '21:30', '14:00'),
    googleRating: 4.5, googleReviewCount: 1023, ubereats: 'https://www.ubereats.com/store/mendels-deli',
  },
  {
    name: 'Burger Boroughs',
    description:
      'Smash burgers, hand-cut fries, and thick pareve shakes in Crown Heights. Order at the counter, out in five minutes.',
    kosherCategory: 'meat', formality: 2, priceLevel: 1, agencyIndex: 1,
    kosherAttributes: ['Glatt'],
    cuisines: ['burgers', 'chicken'],
    address: '391 Kingston Avenue', city: 'Brooklyn', state: 'NY', zip: '11225',
    lat: 40.6679, lng: -73.9420, phone: '(718) 555-0124', website: null,
    hours: motzeiShabbos('11:00', '23:30', '20:30', '02:00'),
    googleRating: 4.4, googleReviewCount: 612, ubereats: 'https://www.ubereats.com/store/burger-boroughs',
  },
  {
    name: 'Gourmet Glatt Hot Counter',
    description:
      "The takeout counter inside Gourmet Glatt — rotisserie chicken, kugels, cholent on Thursdays, and Shabbos packages to go.",
    kosherCategory: 'meat', formality: 1, priceLevel: 2, agencyIndex: 5,
    kosherAttributes: ['Glatt', 'Pas Yisroel', 'Yoshon'],
    cuisines: ['grocery', 'chicken'],
    address: '137 Spruce Street', city: 'Cedarhurst', state: 'NY', zip: '11516',
    lat: 40.6228, lng: -73.7298, phone: '(516) 555-0150', website: 'https://gourmetglatt.example.com',
    hours: weekShortFri('07:00', '20:00', '15:00'),
    googleRating: 4.3, googleReviewCount: 388,
  },
  {
    name: 'Scoops on Austin',
    description:
      'Cholov Yisroel ice cream, sorbets, and overstuffed waffle cones in Forest Hills. Open late all summer.',
    kosherCategory: 'dairy', formality: 2, priceLevel: 1, agencyIndex: 2,
    kosherAttributes: ['Cholov Yisroel'],
    cuisines: ['desserts'],
    address: '70-44 Austin Street', city: 'Forest Hills', state: 'NY', zip: '11375',
    lat: 40.7203, lng: -73.8455, phone: '(718) 555-0195', website: null,
    hours: motzeiShabbos('12:00', '23:00', '21:00', '00:45'),
    googleRating: 4.7, googleReviewCount: 301,
  },
  {
    name: 'Holy Smoke BBQ Pit',
    description:
      'Texas-style smoked brisket, burnt ends, and craft beef ribs out of Englewood. Trendy room, butcher-paper service.',
    kosherCategory: 'meat', formality: 4, priceLevel: 3, agencyIndex: 4,
    kosherAttributes: ['Glatt', 'Mashgiach Temidi', 'Shomer Shabbos'],
    cuisines: ['bbq', 'burgers'],
    address: '34 East Palisade Avenue', city: 'Englewood', state: 'NJ', zip: '07631',
    lat: 40.8929, lng: -73.9726, phone: '(201) 555-0171', website: 'https://holysmokebbq.example.com',
    hours: weekShortFri('12:00', '22:00', '13:30'),
    googleRating: 4.6, googleReviewCount: 489, ubereats: 'https://www.ubereats.com/store/holy-smoke',
  },
];
