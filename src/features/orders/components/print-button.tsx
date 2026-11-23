"use client";
import Link from "next/link";
import { ArrowLeft, FileText, PackageOpen, Printer } from "lucide-react";

/** Print toolbar (hidden on paper): back link, invoice/slip switch, document count and the print button. */
export function PrintButton({ back, kind, switchTo, count }: { back?: string; kind?: "invoice" | "slip"; switchTo?: { invoice: string; slip: string }; count?: number }) {
  const tab = (on: boolean) => `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold ${on ? "bg-black text-white" : "text-gray-700 hover:bg-gray-200"}`;
  return (
    <div className="no-print sticky top-0 z-10 flex flex-wrap items-center justify-center gap-3 border-b border-gray-200 bg-gray-100/95 p-3 backdrop-blur">
      {back && <Link href={back} className="btn btn-ghost btn-sm me-auto"><ArrowLeft className="size-4" />Back</Link>}
      {switchTo && kind && (
        <div className="inline-flex gap-1 rounded-xl border border-gray-300 bg-white p-1" role="group" aria-label="Document type">
          <Link href={switchTo.invoice} replace aria-current={kind === "invoice" ? "true" : undefined} className={tab(kind === "invoice")}><FileText className="size-4" />Invoice</Link>
          <Link href={switchTo.slip} replace aria-current={kind === "slip" ? "true" : undefined} className={tab(kind === "slip")}><PackageOpen className="size-4" />Packing slip</Link>
        </div>
      )}
      {count != null && <span className="text-sm font-semibold text-gray-600">{count} document{count === 1 ? "" : "s"}</span>}
      <button onClick={() => window.print()} className={`btn btn-primary ${back ? "" : "mx-auto"}`}><Printer className="size-4" />Print</button>
    </div>
  );
}
