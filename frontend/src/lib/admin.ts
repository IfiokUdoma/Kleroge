import apiClient from './api-client';
import { Property } from './properties';

export interface KycSubmission {
  userId: string;
  applicant?: { fullName: string; email: string; role: string; country: string; phone: string | null } | null;
  documents: {
    id: string;
    documentType: string;
    status: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    rejectionReason: string | null;
    createdAt: string;
    updatedAt: string;
  }[];
  submittedAt: string;
}

export interface KycLogEntry {
  id: string;
  userId: string;
  action: string;
  adminId: string | null;
  note: string | null;
  createdAt: string;
}

export interface PropertyStatusHistory {
  id: string;
  propertyId: string;
  fromStatus: string;
  toStatus: string;
  actorId: string | null;
  note: string | null;
  createdAt: string;
}

// KYC
export async function getPendingKyc(): Promise<KycSubmission[]> {
  const { data } = await apiClient.get<KycSubmission[]>('/admin/kyc/pending');
  return data;
}

export async function reviewKyc(userId: string, action: 'approve' | 'reject', rejectionReason?: string): Promise<void> {
  await apiClient.post(`/admin/kyc/${userId}/review`, { action, rejectionReason });
}

export async function getUserKycLog(userId: string): Promise<KycLogEntry[]> {
  const { data } = await apiClient.get<KycLogEntry[]>(`/admin/kyc/${userId}/log`);
  return data;
}

// Properties
export async function getPendingProperties(): Promise<Property[]> {
  const { data } = await apiClient.get<Property[]>('/admin/properties/pending');
  return data;
}

export async function reviewProperty(propertyId: string, action: 'approve' | 'reject', rejectionReason?: string): Promise<void> {
  await apiClient.post(`/admin/properties/${propertyId}/review`, { action, rejectionReason });
}

export async function getPropertyHistory(propertyId: string): Promise<PropertyStatusHistory[]> {
  const { data } = await apiClient.get<PropertyStatusHistory[]>(`/admin/properties/${propertyId}/history`);
  return data;
}

export function formatDocumentType(type: string): string {
  const labels: Record<string, string> = {
    passport: 'Passport / National ID',
    national_id: 'National ID',
    proof_of_address: 'Proof of Address',
    selfie: 'Selfie',
  };
  return labels[type] ?? type;
}
