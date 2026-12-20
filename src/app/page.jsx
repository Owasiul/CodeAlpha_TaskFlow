// Landing Page
"use client";
import { useEffect } from "react";
import { useSession } from "next-auth/react";
import Hero from "./Components/Hero";
import Banner from "./Components/Banner";
import Features from "./Components/Features";

export default function Home() {
  const { status } = useSession();

  useEffect(() => {
    if (status === "authenticated") {
      window.location.replace("/dashboard");
    }
  }, [status]);

  if (status === "loading" || status === "authenticated") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-slate-950 text-slate-900 dark:text-white">
        <p className="text-lg font-medium">Redirecting to dashboard...</p>
      </div>
    );
  }

  return (
    <div>
      <Banner />
      <Hero />
      <Features />
    </div>
  );
}
