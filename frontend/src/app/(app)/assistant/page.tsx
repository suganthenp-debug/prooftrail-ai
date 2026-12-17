"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  Bot,
  Loader2,
  Send,
  SlidersHorizontal,
  Trash2,
  User,
} from "lucide-react";
import { CaseSelector } from "@/components/CaseSelector";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { chatApi } from "@/lib/api";
import { createClient } from "@/lib/supabase/client";
import { useCaseWorkspace } from "@/lib/useCaseWorkspace";
import type { EvidenceRecord, MessageRecord } from "@/lib/types";

const SYSTEM_PROMPT =
  "You are ProofTrail AI, a Tamil Nadu Consumer Protection Expert. Reply in simple English or Tanglish as user prefers. Never assume missing facts, always ask for missing proof. Be helpful, professional, and clear.";

function AIAssistantInner() {
  const searchParams = useSearchParams();
  const queryCaseId = searchParams.get("caseId") || "";

  const {
    cases,
    selectedCaseId,
    setSelectedCaseId,
    activeCase,
    language,
    customInstructions,
    setCustomInstructions,
    loading,
    configured,
  } = useCaseWorkspace(queryCaseId, true);

  const [evidences, setEvidences] = useState<EvidenceRecord[]>([]);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [temperature, setTemperature] = useState(0.3);
  const [maxTokens, setMaxTokens] = useState(512);
  const [promptInput, setPromptInput] = useState("");
  const [sending, setSending] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);

  const loadMessagesAndEvidence = useCallback(async (cid: string) => {
    if (!cid || !configured) return;
    const supabase = createClient();
    const [msgRes, evRes] = await Promise.all([
      supabase
        .from("messages")
        .select("*")
        .eq("case_id", cid)
        .order("created_at", { ascending: true }),
      supabase.from("evidences").select("*").eq("case_id", cid),
    ]);
    setMessages((msgRes.data as MessageRecord[]) || []);
    setEvidences((evRes.data as EvidenceRecord[]) || []);
  }, [configured]);

  useEffect(() => {
    if (selectedCaseId) {
      loadMessagesAndEvidence(selectedCaseId);
    }
  }, [selectedCaseId, loadMessagesAndEvidence]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const totals = useMemo(() => {
    return messages.reduce(
      (acc, m) => ({
        tokens: acc.tokens + (m.tokens_used || 0),
        usd: acc.usd + Number(m.cost || 0),
        inr: acc.inr + Number(m.cost_inr ?? Number(m.cost || 0) * 85.5),
      }),
      { tokens: 0, usd: 0, inr: 0 }
    );
  }, [messages]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!promptInput.trim() || !activeCase || sending) return;

    const userText = promptInput.trim();
    setError("");
    setSending(true);

    try {
      const supabase = createClient();

      // Build complete conversation history with explicit System role + previous turns + new user message
      const apiMessages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
        { role: "system", content: SYSTEM_PROMPT },
        ...messages
          .filter((m) => m.role === "user" || m.role === "assistant")
          .map((m) => ({
            role: m.role as "user" | "assistant",
            content: m.content,
          })),
        { role: "user", content: userText },
      ];

      const res = await chatApi({
        case_id: activeCase.id,
        messages: apiMessages,
        temperature,
        max_tokens: maxTokens,
        custom_instructions: customInstructions,
        language,
        case_context: {
          product_name: activeCase.product_name,
          amount: activeCase.amount,
          purchase_date: activeCase.purchase_date,
          delivery_date: activeCase.delivery_date || null,
          seller: activeCase.seller,
          problem: activeCase.problem,
          seller_response: activeCase.seller_response || null,
          status: activeCase.status,
          evidences: evidences.map((ev) => ({
            file_name: ev.file_name,
            file_type: ev.file_type,
            file_hash: ev.file_hash,
          })),
        },
      });

      const { data: insertedRows, error: insertErr } = await supabase
        .from("messages")
        .insert([
          {
            case_id: activeCase.id,
            role: "user",
            content: userText,
            tokens_used: res.prompt_tokens,
            prompt_tokens: res.prompt_tokens,
            completion_tokens: 0,
            cost: 0,
            cost_inr: 0,
          },
          {
            case_id: activeCase.id,
            role: "assistant",
            content: res.reply,
            tokens_used: res.total_tokens,
            prompt_tokens: res.prompt_tokens,
            completion_tokens: res.completion_tokens,
            cost: res.cost_usd,
            cost_inr: res.cost_inr,
          },
        ])
        .select();

      if (insertErr) throw new Error(insertErr.message);

      setMessages((prev) => [...prev, ...((insertedRows as MessageRecord[]) || [])]);
      setPromptInput("");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setError(
        msg.toLowerCase().includes("quota") || msg.toLowerCase().includes("rate limit")
          ? msg
          : "Something went wrong, please try again"
      );
    } finally {
      setSending(false);
    }
  }

  async function handleClearChat() {
    if (!activeCase) return;
    setClearing(true);
    setError("");
    try {
      const supabase = createClient();
      const { error: delErr } = await supabase
        .from("messages")
        .delete()
        .eq("case_id", activeCase.id);
      if (delErr) throw new Error(delErr.message);
      setMessages([]);
    } catch {
      setError("Something went wrong, please try again");
    } finally {
      setClearing(false);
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
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
            AI Assistant (Tamil Nadu Consumer Expert)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Persistent case-aware chat in English, Tamil, or Tanglish with real token & cost tracking.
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
            <p className="text-sm font-medium text-slate-800">
              Create or select a case to start chatting with ProofTrail AI.
            </p>
            <Button className="mt-4" asChild>
              <Link href="/cases/new">Create New Case</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-4">
          {/* Left Controls Panel */}
          <Card className="h-fit lg:col-span-1">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <SlidersHorizontal className="h-4 w-4 text-blue-600" />
                Model Controls
              </CardTitle>
              <CardDescription>System role & cost settings</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="custom-instructions">Custom Instructions</Label>
                <Textarea
                  id="custom-instructions"
                  rows={3}
                  placeholder='e.g. "Reply only in Tamil" or "Use simple Tanglish"'
                  value={customInstructions}
                  onChange={(e) => setCustomInstructions(e.target.value)}
                />
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <Label>Temperature</Label>
                  <span className="font-mono font-semibold text-blue-700">
                    {temperature.toFixed(2)}
                  </span>
                </div>
                <Slider
                  min={0}
                  max={1}
                  step={0.05}
                  value={[temperature]}
                  onValueChange={(val) => setTemperature(val[0] ?? 0.3)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="max-tokens">Max Tokens</Label>
                <Input
                  id="max-tokens"
                  type="number"
                  min={64}
                  max={2048}
                  step={64}
                  value={maxTokens}
                  onChange={(e) => setMaxTokens(Math.min(2048, Math.max(64, Number(e.target.value) || 512)))}
                />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5 text-xs">
                <p className="font-semibold text-slate-900">Case Chat Usage Total</p>
                <p className="font-mono text-slate-700">
                  Tokens: {totals.tokens.toLocaleString()}
                </p>
                <p className="font-mono text-slate-700">
                  Est. Cost: ${totals.usd.toFixed(5)} (₹{totals.inr.toFixed(4)})
                </p>
              </div>

              <Button
                variant="outline"
                size="sm"
                className="w-full text-red-600 hover:bg-red-50 hover:text-red-700"
                onClick={handleClearChat}
                disabled={clearing || messages.length === 0}
              >
                {clearing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                Clear Chat
              </Button>
            </CardContent>
          </Card>

          {/* Main Chat Thread */}
          <Card className="flex h-[680px] flex-col lg:col-span-3">
            <CardHeader className="border-b border-slate-200 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">{activeCase.product_name}</CardTitle>
                  <CardDescription className="text-xs">
                    System Role Active · Never assumes missing facts · Language: {language}
                  </CardDescription>
                </div>
                <Badge variant="outline" className="font-mono text-[11px]">
                  {messages.length} messages saved
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* System Prompt Banner */}
              <div className="rounded-xl border border-blue-200/80 bg-blue-50/50 p-3 text-xs text-blue-950">
                <span className="font-semibold">System Prompt: </span>
                {SYSTEM_PROMPT}
              </div>

              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <Bot className="h-10 w-10 text-blue-600" />
                  <p className="mt-3 text-sm font-semibold text-zinc-950">
                    Ask ProofTrail AI about your {activeCase.product_name} dispute
                  </p>
                  <p className="mt-1 max-w-md text-xs text-slate-500">
                    Try: &ldquo;What proof is missing for NCH 1915 escalation?&rdquo; or
                    &ldquo;Tanglish la seller ku reply epdi anuppanum?&rdquo;
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isUser = msg.role === "user";
                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}
                    >
                      {!isUser && (
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-950 text-white">
                          <Bot className="h-4 w-4" />
                        </div>
                      )}
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm ${
                          isUser
                            ? "bg-blue-600 text-white"
                            : "border border-slate-200 bg-slate-50 text-slate-900"
                        }`}
                      >
                        <div className="whitespace-pre-wrap leading-relaxed">{msg.content}</div>
                        {!isUser && (
                          <div className="mt-2 flex flex-wrap gap-3 border-t border-slate-200/80 pt-1.5 font-mono text-[10px] text-slate-500">
                            <span>
                              Tokens: {msg.tokens_used} (in: {msg.prompt_tokens ?? 0} / out:{" "}
                              {msg.completion_tokens ?? 0})
                            </span>
                            <span>
                              Cost: ${Number(msg.cost || 0).toFixed(6)} · ₹
                              {Number(msg.cost_inr ?? Number(msg.cost || 0) * 85.5).toFixed(4)}
                            </span>
                          </div>
                        )}
                      </div>
                      {isUser && (
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700">
                          <User className="h-4 w-4" />
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={chatEndRef} />
            </CardContent>

            <div className="border-t border-slate-200 p-4 space-y-3">
              {error && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>Chat Error</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <form onSubmit={handleSend} className="flex gap-2.5">
                <Input
                  placeholder="Ask in English, Tamil, or Tanglish..."
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  disabled={sending}
                />
                <Button type="submit" variant="dark" disabled={sending || !promptInput.trim()}>
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Send
                </Button>
              </form>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

export default function AIAssistantPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        </div>
      }
    >
      <AIAssistantInner />
    </Suspense>
  );
}
