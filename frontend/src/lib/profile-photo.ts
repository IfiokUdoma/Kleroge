'use client';

import { useEffect, useState } from 'react';
import apiClient from './api-client';

const updatedEvent = 'profile-photo-updated';

export async function uploadProfilePhoto(file: File) {
  const form = new FormData();
  form.set('photo', file);
  await apiClient.put('/users/me/photo', form, { headers: { 'Content-Type': undefined } });
  window.dispatchEvent(new Event(updatedEvent));
}

export function useProfilePhoto(userId?: string) {
  const [photo, setPhoto] = useState<{ owner: string; url: string }>();
  useEffect(() => {
    if (!userId) return;
    let url: string | undefined;
    let request: AbortController | undefined;
    const load = () => {
      request?.abort();
      const current = new AbortController();
      request = current;
      apiClient.get<Blob>('/users/me/photo', { responseType: 'blob', signal: current.signal })
        .then(({ data }) => {
          if (current.signal.aborted) return;
          if (url) URL.revokeObjectURL(url);
          url = URL.createObjectURL(data);
          setPhoto({ owner: userId, url });
        }).catch(() => undefined);
    };
    load();
    window.addEventListener(updatedEvent, load);
    return () => {
      window.removeEventListener(updatedEvent, load);
      request?.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [userId]);
  return photo && photo.owner === userId ? photo.url : undefined;
}
