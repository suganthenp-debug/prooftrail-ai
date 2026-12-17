"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  BellRing,
  CheckCircle2,
  Loader2,
  Plus,
  Scale,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { CaseRecord, FollowupChannel, FollowupRecord } from "@/lib/types";
import { formatDate } from "@/lib/utils";

function FollowupTrackerInner() {
  const searchParams = useSearchParams();
  const queryCaseId = searchParams.get("caseId") || "";

  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [followups, setFollowups] = useState<FollowupRecord[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState("");
  const [date, setDate] = useState(new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10));
  const [channel, setChannel] = useState<FollowupChannel>("Seller");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const configured = isSupabaseConfigured();

  const loadAll = useCallback(async () => {
    if (!configured) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    const [cRes, fRes] = await Promise.all([
      supabase.from("cases").select("*").order("created_at", { ascending: false }),
      supabase.from("followups").select("*").order("date", { ascending: true }),
    ]);

    const caseList = (cRes.data as CaseRecord[]) || [];
    setCases(caseList);
    setFollowups((fRes.data as FollowupRecord[]) || []);
    setSelectedCaseId(
      (queryCaseId && caseList.some((c) => c.id === queryCaseId) && queryCaseId) ||
        caseList[0]?.id ||
        ""
    );
    setLoading(false);
  }, [configured, queryCaseId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const caseMap = useMemo(() => {
    const map = new Map<string, CaseRecord>();
    cases.forEach((c) => map.set(c.id, c));
    return map;
  }, [cases]);

  async function handleAddFollowup(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCaseId || !date) return;

    setSubmitting(true);
    setError("");
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { error: insErr } = await supabase.from("followups").insert({
        case_id: selectedCaseId,
        date,
        channel,
        status: "Pending",
        notes: notes.trim(),
      });
      if (insErr) throw new Error(insErr.message);

      if (user) {
        await supabase.from("audit_logs").insert({
          case_id: selectedCaseId,
          user_id: user.id,
          action: "FOLLOWUP_SCHEDULED",
          details: { date, channel },
        });
      }

      setNotes("");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add follow-up.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMarkDone(item: FollowupRecord) {
    const supabase = createClient();
    const { error: upErr } = await supabase
      .from("followups")
      .update({ status: "Done" })
      .eq("id", item.id);
    if (!upErr) {
      setFollowups((prev) =>
        prev.map((f) => (f.id === item.id ? { ...f, status: "Done" } : f))
      );
    }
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
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-950">Follow-up Tracker</h1>
        <p className="mt-1 text-sm text-slate-600">
          Track escalations across Seller, National Consumer Helpline (1915), and Consumer Forum.
        </p>
      </div>

      {/* Escalation Ladder Guide */}
      <Card className="border-blue-200 bg-blue-50/40">
        <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Scale className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
            <div className="text-sm">
              <p className="font-semibold text-zinc-950">
                Escalation Intelligence Ladder: Seller → Consumer Helpline → Consumer Forum
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Start with Seller Grievance Officer (48–72 hrs) → National Consumer Helpline 1915 (7–14 days) → e-Daakhil District Consumer Commission.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Follow-up List */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BellRing className="h-4 w-4 text-blue-600" />
              Scheduled Follow-ups ({followups.length})
            </CardTitle>
            <CardDescription>Mark actions done once seller or helpline responds</CardDescription>
          </CardHeader>
          <CardContent>
            {followups.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No follow-ups scheduled yet. Use the form to add one.
              </p>
            ) : (
              <div className="space-y-3">
                {followups.map((item) => {
                  const linkedCase = caseMap.get(item.case_id);
                  const isDone = item.status === "Done";
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-zinc-950">
                            {linkedCase?.product_name || "Consumer Case"}
                          </span>
                          <Badge variant={isDone ? "success" : "warning"}>{item.status}</Badge>
                          <Badge variant="outline">{item.channel}</Badge>
                        </div>
                        <p className="text-xs text-slate-500">
                          Next Follow-up Date:{" "}
                          <span className="font-mono font-medium text-slate-800">
                            {formatDate(item.date)}
                          </span>
                        </p>
                        {item.notes && (
                          <p className="text-xs text-slate-600">{item.notes}</p>
                        )}
                      </div>

                      <div className="shrink-0">
                        {isDone ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="h-4 w-4" />
                            Completed
                          </span>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleMarkDone(item)}
                          >
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            Mark as Done
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Add Follow-up Form */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">Add Follow-up</CardTitle>
            <CardDescription>Schedule your next escalation check-in</CardDescription>
          </CardHeader>
          <CardContent>
            {cases.length === 0 ? (
              <div className="text-center py-4">
                <p className="text-xs text-slate-500 mb-3">Create a case first to schedule follow-ups.</p>
                <Button size="sm" asChild>
                  <Link href="/cases/new">Create Case</Link>
                </Button>
              </div>
            ) : (
              <form onSubmit={handleAddFollowup} className="space-y-4">
                <div className="space-y-2">
                  <Label>Case</Label>
                  <Select value={selectedCaseId} onValueChange={setSelectedCaseId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select case" />
                    </SelectTrigger>
                    <SelectContent>
                      {cases.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.product_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="fup-date">Next Follow-up Date</Label>
                  <Input
                    id="fup-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label>Escalation Channel</Label>
                  <Select
                    value={channel}
                    onValueChange={(v) => setChannel(v as FollowupChannel)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Seller">Seller</SelectItem>
                      <SelectItem value="Consumer Helpline">Consumer Helpline</SelectItem>
                      <SelectItem value="Consumer Forum">Consumer Forum</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="fup-notes">Action Notes</Label>
                  <Textarea
                    id="fup-notes"
                    rows={3}
                    placeholder="e.g. Escalate to Flipkart Grievance Officer if ticket remains unresolved..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>

                <Button type="submit" variant="dark" className="w-full" disabled={submitting}>
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  Add Follow-up
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function FollowupTrackerPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        </div>
      }
    >
      <FollowupTrackerInner />
    </Suspense>
  );
}
