'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Image from 'next/image';
import { Navbar } from '@/components/layout/Navbar';
import { uploadProfilePhoto, useProfilePhoto } from '@/lib/profile-photo';
import { useRouter } from 'next/navigation';
import apiClient from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';

export default function SettingsPage() {
  const router = useRouter();
  const { user, isLoading, refreshUser } = useAuth();
  const photo = useProfilePhoto(user?.id);
  const [uploading, setUploading] = useState(false);
  const [photoMessage, setPhotoMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!isLoading && !user) router.replace('/auth/login');
  }, [isLoading, user, router]);

  async function saveContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const phone = String(form.get('phone') ?? '').trim();
    const preferredCurrency = String(form.get('preferredCurrency') ?? '').trim().toUpperCase();
    setSaving(true);
    setMessage('');
    try {
      await apiClient.patch('/users/me', { phone, preferredCurrency });
      setMessage('Contact details saved.');
      await refreshUser().catch(() => undefined);
    } catch {
      setMessage('Could not save your contact details. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  async function savePhoto(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get('photo');
    if (!(file instanceof File) || !file.size || file.size > 2 * 1024 * 1024) {
      setPhotoMessage('Choose an image up to 2 MB.');
      return;
    }
    setUploading(true);
    try {
      await uploadProfilePhoto(file);
      form.reset();
      setPhotoMessage('Profile photo saved.');
    } catch (error) {
      const response = (error as { response?: { status?: number } }).response;
      setPhotoMessage(response?.status === 400
        ? 'Choose a valid JPEG, PNG, or WebP image.'
        : response?.status === 413
          ? 'Choose an image up to 2 MB.'
          : 'Photo upload is unavailable. Please try again later.');
    } finally {
      setUploading(false);
    }
  }

  if (isLoading || !user) return null;

  return (
    <>
    <Navbar />
    <main className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="mb-6 text-3xl font-semibold text-navy-900">Profile &amp; Settings</h1>
      <section className="card space-y-6 p-6" aria-label="Account details">
        <form onSubmit={savePhoto} className="space-y-3">
          {photo && <Image src={photo} alt="Your profile photo" width={80} height={80} unoptimized className="h-20 w-20 rounded-full object-cover" />}
          <label htmlFor="photo" className="block text-sm font-medium">Profile photo</label>
          <input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" required className="block max-w-full" />
          <button type="submit" disabled={uploading} className="btn-outline">{uploading ? 'Uploading…' : 'Upload photo'}</button>
          {photoMessage && <p role="status" className="text-sm">{photoMessage}</p>}
        </form>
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
          <label htmlFor="preferredCurrency" className="block text-sm font-medium">Preferred currency</label>
          <input id="preferredCurrency" name="preferredCurrency" defaultValue={user.preferredCurrency}
            required pattern="[A-Za-z]{3}" maxLength={3} className="input w-full" />
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save contact details'}</button>
          {message && <p role="status" className="text-sm">{message}</p>}
        </form>
      </section>
    </main>
    </>
  );
}
