import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, KeyRound } from 'lucide-react';
import { Navbar } from '@/components/layout/Navbar';

export default function Home() {
  return (
    <div className="min-h-screen bg-stone-50">
      <Navbar />
      <main>
        <section className="bg-navy-950 text-white">
          <div className="mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1fr)] items-center gap-12 px-6 py-20 md:grid-cols-[1.1fr_0.9fr] md:py-28">
            <div className="min-w-0">
              <p className="mb-4 text-sm font-semibold text-gold-400">Kleroge real estate marketplace</p>
              <h1 className="max-w-2xl font-display text-5xl leading-[1.05] md:text-7xl">Find property across borders.</h1>
              <p className="my-6 max-w-lg text-lg text-stone-300">Browse reviewed listings, compare asking prices in their listed currencies and see what each property offers.</p>
              <form action="/properties" className="flex max-w-xl flex-col gap-2 rounded-xl bg-white p-2 sm:flex-row">
                <label htmlFor="location-search" className="sr-only">Search by city or property name</label>
                <input id="location-search" name="q" maxLength={100} className="min-w-0 flex-1 px-3 py-2 text-sm text-navy-950"
                  placeholder="City or property name" />
                <button type="submit" className="btn-gold whitespace-nowrap">Find property <ArrowUpRight size={16} /></button>
              </form>
              <Link href="/auth/register" className="mt-5 inline-flex items-center gap-2 text-sm text-gold-400">Create an account <ArrowUpRight size={15} /></Link>
            </div>
            <div className="relative min-h-96 overflow-hidden rounded-2xl border border-white/15 bg-forest-900">
              <Image src="/kleroge-architecture.webp" alt="Illustrative contemporary residence with limestone walls and palms"
                fill priority sizes="(max-width: 768px) 100vw, 44vw" className="object-cover" />
              <p className="absolute bottom-3 right-3 rounded bg-navy-950/80 px-2 py-1 text-xs text-white">Architectural illustration</p>
            </div>
          </div>
        </section>
        <section className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-6 py-12">
          <div className="flex items-center gap-4"><KeyRound className="text-forest-700" /><h2 className="font-display text-2xl text-navy-950">Have a property to sell?</h2></div>
          <Link href="/properties/new" className="btn-outline">List a property <ArrowUpRight size={16} /></Link>
        </section>
      </main>
    </div>
  );
}
