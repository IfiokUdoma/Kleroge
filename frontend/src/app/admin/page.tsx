'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, Building2, Clock, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { Navbar } from '@/components/layout/Navbar';
import { Spinner } from '@/components/ui/Spinner';
import { getPendingKyc, getPendingProperties } from '@/lib/admin';

export default function AdminPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [kycCount, setKycCount] = useState<number | null>(null);
  const [propCount, setPropCount] = useState<number | null>(null);

  useEffect(() => {
    if (!isLoading && !user) router.replace('/auth/login');
    if (!isLoading && user && user.role !== 'admin') router.replace('/dashboard');
  }, [isLoading, user, router]);

  useEffect(() => {
    if (user?.role === 'admin') {
      getPendingKyc().then(d => setKycCount(d.length)).catch(() => setKycCount(0));
      getPendingProperties().then(d => setPropCount(d.length)).catch(() => setPropCount(0));
    }
  }, [user]);

  if (!user || user.role !== 'admin' || isLoading) return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50">
      <Spinner size="lg" className="text-navy-700" />
    </div>
  );

  return (
    <div className="min-h-screen bg-stone-50">
      <Navbar />

      <div className="bg-navy-950 border-b border-navy-900">
        <div className="max-w-5xl mx-auto px-6 py-8">
          <p className="text-gold-400 text-xs font-semibold uppercase tracking-[0.18em] mb-1">Kleroge</p>
          <h1 className="font-display text-2xl font-bold text-white">Admin Panel</h1>
          <p className="text-navy-300 text-xs mt-1">Trust & compliance dashboard</p>
        </div>
      </div>

      <main className="max-w-5xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-8">
          <Link href="/admin/kyc" className="card-hover p-6">
            <div className="flex items-start justify-between mb-4">
              <div className="w-10 h-10 rounded-xl bg-gold-50 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 text-gold-600" />
              </div>
              {kycCount !== null && kycCount > 0 && (
                <span className="badge-red">{kycCount} pending</span>
              )}
              {kycCount === 0 && <span className="badge-green"><CheckCircle2 className="w-3 h-3" /> All clear</span>}
            </div>
            <p className="font-semibold text-navy-900 text-sm mb-1">KYC Review Queue</p>
            <p className="text-xs text-stone-400">Review identity verification documents submitted by users.</p>
          </Link>

          <Link href="/admin/properties" className="card-hover p-6">
            <div className="flex items-start justify-between mb-4">
              <div className="w-10 h-10 rounded-xl bg-navy-50 flex items-center justify-center">
                <Building2 className="w-5 h-5 text-navy-600" />
              </div>
              {propCount !== null && propCount > 0 && (
                <span className="badge-red">{propCount} pending</span>
              )}
              {propCount === 0 && <span className="badge-green"><CheckCircle2 className="w-3 h-3" /> All clear</span>}
            </div>
            <p className="font-semibold text-navy-900 text-sm mb-1">Listing Approval Queue</p>
            <p className="text-xs text-stone-400">Review and approve property listings before they go live.</p>
          </Link>
        </div>

        {(kycCount ?? 0) === 0 && (propCount ?? 0) === 0 && (
          <div className="text-center py-12">
            <Clock className="w-8 h-8 text-stone-300 mx-auto mb-3" />
            <p className="text-sm font-medium text-stone-500">All queues are clear</p>
            <p className="text-xs text-stone-400 mt-1">New submissions will appear here automatically.</p>
          </div>
        )}
      </main>
    </div>
  );
}
