"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FilePenLine,
  Loader2,
  Mail,
  RefreshCw,
  Reply,
  Save,
} from "lucide-react";
import { CaseSelector } from "@/components/CaseSelector";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { generateComplaintApi } from "@/lib/api";
import { downloadComplaintPdf } from "@/lib/pdf";
import { createClient } from "@/lib/supabase/client";
import { useCaseWorkspace } from "@/lib/useCaseWorkspace";
import type {
  ComplaintDraftRecord,
  DraftType,
  EvidenceRecord,
} from "@/lib/types";
import { formatDateTime } from "@/lib/utils";

function ComplaintStudioInner() {
  const searchParams = useSearchParams();
  const queryCaseId = searchParams.get("caseId") || "";

  const {
    cases,
    selectedCaseId,
    setSelectedCaseId,
    activeCase,
    language,
    customInstructions,
    loading,
    configured,
  } = useCaseWorkspace(queryCaseId, true);

  const [evidences, setEvidences] = useState<EvidenceRecord[]>([]);
  const [savedDrafts, setSavedDrafts] = useState<ComplaintDraftRecord[]>([]);

  const [draftType, setDraftType] = useState<DraftType>("complaint_email");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [activeDraftId, setActiveDraftId] = useState<string>("");
  const [factsUsed, setFactsUsed] = useState<string[]>([]);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const loadCaseArtifacts = useCallback(async (cid: string) => {
    if (!cid || !configured) return;
    const supabase = createClient();
    const [evRes, drRes] = await Promise.all([
      supabase.from("evidences").select("*").eq("case_id", cid),
      supabase
        .from("complaint_drafts")
        .select("*")
        .eq("case_id", cid)
        .order("created_at", { ascending: false }),
    ]);
    setEvidences((evRes.data as EvidenceRecord[]) || []);
    const drafts = (drRes.data as ComplaintDraftRecord[]) || [];
    setSavedDrafts(drafts);
    if (drafts.length > 0) {
      setDraftType(drafts[0].draft_type);
      setSubject(drafts[0].subject);
      setBody(drafts[0].content);
      setActiveDraftId(drafts[0].id);
    } else {
      setSubject("");
      setBody("");
      setActiveDraftId("");
    }
  }, [configured]);

  useEffect(() => {
    if (selectedCaseId) {
      loadCaseArtifacts(selectedCaseId);
    }
  }, [selectedCaseId, loadCaseArtifacts]);

  async function handleGenerate(type: DraftType) {
    if (!activeCase) return;
    setDraftType(type);
    setGenerating(true);
    setError("");
    setStatusMsg("");

    try {
      const res = await generateComplaintApi({
        type,
        language,
        custom_instructions: customInstructions,
        case_data: {
          id: activeCase.id,
          product_name: activeCase.product_name,
          amount: activeCase.amount,
          purchase_date: activeCase.purchase_date,
          delivery_date: activeCase.delivery_date || null,
          damage_reported_date: activeCase.damage_reported_date || null,
          seller: activeCase.seller,
          problem: activeCase.problem,
          seller_response: activeCase.seller_response || null,
          requested_resolution: activeCase.requested_resolution || null,
          ai_analysis: activeCase.ai_analysis || null,
          evidences: evidences.map((ev) => ({
            file_name: ev.file_name,
            file_type: ev.file_type,
            file_hash: ev.file_hash,
            uploaded_at: ev.uploaded_at,
          })),
        },
      });

      setSubject(res.subject);
      setBody(res.draft);
      setFactsUsed(res.facts_used || []);

      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { data: savedRow } = await supabase
        .from("complaint_drafts")
        .insert({
          case_id: activeCase.id,
          draft_type: type,
          subject: res.subject,
          content: res.draft,
        })
        .select()
        .single();

      if (savedRow) {
        const draftRec = savedRow as ComplaintDraftRecord;
        setActiveDraftId(draftRec.id);
        setSavedDrafts((prev) => [draftRec, ...prev]);
      }

      if (user) {
        await supabase.from("audit_logs").insert({
          case_id: activeCase.id,
          user_id: user.id,
          action: `DRAFT_GENERATED_${type.toUpperCase()}`,
          details: { subject: res.subject },
        });
      }

      setStatusMsg("Draft generated from verified case facts and saved to audit history.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate draft. Please try again."
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveEdits() {
    if (!activeCase || !body.trim()) return;
    setSaving(true);
    setStatusMsg("");
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (activeDraftId) {
        await supabase
          .from("complaint_drafts")
          .update({
            subject,
            content: body,
            updated_at: new Date().toISOString(),
          })
          .eq("id", activeDraftId);
      } else {
        const { data: inserted } = await supabase
          .from("complaint_drafts")
          .insert({
            case_id: activeCase.id,
            draft_type: draftType,
            subject,
            content: body,
          })
          .select()
          .single();
        if (inserted) setActiveDraftId(inserted.id);
      }

      if (user) {
        await supabase.from("audit_logs").insert({
          case_id: activeCase.id,
          user_id: user.id,
          action: "COMPLAINT_DRAFT_EDITED",
          details: { draft_type: draftType, subject },
        });
      }

      await loadCaseArtifacts(activeCase.id);
      setStatusMsg("Edits saved & logged in Audit Trail.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save edits.");
    } finally {
      setSaving(false);
    }
  }

  function handleCopy() {
    const fullText = subject ? `Subject: ${subject}\n\n${body}` : body;
    navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function handleDownloadPdf() {
    if (!activeCase || !body.trim()) return;
    downloadComplaintPdf({
      productName: activeCase.product_name,
      seller: activeCase.seller,
      amount: Number(activeCase.amount),
      subject: subject || `${activeCase.product_name} Consumer Grievance`,
      body,
      draftType,
    });
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">Complaint Studio</h1>
          <p className="mt-1 text-sm text-slate-600">
            Generate verified Complaint Emails, Refund Requests, and Follow-ups ready to copy or export as PDF.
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
          <AlertTitle>Generation Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {statusMsg && (
        <Alert variant="success">
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>Updated</AlertTitle>
          <AlertDescription>{statusMsg}</AlertDescription>
        </Alert>
      )}

      {!activeCase ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm font-medium text-slate-800">Select or create a case first.</p>
            <Button className="mt-4" asChild>
              <Link href="/cases/new">Create New Case</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Generate & Edit Resolution Draft</CardTitle>
              <CardDescription>
                Uses only verified facts from {activeCase.product_name} ({evidences.length} proof files)
              </CardDescription>
              <div className="flex flex-wrap gap-2.5 pt-3">
                <Button
                  onClick={() => handleGenerate("complaint_email")}
                  disabled={generating}
                  variant={draftType === "complaint_email" ? "dark" : "outline"}
                >
                  {generating && draftType === "complaint_email" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Mail className="h-4 w-4" />
                  )}
                  Generate Complaint Email
                </Button>
                <Button
                  onClick={() => handleGenerate("refund_request")}
                  disabled={generating}
                  variant={draftType === "refund_request" ? "dark" : "outline"}
                >
                  {generating && draftType === "refund_request" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  Generate Refund Request
                </Button>
                <Button
                  onClick={() => handleGenerate("followup_message")}
                  disabled={generating}
                  variant={draftType === "followup_message" ? "dark" : "outline"}
                >
                  {generating && draftType === "followup_message" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Reply className="h-4 w-4" />
                  )}
                  Generate Follow-up Message
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="draft-subject">Subject Line</Label>
                <Input
                  id="draft-subject"
                  placeholder="Click a generate button above or enter your subject..."
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="draft-body">Editable Draft Content</Label>
                <Textarea
                  id="draft-body"
                  rows={14}
                  placeholder="Your AI-generated complaint draft will appear here. You can edit any line before copying or downloading PDF."
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                />
              </div>

              {factsUsed.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                  <span className="font-semibold text-slate-900">Verified Facts Referenced: </span>
                  {factsUsed.join(" · ")}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <Button
                  variant="outline"
                  onClick={handleSaveEdits}
                  disabled={saving || !body.trim()}
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save Edits
                </Button>

                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={handleCopy} disabled={!body.trim()}>
                    {copied ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    {copied ? "Copied!" : "Copy"}
                  </Button>
                  <Button variant="default" onClick={handleDownloadPdf} disabled={!body.trim()}>
                    <Download className="h-4 w-4" />
                    Download as PDF
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="h-fit">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FilePenLine className="h-4 w-4 text-blue-600" />
                Draft Audit History
              </CardTitle>
              <CardDescription>Saved versions for this case</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {savedDrafts.length === 0 ? (
                <p className="text-sm text-slate-500">No drafts saved for this case yet.</p>
              ) : (
                savedDrafts.map((dr) => (
                  <button
                    key={dr.id}
                    type="button"
                    onClick={() => {
                      setDraftType(dr.draft_type);
                      setSubject(dr.subject);
                      setBody(dr.content);
                      setActiveDraftId(dr.id);
                    }}
                    className={`w-full rounded-xl border p-3 text-left transition-colors ${
                      activeDraftId === dr.id
                        ? "border-blue-400 bg-blue-50/50"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline">{dr.draft_type.replace("_", " ")}</Badge>
                      <span className="text-[11px] text-slate-500">
                        {formatDateTime(dr.created_at)}
                      </span>
                    </div>
                    <p className="mt-1.5 truncate text-xs font-semibold text-zinc-950">
                      {dr.subject || "Untitled Draft"}
                    </p>
                  </button>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

export default function ComplaintStudioPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        </div>
      }
    >
      <ComplaintStudioInner />
    </Suspense>
  );
}
