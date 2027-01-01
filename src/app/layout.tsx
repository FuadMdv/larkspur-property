import type { Metadata } from "next";
import { clockAttribute } from "@/company/clock";
import "./theme.css";
import "./shell.css";
import "./parts.css";
import "./today.css";
import "./desk.css";
import "./public.css";

export const metadata: Metadata = { title: "Larkspur Property", description: "Maintenance desk for 600 apartments in 14 buildings" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" {...clockAttribute()}>
      <body>{children}</body>
    </html>
  );
}
