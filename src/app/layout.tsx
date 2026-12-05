import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'PropStage AI — Virtual Staging, 3D Spatial View & Video Tours for Property Agents',
  description:
    'Upload property listing photos for instant AI virtual staging (presets, custom style prompts, or style reference photos), interactive Three.js 3D spatial exploration, and Veo cinematic video walkthroughs.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0b0d10] text-[#f4f2ed] selection:bg-[#d4af7a]/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
