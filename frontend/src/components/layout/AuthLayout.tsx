import React from 'react';
import Image from 'next/image';
export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex">
      <div className="hidden lg:flex lg:w-[42%] xl:w-[45%] flex-col justify-between p-14 relative overflow-hidden" style={{ background: 'linear-gradient(160deg, #0f1528 0%, #1a2240 45%, #17693d 100%)' }}>
        <Image src="/kleroge-architecture.webp" alt="" fill priority sizes="45vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/55 to-navy-950/50" />
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-white/10 border border-white/20 flex items-center justify-center">
            <Image src="/kleroge-icon.png" alt="" width={40} height={40} className="rounded-lg" />
          </div>
          <div>
            <p className="font-display text-white font-semibold text-xl tracking-tight leading-none">Kleroge</p>
            <p className="text-gold-400 text-[9px] uppercase tracking-[0.2em] mt-0.5 font-medium">Global Real Estate</p>
          </div>
        </div>
        <div className="relative z-10">
          <div className="w-10 h-0.5 bg-gold-500 mb-8"/>
          <h1 className="font-display text-5xl xl:text-6xl font-bold text-white leading-[1.05] mb-6">Find property.<br/><span className="text-gold-400">Look beyond borders.</span></h1>
          <p className="text-navy-200 text-sm leading-relaxed max-w-xs">The digital infrastructure for borderless property ownership. Discover, acquire, and own real estate — anywhere on earth.</p>
        </div>
        <div className="relative z-10 flex items-center justify-between">
          <p className="text-navy-400 text-xs">© {new Date().getFullYear()} Kleroge · Khokmah Technologies</p>
          <div className="flex gap-1"><div className="w-1.5 h-1.5 rounded-full bg-gold-500"/><div className="w-1.5 h-1.5 rounded-full bg-forest-500"/><div className="w-1.5 h-1.5 rounded-full bg-navy-400"/></div>
        </div>
      </div>
      <div className="flex-1 flex flex-col bg-stone-50">
        <div className="lg:hidden flex items-center gap-3 px-6 py-4 border-b border-stone-200 bg-white">
          <div className="w-8 h-8 rounded-full bg-navy-950 flex items-center justify-center"><span className="font-display text-white font-bold text-sm">K</span></div>
          <div><p className="font-display font-semibold text-navy-950 text-base leading-none">Kleroge</p><p className="text-gold-600 text-[9px] uppercase tracking-[0.15em]">Global Real Estate</p></div>
        </div>
        <div className="flex-1 flex items-center justify-center p-6 py-12"><div className="w-full max-w-md">{children}</div></div>
      </div>
    </div>
  );
}
