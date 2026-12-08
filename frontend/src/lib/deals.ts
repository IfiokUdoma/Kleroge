import apiClient from './api-client';

export type DealAction = 'fund' | 'sign' | 'verify' | 'freeze' | 'unfreeze' | 'note' | 'request_release' | 'release';
export interface Deal {
  id: string;
  title: string;
  amount: string;
  currency: string;
  stage: 'opened' | 'documents_verified' | 'transfer_complete';
  escrow: 'awaiting_funding' | 'held' | 'released';
  buyer_id: string;
  seller_id: string;
  agreement_digest: string | null;
  buyer_signed_at: string | null;
  seller_signed_at: string | null;
  frozen: boolean;
  release_requested?: boolean;
  events?: { id: string; action: string; note?: string; created_at: string }[];
}

export async function sandboxAvailable(): Promise<boolean> {
  const { data } = await apiClient.get<{ sandbox: boolean }>('/deals/availability');
  return data.sandbox;
}

export async function beginDeal(id: string): Promise<Deal> {
  const { data } = await apiClient.post<Deal>(`/deals/property/${id}`);
  return data;
}

export async function listDeals(): Promise<Deal[]> {
  const { data } = await apiClient.get<Deal[]>('/deals');
  return data;
}

export async function getDeal(id: string): Promise<Deal> {
  const { data } = await apiClient.get<Deal>(`/deals/${id}`);
  return data;
}

export async function updateDeal(id: string, action: DealAction, note?: string, digest?: string): Promise<Deal> {
  const { data } = await apiClient.post<Deal>(`/deals/${id}/action`, { action, note, digest });
  return data;
}

export async function uploadAgreement(id: string, file: File): Promise<Deal> {
  const body = new FormData();
  body.append('file', file);
  const { data } = await apiClient.post<Deal>(`/deals/${id}/agreement`, body,
    { headers: { 'Content-Type': 'multipart/form-data' } });
  return data;
}

export async function downloadAgreement(id: string, signedCopy = false): Promise<string> {
  const { data } = await apiClient.get<Blob>(`/deals/${id}/${signedCopy ? 'signed-copy' : 'agreement'}`, { responseType: 'blob' });
  const digest = await crypto.subtle.digest('SHA-256', await data.arrayBuffer());
  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.download = signedCopy ? 'sandbox-signed-agreement.pdf' : 'sandbox-agreement.pdf';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  return Array.from(new Uint8Array(digest)).map(byte => byte.toString(16).padStart(2, '0')).join('');
}

export function dealError(error: unknown, fallback: string): string {
  const message = (error as { response?: { data?: { message?: string } } }).response?.data?.message;
  return typeof message === 'string' ? message : fallback;
}
