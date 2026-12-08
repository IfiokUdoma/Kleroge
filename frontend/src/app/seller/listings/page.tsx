'use client';
import { PropertyPreviewImage } from '@/components/property/PropertyPreviewImage';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PlusSquare, MapPin, Clock, CheckCircle2, XCircle, AlertCircle, Eye } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { Navbar } from '@/components/layout/Navbar';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import {
  getMyListings, withdrawProperty, Property,
  PROPERTY_TYPE_LABELS, STATUS_LABELS, STATUS_BADGE, formatPrice,
} from '@/lib/properties';

const statusIcons = {
  draft:    <AlertCircle className="w-3.5 h-3.5" />,
  pending:  <Clock className="w-3.5 h-3.5" />,
  approved: <CheckCircle2 className="w-3.5 h-3.5" />,
  rejected: <XCircle className="w-3.5 h-3.5" />,
  sold:     <CheckCircle2 className="w-3.5 h-3.5" />,
  delisted: <XCircle className="w-3.5 h-3.5" />,
};

export default function SellerListingsPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [justSubmitted, setJustSubmitted] = useState(false);
  useEffect(() => setJustSubmitted(new URLSearchParams(window.location.search).get('submitted') === 'true'), []);

  const [listings, setListings] = useState<Property[]>([]);
  const [withdrawing, setWithdrawing] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLoading && !user) router.replace('/auth/login');
    if (!isLoading && user && user.role !== 'seller' && user.role !== 'admin') router.replace('/dashboard');
  }, [isLoading, user, router]);

  useEffect(() => {
    if (user) {
      getMyListings()
        .then(setListings)
        .catch(() => setListings([]))
        .finally(() => setLoading(false));
    }
  }, [user]);

  if (isLoading || loading) return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50">
      <Spinner size="lg" className="text-navy-700" />
    </div>
  );

  return (
    <div className="min-h-screen bg-stone-50">
      <Navbar />

      <div className="bg-navy-950 border-b border-navy-900">
        <div className="max-w-5xl mx-auto px-6 py-8 flex items-center justify-between">
          <div>
            <p className="text-gold-400 text-xs font-semibold uppercase tracking-[0.18em] mb-1">Seller dashboard</p>
            <h1 className="font-display text-2xl font-bold text-white">My Listings</h1>
            <p className="text-navy-300 text-xs mt-1">{listings.length} listing{listings.length !== 1 ? 's' : ''} total</p>
          </div>
          <Link href="/properties/new" className="btn-gold">
            <PlusSquare className="w-4 h-4" /> New listing
          </Link>
        </div>
      </div>

      <main className="max-w-5xl mx-auto px-6 py-8">
        {error && <p role="alert" className="mb-3 text-sm text-red-700">{error}</p>}
        {justSubmitted && (
          <Alert
            variant="success"
            message="Your listing has been submitted for review. Our team will approve it within 1 business day."
            className="mb-6"
          />
        )}

        {listings.length === 0 ? (
          <div className="text-center py-24">
            <div className="w-16 h-16 rounded-full bg-stone-100 flex items-center justify-center mx-auto mb-4">
              <PlusSquare className="w-6 h-6 text-stone-400" />
            </div>
            <h2 className="font-display text-xl font-bold text-navy-900 mb-2">No listings yet</h2>
            <p className="text-stone-400 text-sm mb-6">Create your first property listing and reach buyers globally.</p>
            <Link href="/properties/new" className="btn-primary">Create your first listing</Link>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {listings.map(listing => (
              <div key={listing.id} className="card p-5 flex gap-5 items-start">
                {/* Cover image */}
                <div className="w-24 h-20 rounded-lg overflow-hidden bg-stone-100 shrink-0">
                  {listing.imagePaths.length > 0 ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <PropertyPreviewImage id={listing.id} index={0} alt={listing.title} />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-stone-300 text-2xl">🏠</div>
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div>
                      <p className="font-semibold text-navy-950 text-sm leading-snug">{listing.title}</p>
                      <div className="flex items-center gap-1 text-stone-400 text-xs mt-0.5">
                        <MapPin className="w-3 h-3 shrink-0" />
                        {listing.city}, {listing.country} · {PROPERTY_TYPE_LABELS[listing.propertyType]}
                      </div>
                    </div>
                    <span className={`${STATUS_BADGE[listing.status]} shrink-0 flex items-center gap-1`}>
                      {statusIcons[listing.status]}
                      {STATUS_LABELS[listing.status]}
                    </span>
                  </div>

                  <p className="font-display font-bold text-navy-950 text-base mb-2">
                    {formatPrice(listing.price, listing.currency)}
                  </p>

                  {/* Rejection reason */}
                  {listing.status === 'rejected' && listing.rejectionReason && (
                    <div className="flex gap-2 p-2.5 bg-red-50 border border-red-100 rounded-lg mb-2">
                      <XCircle className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
                      <p className="text-xs text-red-700">{listing.rejectionReason}</p>
                    </div>
                  )}

                  <div className="flex items-center gap-2 text-xs text-stone-400">
                    <span>{listing.imagePaths.length} image{listing.imagePaths.length !== 1 ? 's' : ''}</span>
                    <span>·</span>
                    <span>Created {new Date(listing.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    {listing.publishedAt && (
                      <>
                        <span>·</span>
                        <span className="text-forest-600">Live since {new Date(listing.publishedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-col gap-2 shrink-0">
                  {['pending', 'approved'].includes(listing.status) && (
                    <button type="button" className="btn-outline text-xs" disabled={withdrawing !== null} onClick={async () => {
                      if (listing.status === 'approved' && !window.confirm('Take this listing offline? It must be approved again before buyers can see it.')) return;
                      setWithdrawing(listing.id);
                      setError('');
                      try {
                        await withdrawProperty(listing.id);
                        router.push(`/properties/new?draft=${listing.id}`);
                      } catch (error) {
                        const response = error as { response?: { data?: { message?: unknown } } };
                        const message = response.response?.data?.message;
                        setError(typeof message === 'string' ? message : 'Unable to withdraw this listing. Please refresh and try again.');
                      } finally { setWithdrawing(null); }
                    }}>Withdraw to edit</button>
                  )}
                  {listing.status === 'approved' && (
                    <Link href={`/properties/${listing.id}`} className="btn-outline text-xs px-3 py-1.5 flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" /> View live
                    </Link>
                  )}
                  {['draft', 'rejected'].includes(listing.status) && (
                    <Link href={`/properties/new?draft=${listing.id}`} className="btn-gold text-xs px-3 py-1.5">
                      {listing.status === 'draft' ? 'Edit draft' : 'Edit and resubmit'}
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
