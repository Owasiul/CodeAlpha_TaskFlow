"use client";

import React from "react";
import { usePathname } from "next/navigation";
import Navbar from "./navbar";
import Footer from "./Footer/Footer";

const AppShell = ({ children }) => {
  const pathname = usePathname();
  const isDashboard = pathname?.startsWith("/dashboard");

  if (isDashboard) {
    return <div className="min-h-screen w-full">{children}</div>;
  }

  return (
    <>
      <header>
        <Navbar />
      </header>
      <main className="mx-auto my-4 w-[98%]">{children}</main>
      <footer>
        <Footer />
      </footer>
    </>
  );
};

export default AppShell;
