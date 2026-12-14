'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Navbar } from '@/components/layout/Navbar';
import { Deal, DealAction, dealError, downloadAgreement, getDeal, listDeals, sandboxAvailable, updateDeal, uploadAgreement } from '@/lib/deals';

export default function TransactionsPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [list, setList] = useState<Deal[]>([]);
  const [selected, setSelected] = useState<Deal | null>(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [reviewed, setReviewed] = useState('');
  const [consent, setConsent] = useState(false);
  const [pending, setPending] = useState(false);
  const [available, setAvailable] = useState<boolean | null>(null);

  const load = useCallback(async () => {
    try {
      const enabled = await sandboxAvailable();
      setAvailable(enabled);
      if (!enabled) return;
      setList(await listDeals());
      const id = new URLSearchParams(window.location.search).get('id');
      if (id) setSelected(await getDeal(id));
    } catch (error) {
      setError(dealError(error, 'Unable to load transactions.'));
    }
  }, []);

  useEffect(() => {
    if (user) void load();
    else if (!isLoading) router.replace('/auth/login');
  }, [user, isLoading, load, router]);

  async function open(id: string) {
    setError('');
    setPending(true);
    setNote('');
    setConsent(false);
    setReviewed('');
    try {
      setSelected(await getDeal(id));
      window.history.replaceState(null, '', `/transactions?id=${id}`);
    } catch (error) {
      setError(dealError(error, 'Unable to open the transaction.'));
    } finally { setPending(false); }
  }

  async function act(action: DealAction) {
    if (!selected) return;
    setPending(true);
    setError('');
    try {
      const updated = await updateDeal(selected.id, action,
        ['freeze', 'unfreeze', 'note'].includes(action) ? note : undefined,
        action === 'sign' ? reviewed : undefined);
      setSelected(updated);
      setList(previous => previous.map(item => item.id === updated.id ? updated : item));
      setNote('');
      setConsent(false);
    } catch (error) {
      setError(dealError(error, 'Could not update the transaction.'));
    } finally { setPending(false); }
  }

  const admin = user?.role === 'admin';
  const buyer = user?.id === selected?.buyer_id;
  const seller = user?.id === selected?.seller_id;
  const held = selected?.escrow === 'held';
  const released = selected?.escrow === 'released';

  return (
    <div className="min-h-screen bg-stone-50">
      <Navbar />
      <main className="mx-auto max-w-6xl px-6 py-10">
        <h1 className="font-display text-4xl text-navy-950">{admin ? 'Transaction oversight' : 'Property transactions'}</h1>
        {available === null && !error && <p className="mt-4">Loading transactions…</p>}
        {available === false && <p className="mt-4">Transactions are currently unavailable.</p>}
        {error && <p role="alert" className="my-4 text-red-700">{error}</p>}
        {available && <>
          <p className="mt-3 text-sm text-stone-700">Sandbox. Use fictional funds and sample agreements.</p>
          <div className="mt-7 grid gap-5 lg:grid-cols-[1fr_2fr]">
            <section className="card h-fit p-5" aria-label="Transaction list">
              {list.length === 0 ? <p>No sandbox deals yet.</p> : list.map(deal => (
                <button key={deal.id} type="button" disabled={pending} onClick={() => void open(deal.id)}
                  className="block w-full border-b border-stone-100 px-2 py-3 text-left">
                  <span className="block font-semibold">{deal.title}</span>
                  <span className="text-xs text-stone-600">{deal.currency} {deal.amount} · {deal.frozen ? 'Frozen' : deal.escrow.replaceAll('_', ' ')}</span>
                </button>
              ))}
            </section>
            {selected && <section className="card space-y-5 p-6">
              <h2 className="font-display text-2xl">{selected.title}</h2>
              <p>{selected.currency} {selected.amount} in fictional funds</p>
              {released && (
                <p role="status" className="rounded bg-forest-50 p-3 font-semibold text-forest-800">
                  {buyer ? 'Purchased' : seller ? 'Sold' : 'Payout confirmed'} · Sandbox only
                </p>
              )}
              {selected.release_requested && !released && <p role="status">Release requested · Awaiting simulated payout confirmation</p>}
              {selected.frozen && <p role="status" className="rounded bg-gold-50 p-3 text-sm">This sandbox transaction is frozen for review.</p>}
              <ol className="grid gap-2 text-sm sm:grid-cols-2">
                {[
                  ['Identity reviewed', true],
                  ['Simulated funds held', held || released],
                  ['Agreement verified', selected.stage !== 'opened'],
                  ['Simulated transfer complete', released],
                ].map(([label, done]) => <li key={String(label)} className={done ? 'badge-green' : 'badge-gray'}>{done ? '✓ ' : ''}{label}</li>)}
              </ol>
              {buyer && !held && !released && !selected.frozen && <button className="btn-primary" disabled={pending} onClick={() => void act('fund')}>Simulate funding</button>}
              {seller && held && !selected.frozen && !selected.buyer_signed_at && !selected.seller_signed_at && (
                <label className="block text-sm">Upload sample agreement PDF
                  <p className="text-sm text-stone-600">Upload the sale agreement first, then add PDFs such as the title deed and supporting property documents. Each upload adds to the same packet (10 MB and 100 pages total).</p>
                  <input type="file" accept="application/pdf,.pdf" disabled={pending} className="mt-2 block" onChange={async event => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    setPending(true);
                    setError('');
                    try { setSelected(await uploadAgreement(selected.id, file)); }
                    catch (error) { setError(dealError(error, 'Unable to upload the agreement.')); }
                    finally { setPending(false); }
                  }} />
                </label>
              )}
              {selected.agreement_digest && (
                <div className="space-y-3 rounded-lg border border-stone-200 p-4">
                  <p className="text-sm">Buyer {selected.buyer_signed_at ? 'signed' : 'awaiting signature'} · Seller {selected.seller_signed_at ? 'signed' : 'awaiting signature'}</p>
                  <button className="btn-outline" disabled={pending} onClick={() => {
                    void downloadAgreement(selected.id).then(setReviewed).catch(error => setError(dealError(error, 'Download failed.')));
                  }}>Download sample agreement</button>
                  {selected.buyer_signed_at && selected.seller_signed_at && (
                    <button type="button" className="btn-outline ml-2" onClick={() => {
                      void downloadAgreement(selected.id, true).catch(error => setError(dealError(error, 'Download failed.')));
                    }}>Download sandbox signed copy</button>
                  )}
                  {held && !selected.frozen && ((buyer && !selected.buyer_signed_at) || (seller && !selected.seller_signed_at)) && (
                    <div className="space-y-3">
                      <label className="flex items-start gap-2 text-sm">
                        <input type="checkbox" checked={consent} disabled={reviewed !== selected.agreement_digest}
                          onChange={event => setConsent(event.target.checked)} className="mt-1" />
                        I reviewed the downloaded agreement and consent to recording a sandbox signature.
                      </label>
                      <button className="btn-primary" disabled={!consent || pending || reviewed !== selected.agreement_digest} onClick={() => void act('sign')}>Record test signature</button>
                    </div>
                  )}
                </div>
              )}
              {admin && (
                <div className="space-y-3">
                  <label className="label block" htmlFor="dispute-note">Internal dispute note</label>
                  <textarea id="dispute-note" value={note} maxLength={1000} onChange={event => setNote(event.target.value)} className="input-field" />
                  <div className="flex flex-wrap gap-2">
                    <button className="btn-outline" disabled={pending || !note.trim()} onClick={() => void act('note')}>Save note</button>
                    {!released && <button className="btn-outline" disabled={pending || !note.trim()} onClick={() => void act(selected.frozen ? 'unfreeze' : 'freeze')}>{selected.frozen ? 'Unfreeze' : 'Freeze deal'}</button>}
                    {held && !selected.frozen && selected.buyer_signed_at && selected.seller_signed_at && selected.stage === 'opened' &&
                      <button className="btn-primary" disabled={pending} onClick={() => void act('verify')}>Verify sample agreement</button>}
                    {held && !selected.frozen && selected.stage === 'documents_verified' &&
                      <button className="btn-primary" disabled={pending} onClick={() => void act(selected.release_requested ? 'release' : 'request_release')}>
                        {selected.release_requested ? 'Confirm simulated payout' : 'Request simulated release'}
                      </button>}
                  </div>
                </div>
              )}
              <h3 className="font-semibold">Activity</h3>
              <ul className="space-y-2 text-sm text-stone-700">
                {selected.events?.map(event => <li key={event.id}>{new Date(event.created_at).toLocaleString()} · {event.action.replaceAll('_', ' ')}{event.note && <p className="whitespace-pre-wrap">{event.note}</p>}</li>)}
              </ul>
            </section>}
          </div>
        </>}
      </main>
    </div>
  );
}
