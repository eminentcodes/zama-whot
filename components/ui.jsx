import Link from 'next/link';

export function Icon({ name, className = '' }) {
  return <svg aria-hidden="true" focusable="false" className={`inline-block size-[1.2em] shrink-0 fill-current align-middle ${className}`}><use href={`/icons.svg#${name}`} /></svg>;
}
export function Eyeline({ children }) {
  return <div className="chapter flex items-center gap-2 text-sea"><span className="size-1.5 rounded-full bg-sea shadow-[0_0_10px_#43ddac]" />{children}</div>;
}
export function Back({ href='/arena', children='Arcade floor' }) {
  return <Link href={href} className="inline-flex min-h-11 items-center gap-2 text-sm text-muted hover:text-gold"><Icon name="arrow-left" />{children}</Link>;
}
export function PrimaryLink({ href, children }) {
  return <Link className="primary" href={href}>{children}<Icon name="arrow-right" /></Link>;
}
