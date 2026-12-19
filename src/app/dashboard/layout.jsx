import React from "react";
import DashboardShell from "./components/DashboardContext";

export default function DashboardLayout({ children }) {
  return <DashboardShell>{children}</DashboardShell>;
}
