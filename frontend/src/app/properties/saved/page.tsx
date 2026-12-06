'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/layout/Navbar';
import { PropertyCard } from '@/components/property/PropertyCard';
import { getSavedProperties, Property } from '@/lib/properties';
import { useAuth } from '@/lib/auth-context';

export default function SavedPropertiesPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [saved, setSaved] = useState<Property[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (isLoading) return;
    if (!user) { router.replace('/auth/login'); return; }
    if (user.role !== 'buyer') { router.replace('/dashboard'); return; }
    let active = true;
    void getSavedProperties().then(list => { if (active) setSaved(list); })
      .catch(() => { if (active) setError('Unable to load saved properties.'); });
    return () => { active = false; };
  }, [isLoading, router, user]);

  return <div className="min-h-screen bg-stone-50">
    <Navbar />
    <main className="mx-auto max-w-7xl px-6 py-10">
      <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-4xl">Saved properties</h1>
        <Link href="/properties" className="btn-outline">Browse properties</Link>
      </div>
      {error ? <p role="alert">{error}</p> : saved === null ? <p>Loading saved properties…</p> : !saved.length ?
        <p>Your shortlist is empty.</p> :
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {saved.map(property => <PropertyCard key={property.id} property={property} />)}
        </div>}
    </main>
  </div>;
}
