import Link from "next/link";
import { buttonClass } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <p className="label">404</p>
      <h1 className="mt-2 text-2xl font-bold">Page not found</h1>
      <p className="mt-2 text-sm text-muted">This page doesn&apos;t exist.</p>
      <Link href="/" className={buttonClass("secondary", "md", "mt-6")}>
        Back to Solo Trade
      </Link>
    </div>
  );
}
