"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Scale,
  Sparkles,
  FilePenLine,
} from "lucide-react";
import { LandingNav } from "@/components/layout/LandingNav";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { analyzeCaseApi, generateComplaintApi } from "@/lib/api";
import { DEMO_HEADPHONES_CASE } from "@/lib/demo-data";
import type { AIAnalysisResult } from "@/lib/types";
import { formatINR } from "@/lib/utils";

export default function InteractiveDemoPage() {
  const [analyzing, setAnalyzing] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [error, setError] = useState<string>("");
  const [analysis, setAnalysis] = useState<AIAnalysisResult | null>(null);
  const [draft, setDraft] = useState<{ subject: string; body: string } | null>(null);

  async function runLiveAnalysis() {
    setAnalyzing(true);
    setError("");
    try {
      const res = await analyzeCaseApi({
        product_name: DEMO_HEADPHONES_CASE.product_name,
        amount: DEMO_HEADPHONES_CASE.amount,
        purchase_date: DEMO_HEADPHONES_CASE.purchase_date,
        seller: DEMO_HEADPHONES_CASE.seller,
        problem: DEMO_HEADPHONES_CASE.problem,
        delivery_date: DEMO_HEADPHONES_CASE.delivery_date,
        damage_reported_date: DEMO_HEADPHONES_CASE.damage_reported_date,
        seller_response: DEMO_HEADPHONES_CASE.seller_response,
        requested_resolution: DEMO_HEADPHONES_CASE.requested_resolution,
        language: "English",
        evidences: [
          {
            file_name: "invoice_boat_rockerz_2499.pdf",
            file_type: "application/pdf",
            file_hash: "8f3b21e991a0d7c4...",
          },
          {
            file_name: "broken_left_hinge_unboxing.jpg",
            file_type: "image/jpeg",
            file_hash: "4d90c22f11a8b511...",
          },
        ],
      });
      setAnalysis(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message}. Make sure the FastAPI backend is running with a valid GEMINI_API_KEY.`
          : "Something went wrong, please try again."
      );
    } finally {
      setAnalyzing(false);
    }
  }

  async function runLiveDraft() {
    setDrafting(true);
    setError("");
    try {
      const res = await generateComplaintApi({
        type: "complaint_email",
        language: "English",
        case_data: {
          ...DEMO_HEADPHONES_CASE,
          ai_analysis: analysis,
        },
      });
      setDraft({ subject: res.subject, body: res.draft });
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message}. Make sure the FastAPI backend is running with a valid GEMINI_API_KEY.`
          : "Something went wrong, please try again."
      );
    } finally {
      setDrafting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50/70">
      <LandingNav />
      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <Badge className="mb-2">Interactive Live API Demo</Badge>
            <h1 className="text-3xl font-bold tracking-tight text-zinc-950">
              Headphones ₹2,499 Damaged Case Sandbox
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Calls your real FastAPI + Gemini backend endpoints (<code className="font-mono">/api/analyze-case</code>{" "}
              & <code className="font-mono">/api/generate-complaint</code>).
            </p>
          </div>
          <Button variant="dark" asChild>
            <Link href="/auth">
              Create Account to Save Cases
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>

        <Card className="mt-8">
          <CardHeader>
            <CardTitle>{DEMO_HEADPHONES_CASE.product_name}</CardTitle>
            <CardDescription>
              Seller: {DEMO_HEADPHONES_CASE.seller} · Amount: {formatINR(DEMO_HEADPHONES_CASE.amount)}{" "}
              · Purchased: {DEMO_HEADPHONES_CASE.purchase_date}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-slate-700 leading-relaxed">{DEMO_HEADPHONES_CASE.problem}</p>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
              <span className="font-semibold text-slate-900">Seller Response: </span>
              {DEMO_HEADPHONES_CASE.seller_response}
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Button onClick={runLiveAnalysis} disabled={analyzing}>
                {analyzing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Run Live AI Analysis
              </Button>
              <Button variant="outline" onClick={runLiveDraft} disabled={drafting}>
                {drafting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FilePenLine className="h-4 w-4" />
                )}
                Generate Complaint Email
              </Button>
            </div>
          </CardContent>
        </Card>

        {error && (
          <Alert variant="destructive" className="mt-6">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Backend API Notice</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {analysis && (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Structured Case Extraction</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p>
                  <span className="font-semibold">Product:</span>{" "}
                  {analysis.product || DEMO_HEADPHONES_CASE.product_name}
                </p>
                <p>
                  <span className="font-semibold">Purchase Amount:</span>{" "}
                  {analysis.purchase_amount || formatINR(DEMO_HEADPHONES_CASE.amount)}
                </p>
                <p>
                  <span className="font-semibold">Problem:</span>{" "}
                  {analysis.problem || DEMO_HEADPHONES_CASE.problem}
                </p>
                <p>
                  <span className="font-semibold">Seller Response:</span>{" "}
                  {analysis.seller_response || "Not provided yet"}
                </p>
                <p>
                  <span className="font-semibold">Requested Resolution:</span>{" "}
                  {analysis.requested_resolution || DEMO_HEADPHONES_CASE.requested_resolution}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Scale className="h-4 w-4 text-blue-600" />
                  Escalation & Missing-Proof Check
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="rounded-xl border border-blue-200 bg-blue-50 p-3">
                  <p className="font-semibold text-blue-950">
                    Next Channel: {analysis.escalation_recommendation?.channel || "Seller"}
                  </p>
                  <p className="mt-1 text-xs text-blue-900">
                    {analysis.escalation_recommendation?.reason ||
                      "Start with written notice to the seller before escalating."}
                  </p>
                </div>

                {(analysis.missing_evidence?.length ?? 0) > 0 ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                    <p className="font-semibold text-amber-950">Missing Evidence Flagged:</p>
                    <ul className="mt-1 list-disc pl-4 text-xs text-amber-900">
                      {(analysis.missing_evidence || []).map((m) => (
                        <li key={m}>{m}</li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>All essential proof present.</span>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {draft && (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="text-base">Generated Complaint Email</CardTitle>
              <CardDescription>Subject: {draft.subject}</CardDescription>
            </CardHeader>
            <CardContent>
              <pre className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-4 font-sans text-sm text-slate-800">
                {draft.body}
              </pre>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
