"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MessageSquarePlus,
  Scale,
  Sparkles,
} from "lucide-react";
import { CaseSelector } from "@/components/CaseSelector";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { analyzeCaseApi } from "@/lib/api";
import { createClient } from "@/lib/supabase/client";
import { useCaseWorkspace } from "@/lib/useCaseWorkspace";
import type { AIAnalysisResult, CaseRecord, EvidenceRecord } from "@/lib/types";
import { formatDate, formatINR } from "@/lib/utils";

function AIAnalysisInner() {
  const searchParams = useSearchParams();
  const queryCaseId = searchParams.get("caseId") || "";

  const {
    cases,
    setCases,
    selectedCaseId,
    setSelectedCaseId,
    activeCase,
    language,
    loading,
    configured,
  } = useCaseWorkspace(queryCaseId, true);

  const [evidences, setEvidences] = useState<EvidenceRecord[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState("");

  // Ask User modal state for missing proof
  const [askModalOpen, setAskModalOpen] = useState(false);
  const [missingDeliveryDate, setMissingDeliveryDate] = useState("");
  const [missingSellerReply, setMissingSellerReply] = useState("");
  const [missingResolution, setMissingResolution] = useState("");
  const [savingMissing, setSavingMissing] = useState(false);

  useEffect(() => {
    if (!selectedCaseId || !configured) return;
    const supabase = createClient();
    supabase
      .from("evidences")
      .select("*")
      .eq("case_id", selectedCaseId)
      .then(({ data }) => {
        setEvidences((data as EvidenceRecord[]) || []);
      });
  }, [selectedCaseId, configured]);

  async function handleAnalyze(caseOverride?: CaseRecord) {
    const target = caseOverride || activeCase;
    if (!target) return;

    setAnalyzing(true);
    setError("");
    try {
      const result = await analyzeCaseApi({
        case_id: target.id,
        product_name: target.product_name,
        amount: Number(target.amount),
        purchase_date: target.purchase_date,
        seller: target.seller,
        problem: target.problem,
        delivery_date: target.delivery_date,
        damage_reported_date: target.damage_reported_date,
        seller_response: target.seller_response,
        requested_resolution: target.requested_resolution,
        language,
        evidences: evidences.map((ev) => ({
          file_name: ev.file_name,
          file_type: ev.file_type,
          file_hash: ev.file_hash,
          uploaded_at: ev.uploaded_at,
          extracted_text: ev.extracted_text || "",
        })),
      });

      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      await supabase
        .from("cases")
        .update({ ai_analysis: result })
        .eq("id", target.id);

      if (user) {
        await supabase.from("audit_logs").insert({
          case_id: target.id,
          user_id: user.id,
          action: "AI_ANALYSIS_COMPLETED",
          details: {
            missing_evidence_count: result.missing_evidence.length,
            escalation_channel: result.escalation_recommendation.channel,
          },
        });
      }

      setCases((prev) =>
        prev.map((c) => (c.id === target.id ? { ...c, ai_analysis: result } : c))
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while analyzing the case. Please try again."
      );
    } finally {
      setAnalyzing(false);
    }
  }

  function openAskUserModal() {
    if (!activeCase) return;
    setMissingDeliveryDate(activeCase.delivery_date || "");
    setMissingSellerReply(activeCase.seller_response || "");
    setMissingResolution(activeCase.requested_resolution || "");
    setAskModalOpen(true);
  }

  async function handleSaveMissingProof(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCase) return;

    setSavingMissing(true);
    try {
      const supabase = createClient();
      const { data: updated, error: upErr } = await supabase
        .from("cases")
        .update({
          delivery_date: missingDeliveryDate || null,
          seller_response: missingSellerReply.trim(),
          requested_resolution: missingResolution.trim(),
        })
        .eq("id", activeCase.id)
        .select()
        .single();

      if (upErr || !updated) throw new Error(upErr?.message || "Update failed.");

      const updatedCase = updated as CaseRecord;
      setCases((prev) => prev.map((c) => (c.id === updatedCase.id ? updatedCase : c)));
      setAskModalOpen(false);
      await handleAnalyze(updatedCase);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save missing proof.");
    } finally {
      setSavingMissing(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      </div>
    );
  }

  const analysis: AIAnalysisResult | null = activeCase?.ai_analysis || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">AI Case Analysis</h1>
          <p className="mt-1 text-sm text-slate-600">
            Extracts verified dispute facts, detects missing proof, and recommends escalation.
          </p>
        </div>
        <CaseSelector
          cases={cases}
          selectedCaseId={selectedCaseId}
          onSelect={setSelectedCaseId}
        />
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Analysis Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {!activeCase ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm font-medium text-slate-800">No case selected.</p>
            <Button className="mt-4" asChild>
              <Link href="/cases/new">Create New Case</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <CardTitle>{activeCase.product_name}</CardTitle>
                <CardDescription>
                  {activeCase.seller} · {formatINR(activeCase.amount)} · Purchased{" "}
                  {formatDate(activeCase.purchase_date)} · {evidences.length} evidence file(s) attached
                </CardDescription>
              </div>
              <Button variant="dark" onClick={() => handleAnalyze()} disabled={analyzing}>
                {analyzing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 text-blue-400" />
                )}
                {analysis ? "Re-Analyze Case" : "Analyze Case"}
              </Button>
            </CardHeader>
          </Card>

          {analysis && (
            <>
              {(analysis.missing_evidence?.length ?? 0) > 0 ? (
                <Alert variant="warning">
                  <AlertTriangle className="h-4 w-4" />
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <AlertTitle>Missing Proof Detected — AI Will Not Assume Facts</AlertTitle>
                      <AlertDescription className="mt-1">
                        Missing: {(analysis.missing_evidence || []).join(", ")}.
                      </AlertDescription>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Button size="sm" variant="dark" onClick={openAskUserModal}>
                        <MessageSquarePlus className="h-4 w-4" />
                        Ask User
                      </Button>
                      <Button size="sm" variant="outline" asChild>
                        <Link href={`/evidence?caseId=${activeCase.id}`}>Upload Proof</Link>
                      </Button>
                    </div>
                  </div>
                </Alert>
              ) : (
                <Alert variant="success">
                  <CheckCircle2 className="h-4 w-4" />
                  <AlertTitle>Evidence Verification Complete</AlertTitle>
                  <AlertDescription>
                    No critical missing proof detected. Ready to prepare formal complaint drafts.
                  </AlertDescription>
                </Alert>
              )}

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Product</CardDescription>
                    <CardTitle className="text-base">
                      {analysis.product || activeCase.product_name}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-slate-500">
                    Verified from case record
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Purchase Amount</CardDescription>
                    <CardTitle className="font-mono text-base">
                      {analysis.purchase_amount || formatINR(activeCase.amount)}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-slate-500">
                    Seller: {activeCase.seller}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Requested Resolution</CardDescription>
                    <CardTitle className="text-base">
                      {analysis.requested_resolution || "Refund or replacement"}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-slate-500">
                    Consumer Protection Act, 2019
                  </CardContent>
                </Card>

                <Card className="md:col-span-2">
                  <CardHeader className="pb-2">
                    <CardDescription>Verified Problem Summary</CardDescription>
                    <CardTitle className="text-base">Problem & Seller Response</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm text-slate-700">
                    <div>
                      <p className="text-xs font-semibold text-slate-500">PROBLEM</p>
                      <p className="mt-0.5 leading-relaxed">
                        {analysis.problem || activeCase.problem}
                      </p>
                    </div>
                    <div className="border-t border-slate-100 pt-3">
                      <p className="text-xs font-semibold text-slate-500">SELLER RESPONSE</p>
                      <p className="mt-0.5 leading-relaxed">
                        {analysis.seller_response || "Not provided yet"}
                      </p>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-blue-200 bg-blue-50/40">
                  <CardHeader className="pb-2">
                    <CardDescription className="flex items-center gap-1.5 text-blue-700">
                      <Scale className="h-3.5 w-3.5" />
                      Escalation Intelligence
                    </CardDescription>
                    <CardTitle className="text-base">
                      {analysis.escalation_recommendation?.channel || "Seller"}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs text-slate-700">
                    <p>
                      {analysis.escalation_recommendation?.reason ||
                        "Begin with formal written notice to the seller."}
                    </p>
                    <div className="rounded-lg bg-white p-2.5 border border-blue-100">
                      <span className="font-semibold text-blue-900">Next Step: </span>
                      {analysis.escalation_recommendation?.next_step ||
                        "Attach verified proof and request resolution."}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {(analysis.missing_questions?.length ?? 0) > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Missing Evidence Checklist</CardTitle>
                    <CardDescription>
                      Questions ProofTrail AI needs answered before finalizing legal drafts
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {(analysis.missing_questions || []).map((q, idx) => (
                      <div
                        key={idx}
                        className="flex items-start justify-between gap-3 rounded-xl border border-amber-200/80 bg-amber-50/50 p-3 text-sm text-amber-950"
                      >
                        <span>{q}</span>
                        <Badge variant="warning" className="shrink-0">
                          Required
                        </Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              <div className="flex flex-wrap gap-3">
                <Button asChild>
                  <Link href={`/timeline?caseId=${activeCase.id}`}>View Case Timeline</Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link href={`/complaints?caseId=${activeCase.id}`}>Open Complaint Studio</Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link href={`/assistant?caseId=${activeCase.id}`}>Ask AI Assistant</Link>
                </Button>
              </div>
            </>
          )}
        </>
      )}

      {/* Ask User Modal */}
      <Dialog open={askModalOpen} onOpenChange={setAskModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Provide Missing Proof Details</DialogTitle>
            <DialogDescription>
              Fill in verified details below (or upload files in Evidence Vault), then re-analyze.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveMissingProof} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="ask-delivery">Delivery Date</Label>
              <Input
                id="ask-delivery"
                type="date"
                value={missingDeliveryDate}
                onChange={(e) => setMissingDeliveryDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ask-seller">Seller Chat / Email Response</Label>
              <Textarea
                id="ask-seller"
                rows={3}
                placeholder="Paste exact ticket number or seller reply..."
                value={missingSellerReply}
                onChange={(e) => setMissingSellerReply(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ask-resolution">Requested Resolution</Label>
              <Input
                id="ask-resolution"
                placeholder="e.g. Full refund of Rs. 2,499"
                value={missingResolution}
                onChange={(e) => setMissingResolution(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setAskModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingMissing}>
                {savingMissing && <Loader2 className="h-4 w-4 animate-spin" />}
                Save & Re-Analyze
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function AIAnalysisPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        </div>
      }
    >
      <AIAnalysisInner />
    </Suspense>
  );
}
