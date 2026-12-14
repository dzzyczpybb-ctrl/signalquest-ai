import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { LOOK_SCRIPT } from "@/lib/look";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "SignalQuest AI",
    template: "%s · SignalQuest AI",
  },
  description:
    "Helps small neighborhood service businesses decide which marketing experiment to run next.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} h-full antialiased`}
      // The script below may have set the look before React takes over.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: LOOK_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
