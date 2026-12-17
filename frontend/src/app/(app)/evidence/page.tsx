"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  FileUp,
  FolderLock,
  Loader2,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { CaseSelector } from "@/components/CaseSelector";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { createClient } from "@/lib/supabase/client";
import { useCaseWorkspace } from "@/lib/useCaseWorkspace";
import { computeFileSha256, extractReadableText } from "@/lib/hash";
import type { EvidenceRecord } from "@/lib/types";
import { formatBytes, formatDateTime } from "@/lib/utils";

function EvidenceVaultInner() {
  const searchParams = useSearchParams();
  const queryCaseId = searchParams.get("caseId") || "";

  const { cases, selectedCaseId, setSelectedCaseId, loading, configured } =
    useCaseWorkspace(queryCaseId);
  const [evidences, setEvidences] = useState<EvidenceRecord[]>([]);
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState("");
  const [error, setError] = useState("");

  const loadEvidences = useCallback(async (cid: string) => {
    if (!cid || !configured) {
      setEvidences([]);
      return;
    }
    const supabase = createClient();
    const { data, error: evErr } = await supabase
      .from("evidences")
      .select("*")
      .eq("case_id", cid)
      .order("uploaded_at", { ascending: false });
    if (evErr) {
      setError(evErr.message);
      return;
    }
    setEvidences((data as EvidenceRecord[]) || []);
  }, [configured]);

  useEffect(() => {
    if (selectedCaseId) {
      loadEvidences(selectedCaseId);
    }
  }, [selectedCaseId, loadEvidences]);

  async function handleUploadFiles(e: React.ChangeEvent<HTMLInputElement>) {
    if (!e.target.files || !selectedCaseId) return;
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    setUploading(true);
    setError("");
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Authentication required.");

      for (const file of files) {
        const [hash, extractedText] = await Promise.all([
          computeFileSha256(file),
          extractReadableText(file),
        ]);
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const storagePath = `${user.id}/${selectedCaseId}/${Date.now()}_${safeName}`;

        const { error: upErr } = await supabase.storage
          .from("evidences")
          .upload(storagePath, file, { upsert: false });
        if (upErr) throw new Error(upErr.message);

        const { data: signed } = await supabase.storage
          .from("evidences")
          .createSignedUrl(storagePath, 3600);

        const { error: dbErr } = await supabase.from("evidences").insert({
          case_id: selectedCaseId,
          file_name: file.name,
          file_url: signed?.signedUrl || storagePath,
          storage_path: storagePath,
          file_hash: hash,
          file_type: file.type || "application/octet-stream",
          file_size: file.size,
          extracted_text: extractedText,
        });
        if (dbErr) throw new Error(dbErr.message);

        await supabase.from("audit_logs").insert({
          case_id: selectedCaseId,
          user_id: user.id,
          action: "EVIDENCE_UPLOADED",
          details: { file_name: file.name, sha256: hash },
        });
      }

      await loadEvidences(selectedCaseId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleDownload(ev: EvidenceRecord) {
    setError("");
    try {
      const supabase = createClient();
      const path = ev.storage_path || ev.file_url;
      const { data, error: dlErr } = await supabase.storage
        .from("evidences")
        .createSignedUrl(path, 120, { download: ev.file_name });

      if (dlErr || !data?.signedUrl) {
        throw new Error(dlErr?.message || "Could not generate download URL.");
      }
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed.");
    }
  }

  async function handleDelete(ev: EvidenceRecord) {
    setError("");
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (ev.storage_path) {
        await supabase.storage.from("evidences").remove([ev.storage_path]);
      }

      const { error: delErr } = await supabase.from("evidences").delete().eq("id", ev.id);
      if (delErr) throw new Error(delErr.message);

      if (user) {
        await supabase.from("audit_logs").insert({
          case_id: ev.case_id,
          user_id: user.id,
          action: "EVIDENCE_DELETED",
          details: { file_name: ev.file_name, sha256: ev.file_hash },
        });
      }
      await loadEvidences(selectedCaseId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete evidence.");
    }
  }

  function copyHash(id: string, hash: string) {
    navigator.clipboard.writeText(hash);
    setCopiedId(id);
    setTimeout(() => setCopiedId(""), 1800);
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
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">Evidence Vault</h1>
          <p className="mt-1 text-sm text-slate-600">
            Upload invoices, defect images, screenshots, and emails with instant SHA-256 verification.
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
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Evidence Vault Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {cases.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <FolderLock className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-3 text-sm font-medium text-slate-900">
              Create a consumer case first to upload evidence.
            </p>
            <Button className="mt-4" asChild>
              <Link href="/cases/new">Create New Case</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Upload New Proof</CardTitle>
              <CardDescription>
                Supported: PDF invoices, PNG/JPG screenshots & photos, .eml/.txt seller emails
              </CardDescription>
            </CardHeader>
            <CardContent>
              <label
                htmlFor="vault-file-input"
                className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-8 text-center transition-colors hover:border-blue-500 hover:bg-blue-50/40"
              >
                {uploading ? (
                  <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                ) : (
                  <FileUp className="h-8 w-8 text-blue-600" />
                )}
                <p className="mt-3 text-sm font-semibold text-zinc-950">
                  {uploading
                    ? "Computing SHA-256 & uploading to Supabase Storage..."
                    : "Click to upload files to Evidence Vault"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Every file is sealed with a cryptographic SHA-256 fingerprint
                </p>
                <input
                  id="vault-file-input"
                  type="file"
                  multiple
                  disabled={uploading}
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.eml,.msg,.txt"
                  className="hidden"
                  onChange={handleUploadFiles}
                />
              </label>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Stored Proof Files ({evidences.length})</CardTitle>
                <CardDescription>Tamper-evident registry in Supabase Storage</CardDescription>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/analysis?caseId=${selectedCaseId}`}>Proceed to AI Analysis</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {evidences.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  No evidence files uploaded for this case yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {evidences.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-semibold text-zinc-950">
                            {ev.file_name}
                          </span>
                          <Badge variant="secondary">{ev.file_type}</Badge>
                          <Badge variant="success" className="gap-1">
                            <ShieldCheck className="h-3 w-3" />
                            SHA-256 Verified
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500">
                          Size: {formatBytes(ev.file_size)} · Uploaded: {formatDateTime(ev.uploaded_at)}
                        </p>
                        <div className="flex items-center gap-2">
                          <code className="truncate rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                            {ev.file_hash}
                          </code>
                          <button
                            type="button"
                            onClick={() => copyHash(ev.id, ev.file_hash)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
                          >
                            {copiedId === ev.id ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                Copy Hash
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => handleDownload(ev)}>
                          <Download className="h-4 w-4" />
                          Download
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-red-600 hover:bg-red-50 hover:text-red-700"
                          onClick={() => handleDelete(ev)}
                        >
                          <Trash2 className="h-4 w-4" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

export default function EvidenceVaultPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        </div>
      }
    >
      <EvidenceVaultInner />
    </Suspense>
  );
}
