'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useProfilePhoto } from '@/lib/profile-photo';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { LogOut, UserRound, Home, PlusSquare, Search, LayoutDashboard } from 'lucide-react';

export function Navbar() {
  const { user, signOut, isLoading } = useAuth();
  const router = useRouter();
  const photo = useProfilePhoto(user?.id);

  const handleSignOut = async () => {
    await signOut();
    router.push('/auth/login');
  };

  return (
    <header className="bg-white border-b border-stone-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">

        {/* Logo */}
        <Link href="/" aria-label="Kleroge home" className="flex items-center gap-3 group shrink-0">
          <div className="w-9 h-9 rounded-full overflow-hidden shadow-sm group-hover:ring-2 group-hover:ring-gold-400 transition-all duration-200">
            <Image src="/kleroge-icon.png" alt="Kleroge" width={36} height={36} className="w-full h-full object-cover" />
          </div>
          <div className="leading-none hidden sm:block">
            <p className="font-display font-semibold text-navy-950 text-lg tracking-tight leading-none">Kleroge</p>
            <p className="text-gold-600 text-[9px] font-semibold uppercase tracking-[0.18em] mt-0.5">Global Real Estate</p>
          </div>
        </Link>

        {/* Nav links */}
        {user && (
          <nav className="hidden md:flex items-center gap-0.5 flex-1 justify-center">
            <Link href="/dashboard" className="btn-ghost text-xs gap-1.5">
              <Home className="w-3.5 h-3.5" /> Dashboard
            </Link>
            <Link href="/properties" className="btn-ghost text-xs gap-1.5">
              <Search className="w-3.5 h-3.5" /> Browse
            </Link>
            {user.role === 'seller' && (
              <>
                <Link href="/properties/new" className="btn-ghost text-xs gap-1.5">
                  <PlusSquare className="w-3.5 h-3.5" /> List Property
                </Link>
                <Link href="/seller/listings" className="btn-ghost text-xs gap-1.5">
                  <LayoutDashboard className="w-3.5 h-3.5" /> My Listings
                </Link>
              </>
            )}
            {user.role === 'admin' && (
              <Link href="/admin" className="btn-ghost text-xs gap-1.5 text-gold-700">
                <LayoutDashboard className="w-3.5 h-3.5" /> Admin Panel
              </Link>
            )}
          </nav>
        )}

        {!isLoading && !user && (
          <nav aria-label="Public navigation" className="flex items-center gap-1 sm:gap-2">
            <Link href="/properties" className="btn-ghost hidden sm:inline-flex">Browse</Link>
            <Link href="/auth/login" className="btn-ghost whitespace-nowrap">Sign in</Link>
            <Link href="/auth/register" className="btn-primary whitespace-nowrap">Sign up</Link>
          </nav>
        )}
        {user && <Link href="/dashboard" className="btn-ghost md:hidden">Dashboard</Link>}
        {user && (
          <details className="relative shrink-0" onKeyDown={event => {
            if (event.key === 'Escape') {
              event.currentTarget.open = false;
              event.currentTarget.querySelector('summary')?.focus();
            }
          }}>
            <summary aria-label="Account" className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-full bg-navy-100 text-navy-800 [&::-webkit-details-marker]:hidden">
              {photo ? <Image src={photo} alt="" width={40} height={40} unoptimized className="h-10 w-10 rounded-full object-cover" />
                : <UserRound aria-hidden="true" className="h-5 w-5" />}
            </summary>
            <nav aria-label="Account" className="absolute right-0 mt-2 w-56 space-y-1 rounded-xl border border-stone-200 bg-white p-3 shadow-lg" onClick={event => {
              if ((event.target as HTMLElement).closest('a')) event.currentTarget.closest('details')?.removeAttribute('open');
            }}>
              <p className="break-words px-2 py-1 text-sm font-semibold">{user.fullName}</p>
              <Link href="/settings" className="btn-ghost w-full justify-start">Profile &amp; settings</Link>
              {user.role !== 'admin' && (
                <Link href="/kyc" className="btn-ghost w-full justify-start">Identity verification</Link>
              )}
              <button type="button" onClick={handleSignOut} className="btn-ghost w-full justify-start">
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </nav>
          </details>
        )}
      </div>
    </header>
  );
}
