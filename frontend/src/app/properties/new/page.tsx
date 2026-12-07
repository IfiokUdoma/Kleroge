'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, CheckCircle2, ImagePlus, Loader2, Send, X } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { Navbar } from '@/components/layout/Navbar';
import { FormField } from '@/components/ui/FormField';
import { SelectField } from '@/components/ui/SelectField';
import { Alert } from '@/components/ui/Alert';
import { Spinner } from '@/components/ui/Spinner';
import {
  createProperty, getOwnedProperty, getPropertyPreviewImage, updateProperty, uploadPropertyDocument, uploadPropertyImage, submitPropertyForApproval,
  Property, PROPERTY_TYPE_LABELS, formatPrice,
} from '@/lib/properties';
import { SUPPORTED_COUNTRIES } from '@/types';

const schema = z.object({
  title: z.string().min(5, 'At least 5 characters').max(200),
  description: z.string().min(20, 'At least 20 characters').max(5000),
  propertyType: z.enum(['residential', 'commercial', 'land', 'industrial', 'mixed_use']),
  country: z.string().length(2, 'Select a country'),
  city: z.string().min(1, 'Required').max(100),
  address: z.string().max(255).optional(),
  price: z.number({ error: 'Enter a valid price' }).positive('Must be positive'),
  currency: z.enum(['USD', 'GBP', 'EUR', 'NGN', 'GHS', 'KES', 'ZAR', 'AED']),
  areaSqm: z.number().positive().optional(),
  bedrooms: z.number().int().min(0).max(100).optional(),
  bathrooms: z.number().int().min(0).max(100).optional(),
});
type FormValues = z.infer<typeof schema>;

const typeOptions = Object.entries(PROPERTY_TYPE_LABELS).map(([v, l]) => ({ value: v, label: l }));
const currencyOptions = ['USD', 'GBP', 'EUR', 'NGN', 'GHS', 'KES', 'ZAR', 'AED'].map(c => ({ value: c, label: c }));
const countryOptions = SUPPORTED_COUNTRIES.map(c => ({ value: c.code, label: c.name }));

type Step = 'details' | 'images' | 'review';

export default function NewPropertyPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [loadingDraft, setLoadingDraft] = useState(false);
  const [step, setStep] = useState<Step>('details');
  const [property, setProperty] = useState<Property | null>(null);
  const [uploadedCount, setUploadedCount] = useState(0); // FIX: track count separately from property state
  const [imagePreviews, setImagePreviews] = useState<string[]>([]); // FIX: local blob URLs for preview
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isLoading) return;
    if (!user) router.replace('/auth/login');
    else if (user.role !== 'seller') router.replace('/dashboard');
    else if (user.kycStatus !== 'approved') router.replace('/kyc');
  }, [isLoading, user, router]);

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { currency: 'USD', propertyType: 'residential' },
  });

  const previewUrls = useRef<string[]>([]);
  useEffect(() => () => previewUrls.current.forEach(url => URL.revokeObjectURL(url)), []);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('draft');
    if (!id || !user || user.role !== 'seller' || user.kycStatus !== 'approved') return;
    let current = true;
    setLoadingDraft(true);
    getOwnedProperty(id).then(async draft => {
      if (!['draft', 'rejected'].includes(draft.status)) throw new Error('Listing is not editable.');
      if (!current) return;
      setProperty(draft);
      setUploadedCount(draft.imagePaths.length);
      reset({
        title: draft.title, description: draft.description, propertyType: draft.propertyType,
        country: draft.country, city: draft.city, price: Number(draft.price), currency: draft.currency,
        address: draft.address ?? '', areaSqm: draft.areaSqm == null ? undefined : Number(draft.areaSqm),
        bedrooms: draft.bedrooms ?? undefined, bathrooms: draft.bathrooms ?? undefined,
      });
      const previews = await Promise.allSettled(draft.imagePaths.map((_, index) => getPropertyPreviewImage(id, index)));
      if (!current) return;
      const urls = previews.flatMap(result => result.status === 'fulfilled' ? [URL.createObjectURL(result.value)] : []);
      previewUrls.current.push(...urls);
      setImagePreviews(urls);
    }).catch(() => {
      if (current) setError('Unable to load this draft. Return to My Listings and try again.');
    }).finally(() => {
      if (current) setLoadingDraft(false);
    });
    return () => { current = false; };
  }, [user, reset]);

  const onDetailsSubmit = async (values: FormValues) => {
    setError(null);
    try {
      const save = property ? updateProperty.bind(null, property.id) : createProperty;
      const created = await save({
        ...values,
        price: Number(values.price),
        areaSqm: values.areaSqm ? Number(values.areaSqm) : undefined,
        bedrooms: values.bedrooms != null ? Number(values.bedrooms) : undefined,
        bathrooms: values.bathrooms != null ? Number(values.bathrooms) : undefined,
      });
      setProperty({ ...created, documentPaths: created.documentPaths ?? property?.documentPaths });
      setStep('images');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
      setError(Array.isArray(msg) ? msg.join(' ') : msg ?? 'Failed to create listing.');
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length || !property) return;

    const remaining = 10 - uploadedCount;
    if (files.length > remaining) {
      setError(`You can only upload ${remaining} more image${remaining !== 1 ? 's' : ''}.`);
      return;
    }

    setUploading(true);
    setError(null);

    for (let index = 0; index < files.length; index++) {
      const file = files[index];
      setUploadProgress(`Uploading image ${index + 1} of ${files.length}…`);
      try {
        const uploaded = await uploadPropertyImage(property.id, file);
        const url = URL.createObjectURL(file);
        previewUrls.current.push(url);
        setProperty(current => ({ ...uploaded, documentPaths: current?.documentPaths }));
        setUploadedCount(uploaded.imagePaths.length);
        setImagePreviews(previous => [...previous, url]);
      } catch {
        setError(`Failed to upload "${file.name}". Earlier uploads were saved.`);
        break;
      }
    }

    setUploading(false);
    setUploadProgress('');
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  const handleSubmitListing = async () => {
    if (!property) return;
    setSubmitting(true);
    setError(null);
    try {
      await submitPropertyForApproval(property.id);
      router.push('/seller/listings?submitted=true');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(msg ?? 'Submission failed. Please try again.');
      setSubmitting(false);
    }
  };

  if (isLoading || loadingDraft || user?.role !== 'seller' || user.kycStatus !== 'approved') return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50">
      <Spinner size="lg" className="text-navy-700" />
    </div>
  );

  return (
    <div className="min-h-screen bg-stone-50">
      <Navbar />

      <div className="bg-navy-950 border-b border-navy-900">
        <div className="max-w-3xl mx-auto px-6 py-8">
          <Link href="/dashboard" className="inline-flex items-center gap-2 text-navy-400 hover:text-gold-400 text-xs font-medium mb-4 transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to dashboard
          </Link>
          <h1 className="font-display text-2xl font-bold text-white">List a Property</h1>
          <p className="text-navy-300 text-xs mt-1">Your listing will be reviewed before going live.</p>
        </div>
      </div>

      {/* Step tabs */}
      <div className="border-b border-stone-200 bg-white">
        <div className="max-w-3xl mx-auto px-6 flex">
          {(['details', 'images', 'review'] as Step[]).map((s, i) => {
            const done = (s === 'details' && (step === 'images' || step === 'review')) ||
                         (s === 'images' && step === 'review');
            return (
              <div key={s} className={`flex items-center gap-2 px-4 py-4 text-xs font-medium border-b-2 transition-colors ${step === s ? 'border-navy-950 text-navy-950' : 'border-transparent text-stone-400'}`}>
                <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${done ? 'bg-forest-600 text-white' : step === s ? 'bg-navy-950 text-white' : 'bg-stone-200 text-stone-500'}`}>
                  {done ? '✓' : i + 1}
                </div>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </div>
            );
          })}
        </div>
      </div>

      <main className="max-w-3xl mx-auto px-6 py-8">
        {error && <Alert message={error} className="mb-6" />}

        {/* Step 1 */}
        {step === 'details' && (
          <form onSubmit={handleSubmit(onDetailsSubmit)} noValidate>
            <div className="card p-6 mb-4">
              <h2 className="font-semibold text-navy-900 text-sm mb-5">Property details</h2>
              <div className="flex flex-col gap-5">
                <FormField label="Listing title" placeholder="e.g. Modern 3-bed apartment in Lekki Phase 1" required error={errors.title?.message} {...register('title')} />
                <div>
                  <label className="label">Description *</label>
                  <textarea rows={4} placeholder="Describe the property — location, condition, unique features…" className="input-field resize-none" {...register('description')} />
                  {errors.description && <p className="text-xs text-red-600 mt-1">{errors.description.message}</p>}
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <SelectField label="Property type" options={typeOptions} required error={errors.propertyType?.message} {...register('propertyType')} />
                  <SelectField label="Country" options={countryOptions} placeholder="Select country" required error={errors.country?.message} {...register('country')} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <FormField label="City" placeholder="e.g. Lagos" required error={errors.city?.message} {...register('city')} />
                  <FormField label="Address" placeholder="Street address (optional)" error={errors.address?.message} {...register('address')} />
                </div>
              </div>
            </div>

            <div className="card p-6 mb-4">
              <h2 className="font-semibold text-navy-900 text-sm mb-5">Pricing</h2>
              <div className="grid grid-cols-3 gap-4">
                <div className="col-span-2">
                  <FormField label="Asking price" type="number" placeholder="0.00" required error={errors.price?.message} {...register('price', { valueAsNumber: true })} />
                </div>
                <SelectField label="Currency" options={currencyOptions} required error={errors.currency?.message} {...register('currency')} />
              </div>
            </div>

            <div className="card p-6 mb-6">
              <h2 className="font-semibold text-navy-900 text-sm mb-5">Specs <span className="text-stone-400 font-normal">(optional)</span></h2>
              <div className="grid grid-cols-3 gap-4">
                <FormField label="Area (m²)" type="number" placeholder="120" error={errors.areaSqm?.message} {...register('areaSqm', { valueAsNumber: true })} />
                <FormField label="Bedrooms" type="number" placeholder="3" error={errors.bedrooms?.message} {...register('bedrooms', { valueAsNumber: true })} />
                <FormField label="Bathrooms" type="number" placeholder="2" error={errors.bathrooms?.message} {...register('bathrooms', { valueAsNumber: true })} />
              </div>
            </div>

            <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-3">
              {isSubmitting ? <><Loader2 className="w-4 h-4 animate-spin" />Saving…</> : 'Save & continue →'}
            </button>
          </form>
        )}

        {/* Step 2 */}
        {step === 'images' && property && (
          <div>
            <div className="card p-6 mb-4">
              <label className="label block mb-2" htmlFor="ownership-document">Ownership or title document</label>
              <input id="ownership-document" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf"
                disabled={uploading || submitting} onChange={async event => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  setUploading(true);
                  setError(null);
                  try {
                    const uploaded = await uploadPropertyDocument(property.id, file);
                    setProperty(current => current ? { ...current, documentPaths: uploaded.documentPaths } : current);
                  } catch {
                    setError('Could not upload the title document.');
                  } finally { setUploading(false); }
                }} />
              {property.documentPaths?.length ? <p className="text-sm mt-2">{property.documentPaths.length} document(s) uploaded</p> : null}
            </div>
            <div className="card p-6 mb-4">
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-semibold text-navy-900 text-sm">Property images</h2>
                <span className="text-xs text-stone-400">{uploadedCount}/10 uploaded</span>
              </div>

              {/* Image grid with actual previews */}
              {imagePreviews.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 mb-5">
                  {imagePreviews.map((src, i) => (
                    <div key={i} className="aspect-square rounded-lg overflow-hidden bg-stone-100 relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt={`Image ${i + 1}`} className="w-full h-full object-cover" />
                      {i === 0 && (
                        <div className="absolute bottom-1 left-1 bg-navy-950/80 text-white text-[9px] px-1.5 py-0.5 rounded font-medium">Cover</div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Upload progress */}
              {uploading && (
                <div className="flex items-center gap-3 mb-4 p-3 bg-navy-50 rounded-lg">
                  <Loader2 className="w-4 h-4 animate-spin text-navy-600 shrink-0" />
                  <p className="text-xs text-navy-700 font-medium">{uploadProgress}</p>
                </div>
              )}

              {uploadedCount < 10 && !uploading && (
                <>
                  <input
                    ref={imageInputRef}
                    type="file"
                    className="hidden"
                    accept=".jpg,.jpeg,.png,.webp"
                    multiple
                    onChange={handleImageUpload}
                  />
                  <button
                    onClick={() => imageInputRef.current?.click()}
                    className="w-full flex flex-col items-center justify-center gap-2 py-8 rounded-xl border-2 border-dashed border-stone-200 text-stone-400 hover:border-navy-300 hover:text-navy-600 hover:bg-navy-50/50 transition-colors"
                  >
                    <ImagePlus className="w-6 h-6" />
                    <p className="text-sm font-medium">
                      {uploadedCount === 0 ? 'Click to add images' : `Add more images (${10 - uploadedCount} remaining)`}
                    </p>
                    <p className="text-xs">JPG, PNG, WEBP · Max 10MB each · First image is the cover</p>
                  </button>
                </>
              )}
            </div>

            <div className="flex gap-3">
              <button onClick={() => setStep('details')} className="btn-outline flex-1 py-3">← Back</button>
              <button
                onClick={() => {
                  if (uploadedCount === 0) { setError('Upload at least 1 image before continuing.'); return; }
                  setError(null);
                  setStep('review');
                }}
                className="btn-primary flex-1 py-3"
              >
                Review & submit →
              </button>
            </div>
          </div>
        )}

        {/* Step 3 */}
        {step === 'review' && property && (
          <div>
            <div className="card p-6 mb-4">
              <div className="flex items-center gap-3 mb-5">
                <CheckCircle2 className="w-5 h-5 text-forest-600" />
                <h2 className="font-semibold text-navy-900 text-sm">Review your listing</h2>
              </div>

              {imagePreviews[0] && (
                <div className="aspect-video rounded-xl overflow-hidden bg-stone-100 mb-5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imagePreviews[0]} alt={property.title} className="w-full h-full object-cover" />
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="text-stone-400 uppercase tracking-wide mb-0.5">Title</p>
                  <p className="font-medium text-navy-900">{property.title}</p>
                </div>
                <div>
                  <p className="text-stone-400 uppercase tracking-wide mb-0.5">Type</p>
                  <p className="font-medium text-navy-900">{PROPERTY_TYPE_LABELS[property.propertyType]}</p>
                </div>
                <div>
                  <p className="text-stone-400 uppercase tracking-wide mb-0.5">Location</p>
                  <p className="font-medium text-navy-900">{property.city}, {property.country}</p>
                </div>
                <div>
                  <p className="text-stone-400 uppercase tracking-wide mb-0.5">Price</p>
                  <p className="font-bold text-navy-950 font-display">{formatPrice(property.price, property.currency)}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-stone-400 uppercase tracking-wide mb-0.5">Images</p>
                  <p className="font-medium text-navy-900">{uploadedCount} image{uploadedCount !== 1 ? 's' : ''} uploaded</p>
                </div>
              </div>

              <div className="mt-5">
                <p className="text-stone-500 text-xs">Description</p>
                <p className="whitespace-pre-wrap text-sm">{property.description}</p>
                {property.address && <p className="mt-2 text-sm">{property.address}</p>}
              </div>
              <div className="mt-5 pt-5 border-t border-stone-100">
                <p className="text-xs text-stone-400">
                  Your listing will be reviewed by our compliance team and go live once approved — typically within 1 business day.
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <button onClick={() => setStep('details')} disabled={submitting} className="btn-outline flex-1 py-3">Edit details</button>
              <button onClick={() => setStep('images')} disabled={submitting} className="btn-outline flex-1 py-3">Edit uploads</button>
              <button onClick={handleSubmitListing} disabled={submitting || uploading} className="btn-gold flex-1 py-3">
                {submitting ? <><Loader2 className="w-4 h-4 animate-spin" />Submitting…</> : <><Send className="w-4 h-4" />Submit for review</>}
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
