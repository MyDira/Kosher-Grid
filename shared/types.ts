import type { KosherCategory } from './constants';

export interface HoursRange {
  open: string; // "HH:MM" 24h
  close: string;
}
export type Hours = HoursRange[][]; // length 7, index 0 = Sunday

export interface Agency {
  id: number;
  name: string;
  shortName: string | null;
  website: string | null;
  symbolPath: string | null;
  trustLevel: number | null;
  trustNote: string | null;
}

export interface Photo {
  id: number;
  filePath: string;
  source: 'google' | 'upload';
  attribution: string | null;
  sortOrder: number;
}

export interface Review {
  id: number;
  authorName: string;
  rating: number;
  text: string;
  reviewTime: string;
}

export type RestaurantStatus = 'draft' | 'live' | 'deactivated';

export interface Restaurant {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  kosherCategory: KosherCategory;
  formality: number;
  priceLevel: number | null;
  agencyId: number | null;
  agency: Agency | null;
  kosherAttributes: string[];
  cuisines: string[]; // cuisines[0] is the primary cuisine
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  lat: number;
  lng: number;
  phone: string | null;
  website: string | null;
  hours: Hours | null;
  googlePlaceId: string | null;
  googleMapsUrl: string | null;
  googleRating: number | null;
  googleReviewCount: number | null;
  deliveryLinks: { ubereats?: string };
  status: RestaurantStatus;
  photos: Photo[];
  reviews?: Review[];
}

export interface Suggestion {
  id: number;
  googleUrl: string;
  note: string | null;
  submitterName: string | null;
  submitterContact: string | null;
  status: 'pending' | 'imported' | 'rejected';
  restaurantId: number | null;
  createdAt: string;
}

export interface ImportPreview {
  placeId: string;
  name: string;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  lat: number;
  lng: number;
  phone: string | null;
  website: string | null;
  hours: Hours | null;
  priceLevel: number | null;
  rating: number | null;
  reviewCount: number | null;
  googleMapsUrl: string;
  reviews: { authorName: string; rating: number; text: string; reviewTime: string }[];
  photos: { photoReference: string; attribution: string | null }[];
}

export interface AppConfig {
  mapboxToken: string | null;
  showTrustPublic: boolean;
}
