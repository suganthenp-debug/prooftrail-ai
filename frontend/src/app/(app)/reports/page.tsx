"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Download, FileText, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { downloadEvidenceReportPdf } from "@/lib/pdf";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type {
  AuditLogRecord,
  CaseRecord,
  ComplaintDraftRecord,
  EvidenceRecord,
  FollowupRecord,
} from "@/lib/types";
import { formatDate, formatINR } from "@/lib/utils";

interface CaseReportBundle {
  caseRecord: CaseRecord;
  evidences: EvidenceRecord[];
  followups: FollowupRecord[];
  latestDraft: ComplaintDraftRecord | null;
  auditLogs: AuditLogRecord[];
}

export default function ReportsPage() {
  const [bundles, setBundles] = useState<CaseReportBundle[]>([]);
  const [loading, setLoading] = useState(true);
  const configured = isSupabaseConfigured();

  const loadReports = useCallback(async () => {
    if (!configured) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    const { data: casesData } = await supabase
      .from("cases")
      .select("*")
      .order("created_at", { ascending: false });

    const caseList = (casesData as CaseRecord[]) || [];
    if (caseList.length === 0) {
      setBundles([]);
      setLoading(false);
      return;
    }

    const ids = caseList.map((c) => c.id);
    const [evRes, fupRes, drRes, logRes] = await Promise.all([
      supabase.from("evidences").select("*").in("case_id", ids),
      supabase.from("followups").select("*").in("case_id", ids),
      supabase
        .from("complaint_drafts")
        .select("*")
        .in("case_id", ids)
        .order("created_at", { ascending: false }),
      supabase
        .from("audit_logs")
        .select("*")
        .in("case_id", ids)
        .order("created_at", { ascending: false }),
    ]);

    const evs = (evRes.data as EvidenceRecord[]) || [];
    const fups = (fupRes.data as FollowupRecord[]) || [];
    const drafts = (drRes.data as ComplaintDraftRecord[]) || [];
    const logs = (logRes.data as AuditLogRecord[]) || [];

    const assembled: CaseReportBundle[] = caseList.map((c) => ({
      caseRecord: c,
      evidences: evs.filter((e) => e.case_id === c.id),
      followups: fups.filter((f) => f.case_id === c.id),
      latestDraft: drafts.find((d) => d.case_id === c.id) || null,
      auditLogs: logs.filter((l) => l.case_id === c.id),
    }));

    setBundles(assembled);
    setLoading(false);
  }, [configured]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-950">Evidence Reports</h1>
        <p className="mt-1 text-sm text-slate-600">
          Export complete PDF dossiers containing case details, timeline, SHA-256 evidence list, AI analysis, and complaint draft.
        </p>
      </div>

      {bundles.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <FileText className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-3 text-sm font-medium text-slate-800">No consumer cases available for reporting.</p>
            <Button className="mt-4" asChild>
              <Link href="/cases/new">Create New Case</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {bundles.map((b) => (
            <Card key={b.caseRecord.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <CardTitle className="text-lg">{b.caseRecord.product_name}</CardTitle>
                    <CardDescription className="mt-1">
                      {b.caseRecord.seller} · {formatINR(b.caseRecord.amount)} ·{" "}
                      {formatDate(b.caseRecord.purchase_date)}
                    </CardDescription>
                  </div>
                  <Badge>{b.caseRecord.status.replace("_", " ")}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="line-clamp-2 text-sm text-slate-600">{b.caseRecord.problem}</p>

                <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                  <div>
                    <span className="text-slate-500">Evidence Files: </span>
                    <span className="font-semibold text-zinc-950">{b.evidences.length}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">AI Analysis: </span>
                    <span className="font-semibold text-zinc-950">
                      {b.caseRecord.ai_analysis ? "Completed" : "Pending"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Complaint Draft: </span>
                    <span className="font-semibold text-zinc-950">
                      {b.latestDraft ? "Included" : "None yet"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Audit Events: </span>
                    <span className="font-semibold text-zinc-950">{b.auditLogs.length}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="flex items-center gap-1 text-xs text-slate-500">
                    <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
                    SHA-256 hashes included
                  </span>
                  <Button
                    variant="dark"
                    size="sm"
                    onClick={() => downloadEvidenceReportPdf(b)}
                  >
                    <Download className="h-4 w-4" />
                    Download Evidence Report PDF
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
