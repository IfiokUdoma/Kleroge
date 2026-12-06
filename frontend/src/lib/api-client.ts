import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { getTokens, setTokens, clearTokens } from './auth-storage';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1';

export const apiClient = axios.create({ baseURL: BASE_URL, headers: { 'Content-Type': 'application/json' }, withCredentials: false });

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const tokens = getTokens();
  if (tokens?.accessToken) config.headers.Authorization = `Bearer ${tokens.accessToken}`;
  return config;
});

let isRefreshing = false;
let pending: Array<{ resolve: (t: string) => void; reject: (e: unknown) => void }> = [];
function flushPending(err: unknown, token?: string) { pending.forEach(p => err ? p.reject(err) : p.resolve(token!)); pending = []; }

apiClient.interceptors.response.use(r => r, async (error: AxiosError) => {
  const orig = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
  if (error.response?.status !== 401 || !orig || orig._retry || orig.url?.startsWith('/auth/')) return Promise.reject(error);
  const tokens = getTokens();
  if (!tokens?.refreshToken) { clearTokens(); if (typeof window !== 'undefined') window.location.href = '/auth/login'; return Promise.reject(error); }
  orig._retry = true;
  if (isRefreshing) return new Promise((resolve, reject) => { pending.push({ resolve: (t) => { orig.headers.Authorization = `Bearer ${t}`; resolve(apiClient(orig)); }, reject }); });
  isRefreshing = true;
  try {
    const { data } = await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken: tokens.refreshToken });
    setTokens(data); flushPending(null, data.accessToken);
    orig.headers.Authorization = `Bearer ${data.accessToken}`;
    return apiClient(orig);
  } catch (e) { flushPending(e); clearTokens(); if (typeof window !== 'undefined') window.location.href = '/auth/login'; return Promise.reject(e); }
  finally { isRefreshing = false; }
});

export default apiClient;
