import Link from "next/link";
import { ShieldCheck } from "lucide-react";

interface BrandLogoProps {
  href?: string;
  compact?: boolean;
}

export function BrandLogo({ href = "/", compact = false }: BrandLogoProps) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 group">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-950 text-white shadow-sm ring-1 ring-zinc-900/10 transition-colors group-hover:bg-blue-600">
        <ShieldCheck className="h-5 w-5" />
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="text-base font-bold tracking-tight text-zinc-950">
            ProofTrail <span className="text-blue-600">AI</span>
          </span>
          <span className="text-[10px] font-medium tracking-wide text-slate-500">
            VERIFIED CASE INTELLIGENCE
          </span>
        </div>
      )}
    </Link>
  );
}
