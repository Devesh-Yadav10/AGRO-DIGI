import './globals.css';

export const metadata = {
  title: 'AgriPortal Pakistan — Kisan Digital Hub',
  description: 'Live mandi rates, weather, AI crop guidance and government schemes for Pakistani farmers.',
  manifest: '/manifest.json',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
