import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";
import AppLayoutContent from "@/components/AppLayoutContent";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL || "https://rkvalley-admin.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Admin & Faculty Portal | RGUKT RK Valley",
    template: "%s | RGUKT RK Valley Admin",
  },
  description:
    "Secure management portal for RGUKT RK Valley. Manage academic notices, news, tenders, and faculty profiles.",
  keywords: [
    "RGUKT RK Valley",
    "Admin Portal",
    "Faculty Portal",
    "Notices",
    "Tenders",
    "News",
  ],
  authors: [{ name: "RGUKT RK Valley" }],
  creator: "RGUKT RK Valley",
  publisher: "RGUKT RK Valley",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Admin & Faculty Portal | RGUKT RK Valley",
    description:
      "Secure management portal for RGUKT RK Valley. Manage academic notices, news, tenders, and faculty profiles.",
    url: siteUrl,
    siteName: "RGUKT RK Valley Admin & Faculty Portal",
    type: "website",
    locale: "en_IN",
    images: [
      {
        url: `${siteUrl}/og-image.png`,
        width: 1200,
        height: 630,
        alt: "RGUKT RK Valley — Admin & Faculty Portal",
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Admin & Faculty Portal | RGUKT RK Valley",
    description:
      "Secure management portal for RGUKT RK Valley. Manage academic notices, news, tenders, and faculty profiles.",
    images: [`${siteUrl}/og-image.png`],
  },
  icons: {
    icon: "/icon.png",
    shortcut: "/icon.png",
    apple: "/icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-slate-200 min-h-screen">
        <AuthProvider>
          <AppLayoutContent>
            {children}
          </AppLayoutContent>
        </AuthProvider>
      </body>
    </html>
  );
}
