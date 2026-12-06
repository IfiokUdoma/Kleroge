'use client';
import apiClient from '@/lib/api-client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Eye, FileText, Loader2, XCircle, User } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { Navbar } from '@/components/layout/Navbar';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import { getPendingKyc, reviewKyc, KycSubmission, formatDocumentType } from '@/lib/admin';

export default function AdminKycPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [submissions, setSubmissions] = useState<KycSubmission[]>([]);
  const [documentError, setDocumentError] = useState('');
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  useEffect(() => {
    if (!isLoading && !user) router.replace('/auth/login');
    if (!isLoading && user && user.role !== 'admin') router.replace('/dashboard');
  }, [isLoading, user, router]);

  const load = async () => {
    setLoading(true);
    try { setSubmissions(await getPendingKyc()); }
    catch { setSubmissions([]); }
    finally { setLoading(false); }
  };

  useEffect(() => { if (user?.role === 'admin') load(); }, [user]);

  const handleApprove = async (userId: string) => {
    setProcessing(userId);
    setFeedback(null);
    try {
      await reviewKyc(userId, 'approve');
      setFeedback({ type: 'success', msg: `KYC approved for user ${userId.slice(0, 8)}…` });
      await load();
    } catch {
      setFeedback({ type: 'error', msg: 'Approval failed. Please try again.' });
    } finally { setProcessing(null); }
  };

  const handleReject = async (userId: string) => {
    if (!rejectReason.trim()) { setFeedback({ type: 'error', msg: 'Please enter a rejection reason.' }); return; }
    setProcessing(userId);
    setFeedback(null);
    try {
      await reviewKyc(userId, 'reject', rejectReason);
      setFeedback({ type: 'success', msg: 'KYC rejected. User notified.' });
      setRejectingId(null);
      setRejectReason('');
      await load();
    } catch {
      setFeedback({ type: 'error', msg: 'Rejection failed. Please try again.' });
    } finally { setProcessing(null); }
  };

  const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1';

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
          <h1 className="font-display text-2xl font-bold text-white">KYC Review Queue</h1>
          <p className="text-navy-300 text-xs mt-1">{submissions.length} submission{submissions.length !== 1 ? 's' : ''} pending review</p>
        </div>
      </div>

      <main className="max-w-5xl mx-auto px-6 py-8">
        {documentError && <p role="alert" className="text-sm text-red-700">{documentError}</p>}
        {feedback && (
          <Alert variant={feedback.type === 'success' ? 'success' : 'error'} message={feedback.msg} className="mb-6" />
        )}

        {submissions.length === 0 ? (
          <div className="text-center py-24">
            <CheckCircle2 className="w-8 h-8 text-forest-400 mx-auto mb-3" />
            <p className="text-sm font-medium text-stone-500">No pending KYC submissions</p>
            <p className="text-xs text-stone-400 mt-1">All caught up. New submissions will appear here.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {submissions.map(sub => (
              <div key={sub.userId} className="card p-6">
                {/* Header */}
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-navy-100 flex items-center justify-center">
                      <User className="w-4 h-4 text-navy-600" />
                    </div>
                    <div>
                      <p className="font-semibold text-navy-900">{sub.applicant?.fullName ?? sub.userId}</p>
                      {sub.applicant && (
                        <div className="text-xs text-stone-600">
                          <p className="capitalize">{sub.applicant.role} · {sub.applicant.country}</p>
                          <p>{sub.applicant.email}</p>
                          <p>Phone: {sub.applicant.phone ?? 'Not provided'}</p>
                        </div>
                      )}
                      <p className="text-xs text-stone-400">
                        Submitted {new Date(sub.submittedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                  <span className="badge-gold">Pending review</span>
                </div>

                {/* Documents */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
                  {sub.documents.map(doc => (
                    <div key={doc.id} className="p-3 bg-stone-50 rounded-lg border border-stone-100">
                      <p className="text-xs font-semibold text-navy-800 mb-1">{formatDocumentType(doc.documentType)}</p>
                      <div className="flex items-center gap-2 mb-2">
                        <FileText className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                        <p className="text-xs text-stone-500 truncate">{doc.originalName}</p>
                      </div>
                      <button type="button" className="inline-flex items-center gap-1 text-xs font-medium"
                        onClick={async () => {
                          try {
                            const { data } = await apiClient.get<Blob>(`/kyc/documents/${doc.id}/file`, { responseType: 'blob' });
                            const url = URL.createObjectURL(data);
                            const link = document.createElement('a');
                            link.href = url;
                            link.download = doc.originalName;
                            link.click();
                            window.setTimeout(() => URL.revokeObjectURL(url), 30000);
                          } catch {
                            setDocumentError('Unable to download this document.');
                          }
                        }}>
                        <Eye className="w-3 h-3" /> Download document
                      </button>
                    </div>
                  ))}
                </div>

                {/* Rejection reason input */}
                {rejectingId === sub.userId && (
                  <div className="mb-4 p-4 bg-red-50 border border-red-100 rounded-lg">
                    <label className="label text-red-700 mb-2">Rejection reason (shown to user)</label>
                    <textarea
                      rows={2}
                      value={rejectReason}
                      onChange={e => setRejectReason(e.target.value)}
                      placeholder="e.g. Document is blurry or expired. Please resubmit a clear, valid photo."
                      className="input-field resize-none text-xs mb-3"
                    />
                    <div className="flex gap-2">
                      <button onClick={() => handleReject(sub.userId)} disabled={processing === sub.userId} className="btn-primary bg-red-600 hover:bg-red-700 text-xs px-4 py-2">
                        {processing === sub.userId ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <><XCircle className="w-3.5 h-3.5" /> Confirm reject</>}
                      </button>
                      <button onClick={() => { setRejectingId(null); setRejectReason(''); }} className="btn-outline text-xs px-4 py-2">Cancel</button>
                    </div>
                  </div>
                )}

                {/* Action buttons */}
                {rejectingId !== sub.userId && (
                  <div className="flex gap-3">
                    <button onClick={() => handleApprove(sub.userId)} disabled={processing === sub.userId} className="btn-gold flex-1 py-2.5">
                      {processing === sub.userId ? <Loader2 className="w-4 h-4 animate-spin" /> : <><CheckCircle2 className="w-4 h-4" /> Approve KYC</>}
                    </button>
                    <button onClick={() => setRejectingId(sub.userId)} disabled={processing === sub.userId} className="btn-outline flex-1 py-2.5 text-red-600 border-red-200 hover:bg-red-50">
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
