"use client";

import { useEffect } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CaseRecord } from "@/lib/types";
import { formatINR } from "@/lib/utils";

interface CaseSelectorProps {
  cases: CaseRecord[];
  selectedCaseId: string;
  onSelect: (caseId: string) => void;
  label?: string;
}

const STORAGE_KEY = "prooftrail_active_case_id";

export function getSavedCaseId(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(STORAGE_KEY) || "";
}

export function saveCaseId(id: string) {
  if (typeof window === "undefined" || !id) return;
  window.localStorage.setItem(STORAGE_KEY, id);
}

export function CaseSelector({
  cases,
  selectedCaseId,
  onSelect,
  label = "Active Case",
}: CaseSelectorProps) {
  useEffect(() => {
    if (selectedCaseId) {
      saveCaseId(selectedCaseId);
    }
  }, [selectedCaseId]);

  if (cases.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
      <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </span>
      <Select
        value={selectedCaseId}
        onValueChange={(val) => {
          saveCaseId(val);
          onSelect(val);
        }}
      >
        <SelectTrigger className="w-full sm:w-[340px] bg-white">
          <SelectValue placeholder="Select a consumer case" />
        </SelectTrigger>
        <SelectContent>
          {cases.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {c.product_name} · {formatINR(c.amount)} ({c.seller})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
