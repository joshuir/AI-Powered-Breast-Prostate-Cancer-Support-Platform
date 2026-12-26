const SIZE = { sm: "size-10 text-[14px]", md: "size-14 text-lg", lg: "size-20 text-2xl", xl: "size-24 text-3xl sm:size-28" };
/** A profile photograph, or the person's initials when there is none. Decorative: the name is always written beside it. */
export function Avatar({ name, src, size = "md", className = "" }: { name: string; src?: string; size?: keyof typeof SIZE; className?: string }) {
  const box = `${SIZE[size]} shrink-0 rounded-full ${className}`;
  // eslint-disable-next-line @next/next/no-img-element -- a small private image already inside the page
  if (src) return <img src={src} alt="" className={`${box} object-cover`} />;
  return <span aria-hidden className={`${box} grid place-items-center bg-deep font-bold text-white`}>{name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</span>;
}
