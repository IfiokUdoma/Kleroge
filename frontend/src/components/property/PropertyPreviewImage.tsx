'use client';

import { useEffect, useState } from 'react';
import { Building2 } from 'lucide-react';
import { getPropertyPreviewImage } from '@/lib/properties';

export function PropertyPreviewImage({ id, index, alt }: { id: string; index: number; alt: string }) {
  const [src, setSrc] = useState('');

  useEffect(() => {
    let active = true;
    let url = '';
    getPropertyPreviewImage(id, index).then(file => {
      if (active) {
        url = URL.createObjectURL(file);
        setSrc(url);
      }
    }).catch(() => undefined);
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, index]);

  if (!src) return <div className="grid h-full place-items-center bg-stone-100 text-stone-500"><Building2 size={22} /></div>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className="h-full w-full object-cover" />;
}
