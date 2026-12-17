"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BellRing,
  CheckCircle2,
  Clock,
  FileCheck2,
  FolderLock,
  Loader2,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { seedSampleDatasetForUser } from "@/lib/demo-data";
import type { CaseRecord, EvidenceRecord, FollowupRecord } from "@/lib/types";
import { formatBytes, formatDate, formatDateTime, formatINR } from "@/lib/utils";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function statusBadgeVariant(status: string) {
  switch (status) {
    case "resolved":
      return "success";
    case "awaiting_response":
      return "warning";
    case "escalated":
      return "destructive";
    default:
      return "default";
  }
}

export default function DashboardPage() {
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [evidences, setEvidences] = useState<EvidenceRecord[]>([]);
  const [followups, setFollowups] = useState<FollowupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState("");
  const configured = isSupabaseConfigured();

  const loadDashboard = useCallback(async () => {
    if (!configured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) {
        setLoading(false);
        return;
      }

      const [casesRes, evRes, fupRes] = await Promise.all([
        supabase.from("cases").select("*").order("created_at", { ascending: false }),
        supabase.from("evidences").select("*").order("uploaded_at", { ascending: false }).limit(8),
        supabase
          .from("followups")
          .select("*")
          .eq("status", "Pending")
          .order("date", { ascending: true })
          .limit(6),
      ]);

      if (casesRes.error) throw casesRes.error;
      setCases((casesRes.data as CaseRecord[]) || []);
      setEvidences((evRes.data as EvidenceRecord[]) || []);
      setFollowups((fupRes.data as FollowupRecord[]) || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, [configured]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleLoadSampleCases() {
    setSeeding(true);
    setError("");
    try {
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();
      if (!data.user) throw new Error("Please sign in first.");
      await seedSampleDatasetForUser(data.user.id, data.user.email || "");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load sample cases.");
    } finally {
      setSeeding(false);
    }
  }

  const stats = useMemo(() => {
    const totalCases = cases.length;
    const awaiting = cases.filter(
      (c) => c.status === "awaiting_response" || c.status === "escalated" || c.status === "open"
    ).length;
    const docs = evidences.length;
    const resolved = cases.filter((c) => c.status === "resolved").length;
    return { totalCases, awaiting, docs, resolved };
  }, [cases, evidences]);

  const caseNameMap = useMemo(() => {
    const m = new Map<string, string>();
    cases.forEach((c) => m.set(c.id, c.product_name));
    return m;
  }, [cases]);

  const insights = useMemo(() => {
    const items: Array<{ title: string; detail: string; href: string; tone: "warn" | "info" }> = [];
    const missingDelivery = cases.filter((c) => !c.delivery_date && c.status !== "resolved");
    if (missingDelivery.length > 0) {
      items.push({
        title: `${missingDelivery.length} case(s) missing delivery date proof`,
        detail: `Add delivery proof for ${missingDelivery[0].product_name} before escalating to Consumer Helpline.`,
        href: `/timeline?caseId=${missingDelivery[0].id}`,
        tone: "warn",
      });
    }
    const unanalyzed = cases.filter((c) => !c.ai_analysis && c.status !== "resolved");
    if (unanalyzed.length > 0) {
      items.push({
        title: `${unanalyzed.length} case(s) ready for AI Missing-Proof Analysis`,
        detail: `Run Gemini structured analysis on ${unanalyzed[0].product_name} to check escalation readiness.`,
        href: `/analysis?caseId=${unanalyzed[0].id}`,
        tone: "info",
      });
    }
    if (followups.length > 0) {
      items.push({
        title: `Next follow-up due ${formatDate(followups[0].date)}`,
        detail: `Channel: ${followups[0].channel} — ${followups[0].notes || "Follow up on pending ticket."}`,
        href: "/followups",
        tone: "info",
      });
    }
    if (items.length === 0) {
      items.push({
        title: "All active evidence trails look structured",
        detail: "Start a new consumer case or export an Evidence Report PDF anytime.",
        href: "/cases/new",
        tone: "info",
      });
    }
    return items;
  }, [cases, followups]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
            Consumer Case Command Center
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track disputes, SHA-256 verified evidence, AI missing-proof alerts, and follow-ups.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {cases.length === 0 && configured && (
            <Button variant="outline" onClick={handleLoadSampleCases} disabled={seeding}>
              {seeding && <Loader2 className="h-4 w-4 animate-spin" />}
              Load Sample Cases (₹2,499 Headphones)
            </Button>
          )}
          <Button variant="dark" asChild>
            <Link href="/cases/new">
              <PlusCircle className="h-4 w-4 text-blue-400" />
              Quick Create Case
            </Link>
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription className="font-medium text-slate-600">Total Cases</CardDescription>
            <FileCheck2 className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="font-mono text-3xl font-bold text-zinc-950">
              {pad2(stats.totalCases)}
            </div>
            <p className="mt-1 text-xs text-slate-500">All recorded disputes</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription className="font-medium text-slate-600">
              Awaiting Response
            </CardDescription>
            <Clock className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="font-mono text-3xl font-bold text-zinc-950">
              {pad2(stats.awaiting)}
            </div>
            <p className="mt-1 text-xs text-slate-500">Open, awaiting, or escalated</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription className="font-medium text-slate-600">
              Documents Organised
            </CardDescription>
            <FolderLock className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="font-mono text-3xl font-bold text-zinc-950">{pad2(stats.docs)}</div>
            <p className="mt-1 text-xs text-slate-500">SHA-256 verified files</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription className="font-medium text-slate-600">Resolved Cases</CardDescription>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="font-mono text-3xl font-bold text-zinc-950">
              {pad2(stats.resolved)}
            </div>
            <p className="mt-1 text-xs text-slate-500">Closed with resolution</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent Cases */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Cases</CardTitle>
              <CardDescription>Click a case to inspect evidence, analysis, or timeline</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/cases/new">+ New</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {cases.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">
                <p className="text-sm font-medium text-slate-800">No consumer cases yet.</p>
                <p className="mt-1 text-xs text-slate-500">
                  Create your first case or load the sample ₹2,499 Headphones dispute to explore.
                </p>
                <div className="mt-4 flex justify-center gap-3">
                  <Button size="sm" asChild>
                    <Link href="/cases/new">Create First Case</Link>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {cases.slice(0, 6).map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 p-4 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/cases/${c.id}`}
                          className="truncate text-sm font-semibold text-zinc-950 hover:text-blue-600"
                        >
                          {c.product_name}
                        </Link>
                        <Badge variant={statusBadgeVariant(c.status)}>
                          {c.status.replace("_", " ")}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {c.seller} · {formatINR(c.amount)} · Purchased {formatDate(c.purchase_date)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/analysis?caseId=${c.id}`}>Analyze</Link>
                      </Button>
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/cases/${c.id}`}>
                          Open
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* AI Insights Box */}
        <Card className="border-blue-200/80 bg-gradient-to-b from-blue-50/50 to-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-blue-600" />
              AI Insights
            </CardTitle>
            <CardDescription>Live missing-proof & escalation signals</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {insights.map((ins, i) => (
              <Link
                key={i}
                href={ins.href}
                className="block rounded-xl border border-slate-200 bg-white p-3.5 transition-all hover:border-blue-300 hover:shadow-sm"
              >
                <div className="flex items-start gap-2.5">
                  {ins.tone === "warn" ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  ) : (
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  )}
                  <div>
                    <p className="text-xs font-semibold text-zinc-950">{ins.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{ins.detail}</p>
                  </div>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: Follow-ups & Recently Uploaded Evidence */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <BellRing className="h-4 w-4 text-blue-600" />
                Upcoming Follow-ups
              </CardTitle>
              <CardDescription>Pending escalation reminders</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/followups">View all</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {followups.length === 0 ? (
              <p className="text-sm text-slate-500">No pending follow-ups scheduled.</p>
            ) : (
              <div className="space-y-3">
                {followups.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-950">
                        {caseNameMap.get(f.case_id) || "Consumer Case"}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {f.channel} · {f.notes || "Scheduled escalation check"}
                      </p>
                    </div>
                    <Badge variant="warning" className="shrink-0 font-mono">
                      {formatDate(f.date)}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <FolderLock className="h-4 w-4 text-blue-600" />
                Recently Uploaded Evidence
              </CardTitle>
              <CardDescription>Cryptographically hashed proof items</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/evidence">Vault</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {evidences.length === 0 ? (
              <p className="text-sm text-slate-500">No evidence files uploaded yet.</p>
            ) : (
              <div className="space-y-3">
                {evidences.slice(0, 5).map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-950">{ev.file_name}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                        SHA256: {ev.file_hash.slice(0, 18)}... · {formatBytes(ev.file_size)}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-slate-500">
                      {formatDateTime(ev.uploaded_at)}
                    </span>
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
