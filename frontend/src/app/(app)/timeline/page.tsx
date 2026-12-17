"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  FolderLock,
  Loader2,
  Paperclip,
} from "lucide-react";
import { CaseSelector } from "@/components/CaseSelector";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buildCaseTimeline } from "@/lib/api";
import { createClient } from "@/lib/supabase/client";
import { useCaseWorkspace } from "@/lib/useCaseWorkspace";
import type { CaseRecord, EvidenceRecord, FollowupRecord } from "@/lib/types";
import { formatDate } from "@/lib/utils";

function TimelineInner() {
  const searchParams = useSearchParams();
  const queryCaseId = searchParams.get("caseId") || "";

  const {
    cases,
    setCases,
    selectedCaseId,
    setSelectedCaseId,
    activeCase,
    loading,
    configured,
  } = useCaseWorkspace(queryCaseId);

  const [evidences, setEvidences] = useState<EvidenceRecord[]>([]);
  const [followups, setFollowups] = useState<FollowupRecord[]>([]);
  const [deliveryInput, setDeliveryInput] = useState("");
  const [damageInput, setDamageInput] = useState("");
  const [savingDates, setSavingDates] = useState(false);

  useEffect(() => {
    if (!activeCase || !configured) return;
    setDeliveryInput(activeCase.delivery_date || "");
    setDamageInput(activeCase.damage_reported_date || "");

    const supabase = createClient();
    Promise.all([
      supabase.from("evidences").select("*").eq("case_id", activeCase.id),
      supabase.from("followups").select("*").eq("case_id", activeCase.id).order("date"),
    ]).then(([evRes, fupRes]) => {
      setEvidences((evRes.data as EvidenceRecord[]) || []);
      setFollowups((fupRes.data as FollowupRecord[]) || []);
    });
  }, [activeCase, configured]);

  async function handleUpdateDates(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCase) return;
    setSavingDates(true);
    const supabase = createClient();
    const { data } = await supabase
      .from("cases")
      .update({
        delivery_date: deliveryInput || null,
        damage_reported_date: damageInput || null,
      })
      .eq("id", activeCase.id)
      .select()
      .single();

    if (data) {
      setCases((prev) => prev.map((c) => (c.id === activeCase.id ? (data as CaseRecord) : c)));
    }
    setSavingDates(false);
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      </div>
    );
  }

  const steps = activeCase ? buildCaseTimeline(activeCase, evidences, followups) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">Case Timeline</h1>
          <p className="mt-1 text-sm text-slate-600">
            Chronological consumer dispute milestones generated automatically from verified case data.
          </p>
        </div>
        <CaseSelector
          cases={cases}
          selectedCaseId={selectedCaseId}
          onSelect={setSelectedCaseId}
        />
      </div>

      {!activeCase ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm font-medium text-slate-800">No consumer case found.</p>
            <Button className="mt-4" asChild>
              <Link href="/cases/new">Create New Case</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            {steps.map((step) => {
              const badgeVariant =
                step.status === "Completed"
                  ? "success"
                  : step.status === "Missing Proof"
                  ? "warning"
                  : step.status === "In Progress"
                  ? "default"
                  : "secondary";

              return (
                <Card key={step.stepNumber} className="relative overflow-hidden">
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-950 font-mono text-xs font-bold text-white">
                          {step.stepNumber}
                        </div>
                        <div>
                          <CardTitle className="text-base">{step.title}</CardTitle>
                          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                            <Calendar className="h-3.5 w-3.5" />
                            {step.date ? formatDate(step.date) : "Date missing — please verify"}
                          </p>
                        </div>
                      </div>
                      <Badge variant={badgeVariant} className="gap-1">
                        {step.status === "Completed" ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : step.status === "Missing Proof" ? (
                          <AlertTriangle className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        {step.status}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-sm leading-relaxed text-slate-700">{step.description}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="flex items-center gap-1 text-xs font-medium text-slate-500">
                        <Paperclip className="h-3.5 w-3.5" />
                        Evidence Linked:
                      </span>
                      {step.linkedEvidences.length > 0 ? (
                        step.linkedEvidences.map((ev) => (
                          <Link
                            key={ev.id}
                            href={`/evidence?caseId=${activeCase.id}`}
                            className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 hover:bg-blue-100"
                          >
                            <FolderLock className="h-3 w-3" />
                            {ev.file_name}
                          </Link>
                        ))
                      ) : (
                        <Link
                          href={`/evidence?caseId=${activeCase.id}`}
                          className="text-xs font-medium text-blue-600 hover:underline"
                        >
                          + Attach proof in Evidence Vault
                        </Link>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card className="h-fit">
            <CardHeader>
              <CardTitle className="text-base">Update Timeline Dates</CardTitle>
              <CardDescription>
                Fill verified delivery or damage report dates to complete your chronology
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUpdateDates} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="tl-delivery">Product Delivered Date</Label>
                  <Input
                    id="tl-delivery"
                    type="date"
                    value={deliveryInput}
                    onChange={(e) => setDeliveryInput(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tl-damage">Damage Reported Date</Label>
                  <Input
                    id="tl-damage"
                    type="date"
                    value={damageInput}
                    onChange={(e) => setDamageInput(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={savingDates}>
                  {savingDates && <Loader2 className="h-4 w-4 animate-spin" />}
                  Update Timeline
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

export default function CaseTimelinePage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        </div>
      }
    >
      <TimelineInner />
    </Suspense>
  );
}
