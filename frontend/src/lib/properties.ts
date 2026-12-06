import apiClient from './api-client';

export type PropertyType = 'residential' | 'commercial' | 'land' | 'industrial' | 'mixed_use';
export type ListingStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'sold' | 'delisted';
export type PropertyCurrency = 'USD' | 'GBP' | 'EUR' | 'NGN' | 'GHS' | 'KES' | 'ZAR' | 'AED';

export interface Property {
  id: string;
  sellerId: string;
  title: string;
  description: string;
  propertyType: PropertyType;
  country: string;
  city: string;
  address: string | null;
  price: number;
  currency: PropertyCurrency;
  areaSqm: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  imagePaths: string[];
  documentPaths?: string[];
  status: ListingStatus;
  rejectionReason: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePropertyPayload {
  title: string;
  description: string;
  propertyType: PropertyType;
  country: string;
  city: string;
  address?: string;
  price: number;
  currency: PropertyCurrency;
  areaSqm?: number;
  bedrooms?: number;
  bathrooms?: number;
}

export async function createProperty(payload: CreatePropertyPayload): Promise<Property> {
  const { data } = await apiClient.post<Property>('/properties', payload);
  return data;
}

export async function updateProperty(id: string, payload: CreatePropertyPayload): Promise<Property> {
  const { data } = await apiClient.patch<Property>(`/properties/${id}`, payload);
  return data;
}

export async function uploadPropertyDocument(id: string, file: File): Promise<Property> {
  const form = new FormData();
  form.append('file', file);
  const { data } = await apiClient.post<Property>(`/properties/${id}/documents`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function uploadPropertyImage(propertyId: string, file: File, onProgress?: (pct: number) => void): Promise<Property> {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await apiClient.post<Property>(`/properties/${propertyId}/images`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: e => { if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100)); },
  });
  return data;
}

export async function withdrawProperty(id: string): Promise<void> {
  await apiClient.patch(`/properties/${id}/withdraw`);
}

export async function submitPropertyForApproval(propertyId: string): Promise<Property> {
  const { data } = await apiClient.patch<Property>(`/properties/${propertyId}/submit`);
  return data;
}

export async function getOwnedProperty(id: string): Promise<Property> {
  const { data } = await apiClient.get<Property>(`/properties/${id}/preview`);
  return data;
}

export async function getPropertyPreviewImage(id: string, index: number): Promise<Blob> {
  const { data } = await apiClient.get<Blob>(`/properties/${id}/preview/images/${index}`, { responseType: 'blob' });
  return data;
}

export async function downloadPropertyDocument(id: string, index: number): Promise<void> {
  const { data } = await apiClient.get<Blob>(`/admin/properties/${id}/documents/${index}`, { responseType: 'blob' });
  const url = URL.createObjectURL(data);
  const anchor = document.createElement('a');
  const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }[data.type] ?? 'bin';
  anchor.href = url;
  anchor.download = `property-document-${index + 1}.${extension}`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export async function getSavedProperties(): Promise<Property[]> {
  const { data } = await apiClient.get<Property[]>('/properties/buyer/saved');
  return data;
}

export async function setPropertySaved(id: string, saved: boolean): Promise<void> {
  const endpoint = `/properties/buyer/saved/${id}`;
  if (saved) await apiClient.put(endpoint);
  else await apiClient.delete(endpoint);
}

export async function getMyListings(): Promise<Property[]> {
  const { data } = await apiClient.get<Property[]>('/properties/seller/my-listings');
  return data;
}

export async function getApprovedListings(filters?: { country?: string; q?: string; city?: string; type?: string; minPrice?: string; maxPrice?: string; currency?: string; page?: number }): Promise<Property[]> {
  const { data } = await apiClient.get<Property[]>('/properties', { params: filters });
  return data;
}

export async function getPropertyById(id: string): Promise<Property> {
  const { data } = await apiClient.get<Property>(`/properties/${id}`);
  return data;
}

export function getPropertyImageUrl(propertyId: string, index: number): string {
  const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1';
  return `${base}/properties/${propertyId}/images/${index}`;
}

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  residential: 'Residential',
  commercial:  'Commercial',
  land:        'Land',
  industrial:  'Industrial',
  mixed_use:   'Mixed Use',
};

export const STATUS_LABELS: Record<ListingStatus, string> = {
  draft:    'Draft',
  pending:  'Under Review',
  approved: 'Live',
  rejected: 'Rejected',
  sold:     'Sold',
  delisted: 'Delisted',
};

export const STATUS_BADGE: Record<ListingStatus, string> = {
  draft:    'badge-gray',
  pending:  'badge-gold',
  approved: 'badge-green',
  rejected: 'badge-red',
  sold:     'badge-navy',
  delisted: 'badge-gray',
};

export function formatPrice(price: number, currency: PropertyCurrency): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(price);
}
