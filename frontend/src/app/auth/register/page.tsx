'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { FormField } from '@/components/ui/FormField';
import { SelectField } from '@/components/ui/SelectField';
import { Alert } from '@/components/ui/Alert';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/lib/auth-context';
import { SUPPORTED_COUNTRIES } from '@/types';

const schema = z.object({
  fullName: z.string().min(2).max(120),
  phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/, "Enter your phone with its country code"),
  email: z.string().email('Enter a valid email'),
  password: z.string().min(10,'At least 10 characters').regex(/[A-Z]/,'Include uppercase').regex(/[a-z]/,'Include lowercase').regex(/\d/,'Include a number').regex(/[^a-zA-Z0-9]/,'Include a symbol'),
  confirmPassword: z.string(),
  country: z.string().length(2,'Select a country'),
  role: z.enum(['buyer','seller'],{ error: 'Select account type' }),
}).refine(d => d.password === d.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' });
type F = z.infer<typeof schema>;

export default function RegisterPage() {
  const router = useRouter(); const { signUp } = useAuth(); const [err, setErr] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<F>({ resolver: zodResolver(schema) });
  const onSubmit = async (v: F) => { setErr(null); try { await signUp({ fullName: v.fullName, email: v.email, password: v.password, phone: v.phone, country: v.country, role: v.role }); router.push('/dashboard'); } catch (e: unknown) { const msg = (e as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message; setErr(Array.isArray(msg) ? msg.join(' ') : msg ?? 'Something went wrong.'); } };
  return (
    <AuthLayout>
      <div className="mb-7">
        <p className="text-xs font-semibold uppercase tracking-[0.15em] text-gold-600 mb-3">Get started</p>
        <h2 className="font-display text-3xl font-bold text-navy-950 mb-2">Create your account</h2>
        <p className="text-stone-500 text-sm">Already registered? <Link href="/auth/login" className="text-navy-700 font-semibold hover:text-gold-600 transition-colors">Sign in →</Link></p>
      </div>
      {err && <Alert message={err} className="mb-5" />}
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <FormField label="Full name" type="text" autoComplete="name" placeholder="Ada Okafor" required error={errors.fullName?.message} {...register('fullName')} />
        <FormField label="Email address" type="email" autoComplete="email" placeholder="ada@example.com" required error={errors.email?.message} {...register('email')} />
        <FormField label="Password" type="password" autoComplete="new-password" placeholder="Min. 10 characters" required hint="Uppercase · lowercase · number · symbol" error={errors.password?.message} {...register('password')} />
        <FormField label="Confirm password" type="password" autoComplete="new-password" placeholder="Re-enter password" required error={errors.confirmPassword?.message} {...register('confirmPassword')} />
        <FormField label="Phone number" type="tel" autoComplete="tel" placeholder="+2348012345678" required error={errors.phone?.message} {...register('phone')} />
        <SelectField label="Country" options={SUPPORTED_COUNTRIES.map(c=>({value:c.code,label:c.name}))} placeholder="Select your country" required error={errors.country?.message} {...register('country')} />
        <SelectField label="I want to" options={[{value:'buyer',label:'Buyer — browse and purchase property'},{value:'seller',label:'Seller — list property for sale'}]} placeholder="Select account type" required error={errors.role?.message} {...register('role')} />
        <button type="submit" disabled={isSubmitting} className="btn-primary w-full mt-2 py-3">
          {isSubmitting ? <><Spinner size="sm" className="text-white" />Creating account…</> : 'Create account'}
        </button>
      </form>
      <p className="mt-5 text-xs text-stone-400 text-center">By signing up you agree to Kleroge&apos;s Terms of Service and Privacy Policy.</p>
    </AuthLayout>
  );
}
