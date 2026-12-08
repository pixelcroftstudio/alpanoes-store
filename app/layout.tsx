import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { ClerkAuth, NoAuth } from "@/components/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "Alpanoes · Pre-owned computer & laptop parts",
  description: "Tested second-hand RAM, SSDs, NVMe, hard disks, graphics cards and laptops at low prices. Delivered all over India.",
  // Demo build for the shop owner: keep it out of search results.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#ff3b36" };

const clerkEnabled = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        {clerkEnabled ? (
          <ClerkProvider>
            <ClerkAuth>{children}</ClerkAuth>
          </ClerkProvider>
        ) : (
          <NoAuth>{children}</NoAuth>
        )}
      </body>
    </html>
  );
}
