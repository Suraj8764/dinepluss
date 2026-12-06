import React from "react";
import { CustomerThemeProvider } from "@/components/dineplus/CustomerThemeProvider";

export default function RestaurantCustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <CustomerThemeProvider>{children}</CustomerThemeProvider>;
}
