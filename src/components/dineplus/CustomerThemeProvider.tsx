"use client";

import React from "react";
import { ThemeProvider } from "next-themes";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";

/**
 * Customer-only theme & global UI overlay provider.
 * Defaults to Dark ("Candlelit Hospitality") with zero flash via next-themes' pre-paint script
 * while keeping Admin / Super-Admin routes unaffected on :root light theme.
 */
export function CustomerThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      storageKey="dineplus-customer-theme"
      disableTransitionOnChange={false}
    >
      <TooltipProvider delay={200}>
        {children}
        <Toaster position="top-center" richColors={false} closeButton={false} />
      </TooltipProvider>
    </ThemeProvider>
  );
}
