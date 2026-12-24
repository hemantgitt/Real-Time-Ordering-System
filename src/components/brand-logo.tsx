/** The Parosa logo (public/logo.png). It is already round, so just give it a size. */
export function BrandLogo({ className = "size-10" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/logo.png" alt="Parosa" className={`shrink-0 rounded-full ${className}`} />;
}
