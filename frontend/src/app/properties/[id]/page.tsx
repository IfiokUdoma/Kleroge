'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { beginDeal, dealError, sandboxAvailable } from '@/lib/deals';
import { MapPin, ShieldCheck } from 'lucide-react';
import { Navbar } from '@/components/layout/Navbar';
import { Spinner } from '@/components/ui/Spinner';
import { Property, PROPERTY_TYPE_LABELS, formatPrice, getPropertyById, getPropertyImageUrl, getSavedProperties, setPropertySaved } from '@/lib/properties';

export default function PropertyPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [saved, setSaved] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  useEffect(() => {
    let current = true;
    if (user?.role === 'buyer') {
      void getSavedProperties().then(list => {
        if (current) setSaved(list.some(property => property.id === id));
      }).catch(() => {
        if (current) setSaveError('Unable to load saved status.');
      });
    }
    return () => { current = false; };
  }, [user, id]);
  const [sandbox, setSandbox] = useState(false);
  const [starting, setStarting] = useState(false);
  const [dealMessage, setDealMessage] = useState('');
  useEffect(() => { void sandboxAvailable().then(setSandbox).catch(() => undefined); }, []);
  const [listing, setListing] = useState<Property | null>(null);
  const [error, setError] = useState('');
  const [cover, setCover] = useState(0);

  useEffect(() => {
    let active = true;
    getPropertyById(id).then(property => {
      if (active) setListing(property);
    }).catch(error => {
      if (active) setError(error.response?.status === 404 ? 'This listing is unavailable.' : 'Unable to load this listing. Try again.');
    });
    return () => { active = false; };
  }, [id]);

  return (
    <div className="min-h-screen bg-stone-50">
      <Navbar />
      <main className="mx-auto max-w-6xl px-6 py-8">
        <Link href="/properties" className="text-sm font-medium text-forest-700">← Browse properties</Link>
        {error ? <p role="alert" className="py-10">{error}</p> : !listing ? <div className="py-10"><Spinner /></div> : (
          <>
            <div className="my-5 flex flex-wrap items-center gap-3">
              <span className="badge-green"><ShieldCheck size={14} /> Listing reviewed</span>
              <span className="text-sm text-stone-600">{PROPERTY_TYPE_LABELS[listing.propertyType]}</span>
            </div>
            <h1 className="font-display text-4xl text-navy-950">{listing.title}</h1>
            <p className="my-4 flex items-center gap-2 text-stone-600"><MapPin size={16} /> {listing.city}, {listing.country}</p>
            <div className="grid gap-8 lg:grid-cols-[2fr_1fr]">
              <div>
                {listing.imagePaths.length > 0 && (
                  <div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={getPropertyImageUrl(listing.id, cover)} alt={`${listing.title}, photo ${cover + 1}`}
                      className="aspect-[4/3] w-full rounded-xl bg-stone-100 object-cover" />
                    {listing.imagePaths.length > 1 && <div className="mt-3 flex flex-wrap gap-2">
                      {listing.imagePaths.map((_, index) => (
                        <button key={index} onClick={() => setCover(index)} aria-pressed={cover === index}
                          className={cover === index ? 'btn-primary' : 'btn-outline'}>Photo {index + 1}</button>
                      ))}
                    </div>}
                  </div>
                )}
                <h2 className="mb-3 mt-8 font-display text-2xl">About this property</h2>
                <p className="whitespace-pre-wrap text-stone-700">{listing.description}</p>
              </div>
              <section className="card h-fit p-6">
                <h2 className="text-sm text-stone-600">Asking price · {listing.currency}</h2>
                <p className="my-2 font-display text-3xl font-semibold">{formatPrice(listing.price, listing.currency)}</p>
                <dl className="mt-6 space-y-3 text-sm">
                  {listing.areaSqm != null && <div className="flex justify-between"><dt>Area</dt><dd>{listing.areaSqm} m²</dd></div>}
                  {listing.bedrooms != null && <div className="flex justify-between"><dt>Bedrooms</dt><dd>{listing.bedrooms}</dd></div>}
                  {listing.bathrooms != null && <div className="flex justify-between"><dt>Bathrooms</dt><dd>{listing.bathrooms}</dd></div>}
                </dl>
                <p className="mt-4 text-xs text-stone-600">Ownership documents are reviewed privately. The seller shares the deal agreement with the buyer during the transaction.</p>
                {user?.role === 'buyer' && <div className="mt-5">
                  {saved !== null && <button type="button" className="btn-outline" disabled={saving} aria-pressed={saved}
                    onClick={async () => {
                      setSaving(true);
                      setSaveError('');
                      try {
                        await setPropertySaved(listing.id, !saved);
                        setSaved(!saved);
                      } catch { setSaveError('Unable to update your saved properties.'); }
                      finally { setSaving(false); }
                    }}>{saved ? 'Remove from saved' : 'Save property'}</button>}
                  {saveError && <p role="alert" className="text-sm text-red-700">{saveError}</p>}
                </div>}
                {sandbox && (user?.role === 'buyer' || !user) && (
                  <div className="mt-6 border-t border-stone-200 pt-4">
                    <p className="mb-3 text-xs text-stone-600">Sandbox transaction with fictional funds.</p>
                    {!user ? <Link href="/auth/login" className="btn-primary">Sign in to test escrow</Link> :
                      user.kycStatus !== 'approved' ? <Link href="/kyc" className="btn-outline">Complete identity review</Link> :
                      <button className="btn-primary" disabled={starting} onClick={async () => {
                        setStarting(true);
                        setDealMessage('');
                        try {
                          const deal = await beginDeal(listing.id);
                          router.push(`/transactions?id=${deal.id}`);
                        } catch (error) { setDealMessage(dealError(error, 'Unable to start the sandbox deal.')); }
                        finally { setStarting(false); }
                      }}>Start test escrow</button>}
                    {dealMessage && <p role="alert" className="mt-3 text-sm text-red-700">{dealMessage}</p>}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
