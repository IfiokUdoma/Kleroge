'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import apiClient from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';

export default function SettingsPage() {
  const router = useRouter();
  const { user, isLoading, refreshUser } = useAuth();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!isLoading && !user) router.replace('/auth/login');
  }, [isLoading, user, router]);

  async function saveContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const phone = String(new FormData(event.currentTarget).get('phone') ?? '').trim();
    setSaving(true);
    setMessage('');
    try {
      await apiClient.patch('/users/me', { phone });
      setMessage('Contact details saved.');
      await refreshUser().catch(() => undefined);
    } catch {
      setMessage('Could not save your contact details. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  if (isLoading || !user) return null;

  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="mb-6 text-3xl font-semibold text-navy-900">Profile &amp; Settings</h1>
      <section className="card space-y-6 p-6" aria-label="Account details">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div><dt className="text-sm text-stone-600">Name</dt><dd>{user.fullName}</dd></div>
          <div><dt className="text-sm text-stone-600">Email</dt><dd className="break-all">{user.email}</dd></div>
          <div><dt className="text-sm text-stone-600">Account role</dt><dd className="capitalize">{user.role}</dd></div>
          <div><dt className="text-sm text-stone-600">Country</dt><dd>{user.country}</dd></div>
        </dl>
        <form onSubmit={saveContact} className="space-y-3">
          <label htmlFor="phone" className="block text-sm font-medium">Contact phone (optional)</label>
          <input id="phone" name="phone" type="tel" autoComplete="tel" maxLength={32}
            key={user.id} defaultValue={user.phone ?? ''} className="input w-full" />
          <p className="text-sm text-stone-600">Include your country code. Your phone number is visible to KYC reviewers.</p>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save contact details'}</button>
          {message && <p role="status" className="text-sm">{message}</p>}
        </form>
      </section>
    </main>
  );
}
