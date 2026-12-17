"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  BellRing,
  FilePenLine,
  FileText,
  FolderLock,
  GitBranch,
  Loader2,
  MessageSquareText,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";
import type { AuditLogRecord, CaseRecord, CaseStatus, EvidenceRecord } from "@/lib/types";
import { formatDate, formatDateTime, formatINR } from "@/lib/utils";
import { saveCaseId } from "@/components/CaseSelector";

export default function CaseDetailPage() {
  const params = useParams<{ id: string }>();
  const caseId = params.id;

  const [caseData, setCaseData] = useState<CaseRecord | null>(null);
  const [evidences, setEvidences] = useState<EvidenceRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [status, setStatus] = useState<CaseStatus>("open");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [sellerResponse, setSellerResponse] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  const loadCase = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();
    const [cRes, eRes, aRes] = await Promise.all([
      supabase.from("cases").select("*").eq("id", caseId).single(),
      supabase.from("evidences").select("*").eq("case_id", caseId).order("uploaded_at", { ascending: false }),
      supabase.from("audit_logs").select("*").eq("case_id", caseId).order("created_at", { ascending: false }).limit(15),
    ]);

    if (cRes.data) {
      const c = cRes.data as CaseRecord;
      setCaseData(c);
      setStatus(c.status);
      setDeliveryDate(c.delivery_date || "");
      setSellerResponse(c.seller_response || "");
      saveCaseId(c.id);
    }
    setEvidences((eRes.data as EvidenceRecord[]) || []);
    setAuditLogs((aRes.data as AuditLogRecord[]) || []);
    setLoading(false);
  }, [caseId]);

  useEffect(() => {
    loadCase();
  }, [loadCase]);

  async function handleSaveUpdates() {
    if (!caseData) return;
    setSaving(true);
    setSavedMsg("");
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();

    const { error } = await supabase
      .from("cases")
      .update({
        status,
        delivery_date: deliveryDate || null,
        seller_response: sellerResponse,
      })
      .eq("id", caseData.id);

    if (!error && userData.user) {
      await supabase.from("audit_logs").insert({
        case_id: caseData.id,
        user_id: userData.user.id,
        action: "CASE_UPDATED",
        details: { status, delivery_date: deliveryDate || null },
      });
      setSavedMsg("Case details updated.");
      await loadCase();
    }
    setSaving(false);
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!caseData) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-base font-semibold text-slate-900">Case not found.</p>
          <Button className="mt-4" asChild>
            <Link href="/dashboard">Back to Dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const quickLinks = [
    { label: "AI Analysis", href: `/analysis?caseId=${caseData.id}`, icon: Sparkles },
    { label: "Evidence Vault", href: `/evidence?caseId=${caseData.id}`, icon: FolderLock },
    { label: "Timeline", href: `/timeline?caseId=${caseData.id}`, icon: GitBranch },
    { label: "AI Assistant", href: `/assistant?caseId=${caseData.id}`, icon: MessageSquareText },
    { label: "Complaint Studio", href: `/complaints?caseId=${caseData.id}`, icon: FilePenLine },
    { label: "Follow-ups", href: `/followups?caseId=${caseData.id}`, icon: BellRing },
    { label: "Evidence PDF", href: `/reports?caseId=${caseData.id}`, icon: FileText },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
              {caseData.product_name}
            </h1>
            <Badge>{caseData.status.replace("_", " ")}</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {caseData.seller} · {formatINR(caseData.amount)} · Purchased{" "}
            {formatDate(caseData.purchase_date)} · {evidences.length} evidence file(s)
          </p>
        </div>
      </div>

      {/* Quick Navigation Pills */}
      <div className="flex flex-wrap gap-2">
        {quickLinks.map((ql) => {
          const Icon = ql.icon;
          return (
            <Button key={ql.href} variant="outline" size="sm" asChild>
              <Link href={ql.href}>
                <Icon className="h-3.5 w-3.5 text-blue-600" />
                {ql.label}
              </Link>
            </Button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Case Overview & Quick Edit</CardTitle>
            <CardDescription>Keep status, delivery date, and seller response accurate</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Problem Description
              </p>
              <p className="mt-1 leading-relaxed">{caseData.problem}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Case Status</Label>
                <Select value={status} onValueChange={(v) => setStatus(v as CaseStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="awaiting_response">Awaiting Response</SelectItem>
                    <SelectItem value="escalated">Escalated</SelectItem>
                    <SelectItem value="resolved">Resolved</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="hub-delivery">Delivery Date</Label>
                <Input
                  id="hub-delivery"
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="hub-seller-response">Seller Response</Label>
              <Input
                id="hub-seller-response"
                value={sellerResponse}
                onChange={(e) => setSellerResponse(e.target.value)}
                placeholder="Record exact seller reply or ticket status..."
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              {savedMsg ? (
                <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  {savedMsg}
                </span>
              ) : (
                <span />
              )}
              <Button onClick={handleSaveUpdates} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Case Changes
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Evidence Audit Trail</CardTitle>
            <CardDescription>Immutable log of case & evidence events</CardDescription>
          </CardHeader>
          <CardContent>
            {auditLogs.length === 0 ? (
              <p className="text-sm text-slate-500">No audit trail events recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 text-xs"
                  >
                    <p className="font-mono font-semibold text-zinc-950">{log.action}</p>
                    <p className="mt-0.5 text-slate-500">{formatDateTime(log.created_at)}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
