import { Geist, Geist_Mono, Inter } from "next/font/google";
import "./globals.css";
import "./dashboard/components/TaskCard/clay.css";
import { Providers } from "./providers";
import AppShell from "./Components/AppShell";
import { ToastContainer } from "react-toastify";
import { getServerAuthSession } from "@/app/lib/auth";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata = {
  title: "Task Manager",
  description: "Your Daily Task Solver",
};

export default async function RootLayout({ children }) {
  const session = await getServerAuthSession();
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#f8fafc] text-[#0f172a] dark:bg-[#0f172a] dark:text-[#f1f5f9]">
        <Providers session={session}>
          <AppShell>{children}</AppShell>
          <ToastContainer />
        </Providers>
      </body>
    </html>
  );
}
