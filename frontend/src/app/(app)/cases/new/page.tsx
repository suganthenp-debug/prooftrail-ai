"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, FileUp, Loader2, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { computeFileSha256, extractReadableText } from "@/lib/hash";
import { DEMO_HEADPHONES_CASE } from "@/lib/demo-data";
import { formatBytes } from "@/lib/utils";

export default function CreateCasePage() {
  const router = useRouter();
  const [productName, setProductName] = useState("");
  const [amount, setAmount] = useState("");
  const [purchaseDate, setPurchaseDate] = useState("");
  const [seller, setSeller] = useState("");
  const [problem, setProblem] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [sellerResponse, setSellerResponse] = useState("");
  const [requestedResolution, setRequestedResolution] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [statusStep, setStatusStep] = useState("");
  const [error, setError] = useState("");

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (!e.target.files) return;
    const selected = Array.from(e.target.files);
    setFiles((prev) => [...prev, ...selected]);
  }

  function removeFile(idx: number) {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  }

  function fillSampleHeadphones() {
    setProductName(DEMO_HEADPHONES_CASE.product_name);
    setAmount(String(DEMO_HEADPHONES_CASE.amount));
    setPurchaseDate(DEMO_HEADPHONES_CASE.purchase_date);
    setSeller(DEMO_HEADPHONES_CASE.seller);
    setProblem(DEMO_HEADPHONES_CASE.problem);
    setDeliveryDate(DEMO_HEADPHONES_CASE.delivery_date);
    setSellerResponse(DEMO_HEADPHONES_CASE.seller_response);
    setRequestedResolution(DEMO_HEADPHONES_CASE.requested_resolution);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!isSupabaseConfigured()) {
      setError("Supabase is not configured. Add credentials to frontend/.env.local first.");
      return;
    }

    const numericAmount = Number(amount);
    if (!productName.trim() || !seller.trim() || !problem.trim() || !purchaseDate) {
      setError("Please complete all required case fields.");
      return;
    }
    if (Number.isNaN(numericAmount) || numericAmount < 0) {
      setError("Please enter a valid purchase amount in INR.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/auth?next=/cases/new");
        return;
      }

      setStatusStep("Saving case record to Supabase...");
      await supabase.from("users").upsert(
        { id: user.id, email: user.email || "" },
        { onConflict: "id" }
      );

      const { data: createdCase, error: caseErr } = await supabase
        .from("cases")
        .insert({
          user_id: user.id,
          product_name: productName.trim(),
          amount: numericAmount,
          purchase_date: purchaseDate,
          seller: seller.trim(),
          problem: problem.trim(),
          delivery_date: deliveryDate || null,
          seller_response: sellerResponse.trim(),
          requested_resolution: requestedResolution.trim(),
          status: "open",
        })
        .select()
        .single();

      if (caseErr || !createdCase) {
        throw new Error(caseErr?.message || "Failed to save case.");
      }

      // Upload attached evidence files with SHA-256 hashing
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setStatusStep(`Hashing & uploading evidence (${i + 1}/${files.length}): ${file.name}`);

        const [fileHash, extractedText] = await Promise.all([
          computeFileSha256(file),
          extractReadableText(file),
        ]);

        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const storagePath = `${user.id}/${createdCase.id}/${Date.now()}_${safeName}`;

        const { error: uploadErr } = await supabase.storage
          .from("evidences")
          .upload(storagePath, file, { upsert: false });

        if (uploadErr) {
          throw new Error(`Evidence upload failed for ${file.name}: ${uploadErr.message}`);
        }

        const { data: signed } = await supabase.storage
          .from("evidences")
          .createSignedUrl(storagePath, 3600);

        const { error: evInsertErr } = await supabase.from("evidences").insert({
          case_id: createdCase.id,
          file_name: file.name,
          file_url: signed?.signedUrl || storagePath,
          storage_path: storagePath,
          file_hash: fileHash,
          file_type: file.type || "application/octet-stream",
          file_size: file.size,
          extracted_text: extractedText,
        });

        if (evInsertErr) {
          throw new Error(`Failed to record evidence metadata: ${evInsertErr.message}`);
        }
      }

      await supabase.from("audit_logs").insert({
        case_id: createdCase.id,
        user_id: user.id,
        action: "CASE_CREATED",
        details: {
          product_name: productName.trim(),
          amount: numericAmount,
          evidences_uploaded: files.length,
        },
      });

      setStatusStep("Redirecting to AI Analysis...");
      router.push(`/analysis?caseId=${createdCase.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create case.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">Create New Case</h1>
          <p className="mt-1 text-sm text-slate-600">
            Log purchase details and attach proof. Files are SHA-256 hashed before AI Analysis.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={fillSampleHeadphones}>
          Prefill Headphones ₹2,499 Case
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Could not create case</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Dispute & Purchase Details</CardTitle>
          <CardDescription>
            Only enter facts you can verify. Leave delivery date blank if unknown—AI will flag it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="product-name">Product Name *</Label>
                <Input
                  id="product-name"
                  placeholder="e.g. boAt Rockerz 550 Headphones"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="amount">Purchase Amount (INR ₹) *</Label>
                <Input
                  id="amount"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="2499"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="purchase-date">Purchase Date *</Label>
                <Input
                  id="purchase-date"
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="delivery-date">Delivery Date (Optional)</Label>
                <Input
                  id="delivery-date"
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="seller">Seller / Platform Name *</Label>
                <Input
                  id="seller"
                  placeholder="e.g. Flipkart / Amazon India"
                  value={seller}
                  onChange={(e) => setSeller(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="problem">Problem Description *</Label>
              <Textarea
                id="problem"
                rows={4}
                placeholder="Describe the defect, non-delivery, or unfair rejection accurately..."
                value={problem}
                onChange={(e) => setProblem(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="seller-response">Seller Response So Far (Optional)</Label>
                <Input
                  id="seller-response"
                  placeholder="e.g. Ticket closed without refund"
                  value={sellerResponse}
                  onChange={(e) => setSellerResponse(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="resolution">Requested Resolution (Optional)</Label>
                <Input
                  id="resolution"
                  placeholder="e.g. Full refund of Rs. 2,499"
                  value={requestedResolution}
                  onChange={(e) => setRequestedResolution(e.target.value)}
                />
              </div>
            </div>

            {/* Evidence Upload */}
            <div className="space-y-2">
              <Label htmlFor="evidence-upload">Upload Evidence (PDF, Images, Screenshots, Emails)</Label>
              <label
                htmlFor="evidence-upload"
                className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-6 text-center transition-colors hover:border-blue-400 hover:bg-blue-50/30"
              >
                <FileUp className="h-7 w-7 text-blue-600" />
                <p className="mt-2 text-sm font-medium text-slate-800">
                  Click to select invoices, defect photos, or .eml/.txt chats
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  SHA-256 hash computed automatically in your browser before upload
                </p>
                <input
                  id="evidence-upload"
                  type="file"
                  multiple
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.eml,.msg,.txt"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </label>

              {files.length > 0 && (
                <div className="mt-3 space-y-2">
                  {files.map((f, idx) => (
                    <div
                      key={`${f.name}-${idx}`}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span className="truncate font-medium text-slate-900">{f.name}</span>
                        <span className="shrink-0 text-xs text-slate-500">
                          ({formatBytes(f.size)})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFile(idx)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label="Remove file"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <span className="flex items-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="h-4 w-4 text-blue-600" />
                {statusStep || "Saved securely to Supabase + redirected to AI Analysis"}
              </span>
              <Button type="submit" variant="dark" size="lg" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Case & Analyze
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
