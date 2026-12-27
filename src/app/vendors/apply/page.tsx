"use client";

import { VendorApplication } from "@/components/vendor-application/VendorApplication";

// TRACE-216: Vendor Application 2.0 (A+). The page stays a client entry at the same public
// route; the flow and its parts live in src/components/vendor-application.
export default function VendorApplyPage() {
  return <VendorApplication />;
}
