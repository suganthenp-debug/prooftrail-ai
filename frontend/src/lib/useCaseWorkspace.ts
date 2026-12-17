"use client";

import { useCallback, useEffect, useState } from "react";
import { getSavedCaseId } from "@/components/CaseSelector";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { CaseRecord } from "@/lib/types";

export function useCaseWorkspace(queryCaseId: string, includeProfile = false) {
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState("");
  const [language, setLanguage] = useState("English");
  const [customInstructions, setCustomInstructions] = useState("");
  const [loading, setLoading] = useState(true);
  const configured = isSupabaseConfigured();

  const reloadCases = useCallback(async () => {
    if (!configured) {
      setLoading(false);
      return;
    }

    const supabase = createClient();

    if (includeProfile) {
      const { data: userData } = await supabase.auth.getUser();
      if (userData.user) {
        const { data: profile } = await supabase
          .from("users")
          .select("language, custom_instructions")
          .eq("id", userData.user.id)
          .maybeSingle();
        if (profile?.language) setLanguage(profile.language);
        if (profile?.custom_instructions) setCustomInstructions(profile.custom_instructions);
      }
    }

    const { data } = await supabase
      .from("cases")
      .select("*")
      .order("created_at", { ascending: false });

    const list = (data as CaseRecord[]) || [];
    setCases(list);

    const saved = getSavedCaseId();
    const initial =
      (queryCaseId && list.some((c) => c.id === queryCaseId) && queryCaseId) ||
      (saved && list.some((c) => c.id === saved) && saved) ||
      list[0]?.id ||
      "";
    setSelectedCaseId(initial);
    setLoading(false);
  }, [configured, includeProfile, queryCaseId]);

  useEffect(() => {
    reloadCases();
  }, [reloadCases]);

  const activeCase = cases.find((c) => c.id === selectedCaseId) || null;

  return {
    cases,
    setCases,
    selectedCaseId,
    setSelectedCaseId,
    activeCase,
    language,
    customInstructions,
    setCustomInstructions,
    loading,
    configured,
    reloadCases,
  };
}
