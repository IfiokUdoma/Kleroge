'use client';
import { useEffect, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { Navbar } from '@/components/layout/Navbar';
import { PropertyCard } from '@/components/property/PropertyCard';
import { Spinner } from '@/components/ui/Spinner';
import { Property, getApprovedListings } from '@/lib/properties';
import { SUPPORTED_COUNTRIES } from '@/types';

const typeOptions = [{ value: '', label: 'All types' }, { value: 'residential', label: 'Residential' }, { value: 'commercial', label: 'Commercial' }, { value: 'land', label: 'Land' }, { value: 'industrial', label: 'Industrial' }, { value: 'mixed_use', label: 'Mixed Use' }];

export default function PropertiesPage() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [applied, setApplied] = useState<Parameters<typeof getApprovedListings>[0]>({});
  const [error, setError] = useState(false);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [currency, setCurrency] = useState('');
  const [country, setCountry] = useState(''); const [city, setCity] = useState(''); const [type, setType] = useState('');

  const load = async () => loadPage({
    country, q: city, type, minPrice: currency ? minPrice : '', maxPrice: currency ? maxPrice : '', currency,
  }, 1);

  const loadPage = async (filters: Parameters<typeof getApprovedListings>[0], targetPage: number) => {
    setLoading(true);
    setError(false);
    try {
      setProperties(await getApprovedListings({ ...filters, page: targetPage }));
      setApplied(filters);
      setPage(targetPage);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    const initialQuery = new URLSearchParams(window.location.search).get('q') ?? '';
    setCity(initialQuery);
    void loadPage({ q: initialQuery }, 1);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="min-h-screen bg-stone-50">
      <Navbar />
      <div className="bg-navy-950">
        <div className="max-w-7xl mx-auto px-6 py-12 text-center">
          <p className="text-gold-400 text-xs font-semibold uppercase tracking-[0.2em] mb-3">Global listings</p>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-white mb-4">Find your next property</h1>
          <p className="text-navy-300 text-sm mb-8">Verified listings across borders. Own anywhere.</p>
          <div className="max-w-2xl mx-auto flex gap-2">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
              <input type="text" aria-label="Search by city or listing title" placeholder="City or property name" value={city} onChange={e => setCity(e.target.value)} onKeyDown={e => e.key === 'Enter' && load()} className="w-full pl-10 pr-4 py-3 rounded-lg text-sm bg-white border-0 text-navy-950 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-gold-400" />
            </div>
            <button onClick={() => void load()} className="btn-gold px-6 py-3">Search</button>
          </div>
        </div>
      </div>
      <div className="bg-white border-b border-stone-200 sticky top-16 z-30">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center gap-3 overflow-x-auto">
          <SlidersHorizontal className="w-4 h-4 text-stone-400 shrink-0" />
          <select value={country} onChange={e => setCountry(e.target.value)} className="text-xs border border-stone-200 rounded-lg px-3 py-1.5 bg-white text-navy-900 focus:outline-none">
            <option value="">All countries</option>
            {SUPPORTED_COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
          <select value={type} onChange={e => setType(e.target.value)} className="text-xs border border-stone-200 rounded-lg px-3 py-1.5 bg-white text-navy-900 focus:outline-none">
            {typeOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select aria-label="Price currency" value={currency} onChange={e => setCurrency(e.target.value)} className="input-field w-32 shrink-0">
            <option value="">Currency</option>
            {['USD', 'GBP', 'EUR', 'NGN', 'GHS', 'KES', 'ZAR', 'AED'].map(code => <option key={code}>{code}</option>)}
          </select>
          <input aria-label="Minimum price" placeholder="Min price" type="number" min="0" disabled={!currency}
            className="input-field w-28 shrink-0" value={minPrice} onChange={e => setMinPrice(e.target.value)} />
          <input aria-label="Maximum price" placeholder="Max price" type="number" min="0" disabled={!currency}
            className="input-field w-28 shrink-0" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} />
          <button onClick={() => void load()} className="btn-primary text-xs px-4 py-1.5 ml-auto shrink-0">Apply</button>
        </div>
      </div>
      <main className="max-w-7xl mx-auto px-6 py-8">
        {loading ? <div className="flex items-center justify-center py-24"><Spinner size="lg" className="text-navy-700" /></div>
        : error ? <p role="alert">Unable to load listings. Check your filters and try again.</p> : properties.length === 0 ? (
          <div className="text-center py-24">
            <Search className="w-8 h-8 text-stone-300 mx-auto mb-3" />
            <h2 className="font-display text-xl font-bold text-navy-900 mb-2">No listings found</h2>
            <p className="text-stone-400 text-sm">Try adjusting filters or check back soon.</p>
          </div>
        ) : (
          <>
            <p className="text-xs text-stone-400 mb-6">{properties.length} listing{properties.length !== 1 ? 's' : ''} found</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {properties.map(p => <PropertyCard key={p.id} property={p} />)}
            </div>
          </>
        )}
        {!loading && !error && (page > 1 || properties.length === 24) && (
          <nav aria-label="Listing result pages" className="mt-6 flex items-center justify-center gap-3">
            <button className="btn-outline" disabled={page <= 1} onClick={() => void loadPage(applied, page - 1)}>Previous</button>
            <span aria-live="polite" className="text-sm">Page {page}</span>
            <button className="btn-outline" disabled={properties.length < 24 || page >= 1000}
              onClick={() => void loadPage(applied, page + 1)}>Next</button>
          </nav>
        )}
      </main>
    </div>
  );
}
