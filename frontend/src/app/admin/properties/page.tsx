'use client';
import { PropertyPreviewImage } from '@/components/property/PropertyPreviewImage';
import { downloadPropertyDocument } from '@/lib/properties';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Loader2, MapPin, XCircle, Eye } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { Navbar } from '@/components/layout/Navbar';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import { getPendingProperties, reviewProperty, getPropertyHistory, PropertyStatusHistory } from '@/lib/admin';
import { Property, PROPERTY_TYPE_LABELS, formatPrice, getPropertyImageUrl } from '@/lib/properties';

export default function AdminPropertiesPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [listings, setListings] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [expandedHistory, setExpandedHistory] = useState<string | null>(null);
  const [history, setHistory] = useState<Record<string, PropertyStatusHistory[]>>({});
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  useEffect(() => {
    if (!isLoading && !user) router.replace('/auth/login');
    if (!isLoading && user && user.role !== 'admin') router.replace('/dashboard');
  }, [isLoading, user, router]);

  const load = async () => {
    setLoading(true);
    try { setListings(await getPendingProperties()); }
    catch { setListings([]); }
    finally { setLoading(false); }
  };

  useEffect(() => { if (user?.role === 'admin') load(); }, [user]);

  const handleApprove = async (propertyId: string) => {
    setProcessing(propertyId);
    setFeedback(null);
    try {
      await reviewProperty(propertyId, 'approve');
      setFeedback({ type: 'success', msg: 'Listing approved and now live.' });
      await load();
    } catch {
      setFeedback({ type: 'error', msg: 'Approval failed. Please try again.' });
    } finally { setProcessing(null); }
  };

  const handleReject = async (propertyId: string) => {
    if (!rejectReason.trim()) { setFeedback({ type: 'error', msg: 'Enter a rejection reason.' }); return; }
    setProcessing(propertyId);
    setFeedback(null);
    try {
      await reviewProperty(propertyId, 'reject', rejectReason);
      setFeedback({ type: 'success', msg: 'Listing rejected. Seller notified.' });
      setRejectingId(null);
      setRejectReason('');
      await load();
    } catch {
      setFeedback({ type: 'error', msg: 'Rejection failed. Please try again.' });
    } finally { setProcessing(null); }
  };

  const toggleHistory = async (propertyId: string) => {
    if (expandedHistory === propertyId) { setExpandedHistory(null); return; }
    if (!history[propertyId]) {
      try {
        const h = await getPropertyHistory(propertyId);
        setHistory(prev => ({ ...prev, [propertyId]: h }));
      } catch { /* silent */ }
    }
    setExpandedHistory(propertyId);
  };

  if (!user || user.role !== 'admin' || isLoading || loading) return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50">
      <Spinner size="lg" className="text-navy-700" />
    </div>
  );

  return (
    <div className="min-h-screen bg-stone-50">
      <Navbar />

      <div className="bg-navy-950 border-b border-navy-900">
        <div className="max-w-5xl mx-auto px-6 py-8">
          <Link href="/admin" className="inline-flex items-center gap-2 text-navy-400 hover:text-gold-400 text-xs mb-4 transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to admin panel
          </Link>
          <h1 className="font-display text-2xl font-bold text-white">Listing Approval Queue</h1>
          <p className="text-navy-300 text-xs mt-1">{listings.length} listing{listings.length !== 1 ? 's' : ''} pending approval</p>
        </div>
      </div>

      <main className="max-w-5xl mx-auto px-6 py-8">
        {feedback && (
          <Alert variant={feedback.type === 'success' ? 'success' : 'error'} message={feedback.msg} className="mb-6" />
        )}

        {listings.length === 0 ? (
          <div className="text-center py-24">
            <CheckCircle2 className="w-8 h-8 text-forest-400 mx-auto mb-3" />
            <p className="text-sm font-medium text-stone-500">No listings pending approval</p>
            <p className="text-xs text-stone-400 mt-1">New submissions will appear here automatically.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {listings.map(listing => (
              <div key={listing.id} className="card p-6">
                {/* Property summary */}
                <div className="flex gap-4 mb-5">
                  <div className="w-28 h-24 rounded-xl overflow-hidden bg-stone-100 shrink-0">
                    {listing.imagePaths.length > 0 ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <PropertyPreviewImage id={listing.id} index={0} alt={listing.title} />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-3xl">🏠</div>
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-navy-950 mb-1">{listing.title}</p>
                    <div className="flex items-center gap-1 text-stone-400 text-xs mb-2">
                      <MapPin className="w-3 h-3" />{listing.city}, {listing.country}
                      <span className="mx-1">·</span>
                      {PROPERTY_TYPE_LABELS[listing.propertyType]}
                    </div>
                    <p className="font-display font-bold text-navy-950 text-lg">{formatPrice(listing.price, listing.currency)}</p>
                    <div className="flex gap-3 text-xs text-stone-400 mt-1">
                      {listing.areaSqm && <span>{listing.areaSqm}m²</span>}
                      {listing.bedrooms != null && <span>{listing.bedrooms} bed</span>}
                      {listing.bathrooms != null && <span>{listing.bathrooms} bath</span>}
                      <span>{listing.imagePaths.length} image{listing.imagePaths.length !== 1 ? 's' : ''}</span>
                    </div>
                  </div>
                </div>

                {/* Description */}
                <div className="p-4 bg-stone-50 rounded-lg mb-4">
                  <p className="text-xs text-navy-800 font-medium mb-1">Description</p>
                  <p className="text-xs text-stone-600 leading-relaxed line-clamp-4">{listing.description}</p>
                </div>

                {/* Image gallery */}
                <div className="mb-4 flex flex-wrap gap-2">
                  {listing.documentPaths?.map((_, index) => (
                    <button key={index} type="button" className="btn-outline text-xs"
                      onClick={() => void downloadPropertyDocument(listing.id, index).catch(() => setFeedback({ type: 'error', msg: 'Unable to download this document.' }))}>
                      Download title document {index + 1}
                    </button>
                  ))}
                </div>
                {listing.imagePaths.length > 1 && (
                  <div className="grid grid-cols-5 gap-2 mb-4">
                    {listing.imagePaths.slice(0, 5).map((_, i) => (
                      <div key={i} className="aspect-square rounded-lg overflow-hidden bg-stone-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <PropertyPreviewImage id={listing.id} index={i} alt={`Property photo ${i + 1}`} />
                      </div>
                    ))}
                  </div>
                )}

                {/* Seller info */}
                <div className="flex items-center gap-2 mb-4 text-xs text-stone-400">
                  <span>Seller ID: <span className="font-mono text-navy-600">{listing.sellerId.slice(0, 12)}…</span></span>
                  <span>·</span>
                  <span>Listed {new Date(listing.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                  <button onClick={() => toggleHistory(listing.id)} className="ml-auto text-navy-500 hover:text-gold-600 transition-colors flex items-center gap-1">
                    <Eye className="w-3 h-3" />
                    {expandedHistory === listing.id ? 'Hide history' : 'View history'}
                  </button>
                </div>

                {/* Status history */}
                {expandedHistory === listing.id && history[listing.id] && (
                  <div className="mb-4 p-3 bg-stone-50 rounded-lg border border-stone-100">
                    <p className="text-xs font-semibold text-navy-700 mb-2">Status history</p>
                    <div className="flex flex-col gap-1.5">
                      {history[listing.id].map(h => (
                        <div key={h.id} className="flex items-center gap-2 text-xs">
                          <span className="text-stone-400 font-mono text-[10px]">{new Date(h.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                          <span className="badge-gray">{h.fromStatus} → {h.toStatus}</span>
                          {h.note && <span className="text-stone-500 truncate">{h.note}</span>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Rejection input */}
                {rejectingId === listing.id && (
                  <div className="mb-4 p-4 bg-red-50 border border-red-100 rounded-lg">
                    <label className="label text-red-700 mb-2">Rejection reason (shown to seller)</label>
                    <textarea
                      rows={2}
                      value={rejectReason}
                      onChange={e => setRejectReason(e.target.value)}
                      placeholder="e.g. Images are unclear. Please upload high-resolution photos of the property."
                      className="input-field resize-none text-xs mb-3"
                    />
                    <div className="flex gap-2">
                      <button onClick={() => handleReject(listing.id)} disabled={processing === listing.id} className="btn-primary bg-red-600 hover:bg-red-700 text-xs px-4 py-2">
                        {processing === listing.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <><XCircle className="w-3.5 h-3.5" /> Confirm reject</>}
                      </button>
                      <button onClick={() => { setRejectingId(null); setRejectReason(''); }} className="btn-outline text-xs px-4 py-2">Cancel</button>
                    </div>
                  </div>
                )}

                {/* Actions */}
                {rejectingId !== listing.id && (
                  <div className="flex gap-3">
                    <button onClick={() => handleApprove(listing.id)} disabled={processing === listing.id} className="btn-gold flex-1 py-2.5">
                      {processing === listing.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <><CheckCircle2 className="w-4 h-4" /> Approve & publish</>}
                    </button>
                    <button onClick={() => setRejectingId(listing.id)} disabled={processing === listing.id} className="btn-outline flex-1 py-2.5 text-red-600 border-red-200 hover:bg-red-50">
                      <XCircle className="w-4 h-4" /> Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
