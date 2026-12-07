import type {Metadata} from 'next';
import './globals.css'; // Global styles

export const metadata: Metadata = {
  title: 'Fichas Técnicas Andexport',
  description: 'Generador de fichas técnicas de Andexport',
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="es">
      <head>
        <link rel="stylesheet" href="/print.css" media="print" />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
