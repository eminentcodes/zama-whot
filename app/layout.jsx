import localFont from 'next/font/local';
import { Navigation } from '../components/navigation';
import { ScrollMotion } from '../components/scroll-motion';
import { WalletProvider } from '../components/wallet';
import './globals.css';

const poppins = localFont({
  src: [
    { path: '../node_modules/@fontsource/poppins/files/poppins-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: '../node_modules/@fontsource/poppins/files/poppins-latin-500-normal.woff2', weight: '500', style: 'normal' },
    { path: '../node_modules/@fontsource/poppins/files/poppins-latin-600-normal.woff2', weight: '600', style: 'normal' },
    { path: '../node_modules/@fontsource/poppins/files/poppins-latin-700-normal.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--poppins', display: 'swap', fallback: ['Arial', 'sans-serif'],
});

export const metadata = {
  title: { default: 'Whot · Confidential card table', template: '%s · Whot' },
  description: 'A private Whot table. Your hand stays sealed until your wallet asks for it.',
};
export const viewport = { themeColor: '#14157b' };

export default function Layout({ children }) {
  return (
    <html lang="en" className={`${poppins.variable} scheme-dark motion-safe:scroll-smooth`}>
      <body className="isolate flex min-h-dvh flex-col bg-night font-body text-cream antialiased [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-sea motion-reduce:**:transition-none short-wide:has-[[data-playfield=whot]]:h-dvh pocket:has-[[data-playfield=whot]]:[--mast-height:3rem]">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-gold focus:p-3 focus:text-night">Skip to content</a>
        <WalletProvider>
          <div aria-hidden="true" data-ground="" className="pointer-events-none fixed inset-0 -z-10 bg-[#14157b] bg-[linear-gradient(90deg,#ffffff05_1px,transparent_1px),linear-gradient(0deg,#ffffff05_1px,transparent_1px)] bg-[size:184px_184px]" />
          <Navigation />
          {children}
          <ScrollMotion />
        </WalletProvider>
      </body>
    </html>
  );
}
