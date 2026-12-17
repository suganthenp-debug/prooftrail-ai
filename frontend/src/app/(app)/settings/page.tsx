"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Save, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { seedSampleDatasetForUser } from "@/lib/demo-data";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { LanguageOption, PrivacySettings } from "@/lib/types";

export default function SettingsPage() {
  const [userId, setUserId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [initialEmail, setInitialEmail] = useState("");
  const [language, setLanguage] = useState<LanguageOption>("English");
  const [customInstructions, setCustomInstructions] = useState("");
  const [privacy, setPrivacy] = useState<PrivacySettings>({
    redact_pii: false,
    retain_chat_history: true,
    audit_notifications: true,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const configured = isSupabaseConfigured();

  const loadSettings = useCallback(async () => {
    if (!configured) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    const { data: authData } = await supabase.auth.getUser();
    if (!authData.user) {
      setLoading(false);
      return;
    }

    setUserId(authData.user.id);
    const authEmail = authData.user.email || "";
    setEmail(authEmail);
    setInitialEmail(authEmail);

    const { data: profile } = await supabase
      .from("users")
      .select("*")
      .eq("id", authData.user.id)
      .maybeSingle();

    if (profile) {
      setName(profile.name || "");
      if (profile.email) setEmail(profile.email);
      if (profile.language) setLanguage(profile.language as LanguageOption);
      setCustomInstructions(profile.custom_instructions || "");
      if (profile.privacy_settings) {
        setPrivacy({
          redact_pii: Boolean(profile.privacy_settings.redact_pii),
          retain_chat_history: profile.privacy_settings.retain_chat_history ?? true,
          audit_notifications: profile.privacy_settings.audit_notifications ?? true,
        });
      }
    }
    setLoading(false);
  }, [configured]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;

    setSaving(true);
    setError("");
    setMessage("");
    try {
      const supabase = createClient();

      const { error: upsertErr } = await supabase.from("users").upsert(
        {
          id: userId,
          name: name.trim(),
          email: email.trim(),
          language,
          custom_instructions: customInstructions.trim(),
          privacy_settings: privacy,
        },
        { onConflict: "id" }
      );
      if (upsertErr) throw new Error(upsertErr.message);

      let emailNotice = "";
      if (email.trim() && email.trim() !== initialEmail) {
        const { error: authErr } = await supabase.auth.updateUser({
          email: email.trim(),
          data: { name: name.trim() },
        });
        if (authErr) throw new Error(authErr.message);
        emailNotice = " Confirmation email sent for your new address.";
      } else {
        await supabase.auth.updateUser({ data: { name: name.trim() } });
      }

      setMessage(`Settings saved to Supabase.${emailNotice}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSeedSample() {
    if (!userId) return;
    setSeeding(true);
    setError("");
    setMessage("");
    try {
      await seedSampleDatasetForUser(userId, email);
      setMessage("Sample consumer cases (including Headphones ₹2,499) added to your account.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to seed sample cases.");
    } finally {
      setSeeding(false);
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
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-950">Settings</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your profile, multilingual AI preferences, custom instructions, and privacy controls.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Save Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {message && (
        <Alert variant="success">
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>Success</AlertTitle>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Profile & Language</CardTitle>
            <CardDescription>Personalize your account and AI response language</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="settings-name">Profile Name</Label>
                <Input
                  id="settings-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="settings-email">Email Address</Label>
                <Input
                  id="settings-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Preferred AI Language</Label>
              <Select
                value={language}
                onValueChange={(v) => setLanguage(v as LanguageOption)}
              >
                <SelectTrigger className="sm:w-72">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="English">English</SelectItem>
                  <SelectItem value="Tamil">Tamil (தமிழ்)</SelectItem>
                  <SelectItem value="Tanglish">Tanglish (Tamil + English)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="settings-instructions">Custom AI Instructions</Label>
              <Textarea
                id="settings-instructions"
                rows={4}
                placeholder='e.g. "Reply only in Tamil", "Always mention Consumer Protection Act 2019 Section 2(9)", or "Keep complaint drafts concise."'
                value={customInstructions}
                onChange={(e) => setCustomInstructions(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-blue-600" />
              Privacy & Audit Trail Settings
            </CardTitle>
            <CardDescription>Control how ProofTrail handles sensitive evidence</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-3.5">
              <div>
                <p className="text-sm font-medium text-zinc-950">Redact Personal Identifiers</p>
                <p className="text-xs text-slate-500">
                  Mask phone numbers & home addresses before sending text to AI prompts
                </p>
              </div>
              <Switch
                checked={privacy.redact_pii}
                onCheckedChange={(checked) =>
                  setPrivacy((prev) => ({ ...prev, redact_pii: checked }))
                }
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-3.5">
              <div>
                <p className="text-sm font-medium text-zinc-950">Retain Persistent Chat History</p>
                <p className="text-xs text-slate-500">
                  Save AI Assistant conversations per case in Supabase PostgreSQL
                </p>
              </div>
              <Switch
                checked={privacy.retain_chat_history}
                onCheckedChange={(checked) =>
                  setPrivacy((prev) => ({ ...prev, retain_chat_history: checked }))
                }
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-3.5">
              <div>
                <p className="text-sm font-medium text-zinc-950">Evidence Integrity Audit Trail</p>
                <p className="text-xs text-slate-500">
                  Log timestamps for uploads, deletions, AI analyses, and draft edits
                </p>
              </div>
              <Switch
                checked={privacy.audit_notifications}
                onCheckedChange={(checked) =>
                  setPrivacy((prev) => ({ ...prev, audit_notifications: checked }))
                }
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={handleSeedSample}
            disabled={seeding || !userId}
          >
            {seeding ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4 text-blue-600" />
            )}
            Load Sample Cases (Headphones ₹2,499)
          </Button>

          <Button type="submit" variant="dark" size="lg" disabled={saving || !userId}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Settings
          </Button>
        </div>
      </form>
    </div>
  );
}
