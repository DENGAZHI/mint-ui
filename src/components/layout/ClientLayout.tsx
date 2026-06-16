"use client";

import React from "react";
import { usePathname } from "next/navigation";
import AppLayout from "@/components/layout/AppLayout";

const PUBLIC_PATHS = ["/login"];

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPublicPage = PUBLIC_PATHS.some((p) => pathname.startsWith(p));

  if (isPublicPage) {
    return <>{children}</>;
  }

  return <AppLayout>{children}</AppLayout>;
}
