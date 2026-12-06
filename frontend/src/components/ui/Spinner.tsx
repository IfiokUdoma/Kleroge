import { clsx } from 'clsx';
export function Spinner({ size = 'md', className }: { size?: 'sm'|'md'|'lg'; className?: string }) {
  return <span role="status" aria-label="Loading" className={clsx('inline-block rounded-full border-2 border-current border-t-transparent animate-spin', size==='sm'&&'w-4 h-4', size==='md'&&'w-5 h-5', size==='lg'&&'w-7 h-7', className)} />;
}
