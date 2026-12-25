import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/shared/theme-provider";
import { CookieConsent } from "@/components/shared/cookie-consent";
import { SkipNav } from "@/components/shared/skip-nav";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { FormbricksProvider } from "@/components/shared/formbricks-provider";
import { PUBLIC_PLANS } from "@/lib/plans";

const interSans = Inter({ variable: "--font-sans", subsets: ["latin"], display: "swap" });
const jetbrainsMono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"], display: "swap" });

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0A0A0A",
};

export const metadata: Metadata = {
  title: { default: "SendQuote — Interior Quotation Software for Design-and-Build Studios", template: "%s | SendQuote" },
  description: "Send a signed, advance-paid interior quote on WhatsApp today. Room-wise BOQ, option toggling, e-sign and UPI advance for owner-operated interior studios. Free plan: 3 active deal rooms.",
  keywords: ["interior quotation software", "interior BOQ software India", "interior design quote software", "modular kitchen quotation software", "BOQ format for interiors", "interior estimate software Pune", "WhatsApp quote for interior designers", "GST quote software India", "SendQuote"],
  metadataBase: new URL("https://sendquote.in"),
  authors: [{ name: "SendQuote" }], creator: "SendQuote", publisher: "SendQuote", category: "Business Tools",
  openGraph: {
    title: "SendQuote — Interior Quotation Software for Studios",
    description: "Room-wise interior BOQ on one WhatsApp link: clients toggle options, e-sign and pay the UPI booking advance. Built for owner-operated design-and-build studios.",
    url: "https://sendquote.in", siteName: "SendQuote", locale: "en_IN", type: "website",
    images: [{ url: "https://sendquote.in/og-image.webp", width: 1200, height: 630, alt: "SendQuote - Interior Quotation Software" }],
  },
  twitter: {
    card: "summary_large_image", site: "@sendquote", creator: "@sendquote",
    title: "SendQuote — Interior Quotation Software for Studios",
    description: "Room-wise interior BOQ on one WhatsApp link: clients toggle options, e-sign and pay the UPI booking advance. Built for owner-operated design-and-build studios.",
    images: ["https://sendquote.in/og-image.webp"],
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-video-preview": -1, "max-image-preview": "large", "max-snippet": -1 } },
  alternates: { languages: { "en-IN": "https://sendquote.in" } },
  icons: { icon: "/favicon.ico", apple: "/apple-touch-icon.png" },
  manifest: "/manifest.json",
  other: { "google-site-verification": process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION || "" },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization", "@id": "https://sendquote.in/#organization",
      name: "SendQuote", alternateName: "SendQuote India", url: "https://sendquote.in",
      logo: { "@type": "ImageObject", url: "https://sendquote.in/logo-icon.svg", width: 36, height: 36 },
      address: { "@type": "PostalAddress", addressCountry: "IN" },
      sameAs: ["https://twitter.com/sendquote", "https://sendquote.in"],
      contactPoint: [
        { "@type": "ContactPoint", email: "support@sendquote.in", contactType: "customer support", availableLanguage: ["English", "Hindi"] },
        { "@type": "ContactPoint", email: "sales@sendquote.in", contactType: "sales", availableLanguage: ["English", "Hindi"] },
      ],
      foundingDate: "2025",
      description: "Quote-to-close system for owner-operated interior design-and-build studios: room-wise BOQ, WhatsApp deal room, e-sign and advance collection.",
    },
    {
      "@type": "SoftwareApplication", "@id": "https://sendquote.in/#software",
      name: "SendQuote", applicationCategory: "BusinessApplication", operatingSystem: "Web",
      // Derived from src/lib/plans.ts — the pricing single source of truth.
      offers: PUBLIC_PLANS.flatMap((plan) => [
        {
          "@type": "Offer", price: String(plan.monthlyInr), priceCurrency: "INR",
          name: `${plan.name} (monthly)`, description: plan.features.join(", "),
        },
        ...(plan.annualInr
          ? [{
              "@type": "Offer", price: String(plan.annualInr), priceCurrency: "INR",
              name: `${plan.name} (annual)`, description: plan.features.join(", "),
            }]
          : []),
      ]),
      featureList: ["Room-wise interior BOQ", "CSV BOQ import", "AI BOQ drafting", "WhatsApp deal room", "Optional item toggling", "Client view tracking", "E-signature", "UPI advance collection", "GST invoices", "Day 1/3/7 follow-ups"],
      screenshot: "https://sendquote.in/og-image.webp",
      softwareVersion: "2.0",
    },
    {
      "@type": "WebSite", "@id": "https://sendquote.in/#website",
      url: "https://sendquote.in", name: "SendQuote",
      description: "Interior quotation software for design-and-build studios in India.",
      publisher: { "@id": "https://sendquote.in/#organization" }, inLanguage: "en-IN",
      potentialAction: { "@type": "SearchAction", target: "https://sendquote.in/dashboard?q={search_term_string}", "query-input": "required name=search_term_string" },
    },
    {
      "@type": "BreadcrumbList", "@id": "https://sendquote.in/#breadcrumb",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://sendquote.in" },
        { "@type": "ListItem", position: 2, name: "Features", item: "https://sendquote.in/features" },
        { "@type": "ListItem", position: 3, name: "Pricing", item: "https://sendquote.in/pricing" },
        { "@type": "ListItem", position: 4, name: "Blog", item: "https://sendquote.in/blog" },
      ],
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${interSans.variable} ${jetbrainsMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <noscript>
          <link rel="stylesheet" href="/noscript.css" />
        </noscript>
        {process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION && (
          <meta name="google-site-verification" content={process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION} />
        )}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="SendQuote" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="application-name" content="SendQuote" />
        <link rel="search" type="application/opensearchdescription+xml" title="SendQuote" href="/opensearch.xml" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="preconnect" href={process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") || "https://supabase.co"} crossOrigin="anonymous" />
        <link rel="preconnect" href="https://api.razorpay.com" crossOrigin="anonymous" />
        <Script id="json-ld" type="application/ld+json" strategy="beforeInteractive">
          {JSON.stringify(jsonLd)}
        </Script>
      </head>
      <body className="min-h-full flex flex-col">
        <SkipNav />
        <ThemeProvider>
          {children}
          <FormbricksProvider />
          <CookieConsent />
          <Toaster richColors position="top-right" />
          <SpeedInsights />
        </ThemeProvider>
      </body>
    </html>
  );
}
