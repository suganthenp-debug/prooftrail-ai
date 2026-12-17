"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  FileText,
  FolderLock,
  GitBranch,
  Languages,
  Scale,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  AlertCircle,
  Lock,
} from "lucide-react";
import { LandingNav } from "@/components/layout/LandingNav";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const FEATURES = [
  {
    icon: FolderLock,
    title: "Multi-Source Evidence Intelligence",
    desc: "Upload PDFs, invoices, unboxing photos, delivery screenshots, and seller emails. ProofTrail structures your facts automatically.",
  },
  {
    icon: GitBranch,
    title: "AI Evidence Timeline",
    desc: "Turns scattered dates and files into a clean 4-stage chronological timeline from Purchase Made to Complaint Preparation.",
  },
  {
    icon: AlertCircle,
    title: "Missing-Proof Detector",
    desc: "Never invents facts. If delivery date, invoice, or seller chat proof is missing, ProofTrail flags it and asks you directly.",
  },
  {
    icon: FileText,
    title: "AI Resolution Writer",
    desc: "Drafts formal Complaint Emails, Refund Requests, and Follow-up Messages grounded strictly in your verified evidence.",
  },
  {
    icon: Scale,
    title: "Escalation Intelligence",
    desc: "Recommends the right next step—Seller Grievance Officer, National Consumer Helpline (1915), or Consumer Forum—with clear reasoning.",
  },
  {
    icon: Languages,
    title: "Multilingual AI Assistant",
    desc: "Chat in English, Tamil, or Tanglish with a Tamil Nadu Consumer Protection Expert. Full token & INR cost transparency per reply.",
  },
  {
    icon: Lock,
    title: "SHA-256 Evidence Integrity & Audit Trail",
    desc: "Every uploaded file receives a cryptographic SHA-256 hash and timestamp, plus a permanent audit log of edits and drafts.",
  },
  {
    icon: FileCheck2,
    title: "One-Click Evidence Report PDF",
    desc: "Export a complete dispute dossier PDF with case details, timeline, SHA-256 hash registry, AI analysis, and complaint draft.",
  },
];

const EXAMPLE_STEPS = [
  {
    step: "Step 01",
    title: "Purchase Made",
    date: "28 Nov 2026",
    proof: "invoice_boat_2499.pdf · SHA-256 verified",
    detail: "Purchased boAt Rockerz 550 Wireless Headphones for Rs. 2,499 via Flipkart / Appario Retail.",
  },
  {
    step: "Step 02",
    title: "Product Delivered",
    date: "02 Dec 2026",
    proof: "delivery_pod_screenshot.png · SHA-256 verified",
    detail: "Package delivered with intact outer seal. Delivery timestamp logged automatically in timeline.",
  },
  {
    step: "Step 03",
    title: "Damage Reported",
    date: "03 Dec 2026",
    proof: "broken_hinge_photo.jpg + seller_chat.eml",
    detail: "Reported snapped left earcup & dead right driver within 24 hrs. Seller closed ticket without resolution.",
  },
  {
    step: "Step 04",
    title: "Complaint Preparation",
    date: "04 Dec 2026",
    proof: "AI Analysis + Escalation Draft + PDF Report",
    detail: "AI verified all facts, flagged zero missing proof, and drafted a formal Rs. 2,499 refund escalation to Grievance Officer & NCH 1915.",
  },
];

const FAQS = [
  {
    q: "Does ProofTrail AI fabricate dates or order numbers when drafting complaints?",
    a: "No. ProofTrail AI has strict anti-hallucination rules. If a delivery date, invoice, or seller chat screenshot is missing, the Missing-Proof Detector warns you and asks for the proof instead of guessing.",
  },
  {
    q: "Why does ProofTrail compute a SHA-256 hash for every uploaded file?",
    a: "A SHA-256 hash creates a tamper-evident digital fingerprint at the moment of upload. Combined with upload timestamps and audit logs, it proves your invoices and defect photos were not altered later.",
  },
  {
    q: "Can I use ProofTrail AI in Tamil or Tanglish?",
    a: "Yes. You can set your preferred language to English, Tamil, or Tanglish in Settings or directly in the AI Assistant using Custom Instructions.",
  },
  {
    q: "What escalation channels are supported for Indian consumers?",
    a: "ProofTrail guides escalations across three verified tiers: Seller / Platform Grievance Officer, National Consumer Helpline (NCH 1915), and Consumer Disputes Redressal Commission (e-Daakhil Consumer Forum).",
  },
  {
    q: "Are my files and chat history stored securely?",
    a: "Yes. All cases, messages, and evidence metadata are protected by Supabase Row-Level Security (RLS) so only your authenticated account can access them, with files stored in private Supabase Storage.",
  },
];

export default function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <LandingNav />

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-white">
        <div className="saas-grid-bg absolute inset-0 opacity-40" />
        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <Badge className="mb-6 px-3.5 py-1 text-xs font-semibold">
              Consumer Protection & Evidence Intelligence Platform
            </Badge>
            <h1 className="text-4xl font-bold tracking-tight text-zinc-950 sm:text-6xl">
              Turn messy receipts & chats into{" "}
              <span className="text-blue-600">airtight consumer proof.</span>
            </h1>
            <p className="mt-5 text-lg font-medium text-slate-800 sm:text-xl">
              &ldquo;Every problem has proof. Every proof deserves a solution.&rdquo;
            </p>
            <p className="mt-3 text-base leading-relaxed text-slate-600 sm:text-lg">
              ProofTrail AI hashes your evidence with SHA-256, builds your chronological dispute
              timeline, flags missing proof before you file, and drafts verified complaints in
              English, Tamil, or Tanglish.
            </p>

            <div className="mt-9 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
              <Button size="lg" variant="dark" asChild className="w-full sm:w-auto px-7">
                <Link href="/cases/new">
                  Start New Case
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild className="w-full sm:w-auto px-7">
                <Link href="/demo">
                  <Sparkles className="h-4 w-4 text-blue-600" />
                  Try Demo
                </Link>
              </Button>
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-xs font-medium text-slate-500">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-blue-600" />
                SHA-256 File Integrity
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-blue-600" />
                Zero Hallucinated Facts
              </span>
              <span className="flex items-center gap-1.5">
                <Languages className="h-4 w-4 text-blue-600" />
                English · Tamil · Tanglish
              </span>
            </div>
          </div>

          {/* Hero Preview Strip */}
          <div className="mx-auto mt-14 max-w-5xl rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-200/50 sm:p-6">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { label: "Total Cases", val: "08", sub: "Active & historical" },
                { label: "Awaiting Response", val: "03", sub: "Seller / NCH 1915" },
                { label: "Documents Organised", val: "24", sub: "SHA-256 hashed" },
                { label: "Resolved Cases", val: "05", sub: "Refunds & replacements" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4"
                >
                  <p className="text-xs font-medium text-slate-500">{stat.label}</p>
                  <p className="mt-1.5 font-mono text-2xl font-bold text-zinc-950">{stat.val}</p>
                  <p className="mt-1 text-[11px] text-slate-500">{stat.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* How It Works - 3 Steps */}
      <section id="how-it-works" className="border-b border-slate-200/80 bg-slate-50/60 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="outline" className="mb-3">
              How it works
            </Badge>
            <h2 className="text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">
              From damaged delivery to consumer resolution in 3 steps
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              {
                num: "01",
                icon: UploadCloud,
                title: "Upload & Hash Your Proof",
                desc: "Log product, amount, seller, and upload invoices, screenshots, or emails. Every file is SHA-256 hashed in your Evidence Vault.",
              },
              {
                num: "02",
                icon: Sparkles,
                title: "AI Analysis & Missing-Proof Check",
                desc: "Gemini AI structures the dispute facts, builds your 4-step chronological timeline, and flags any missing delivery date or chat proof.",
              },
              {
                num: "03",
                icon: FileCheck2,
                title: "Draft, Escalate & Export PDF",
                desc: "Generate verified Complaint Emails, Refund Requests, and Follow-ups, track deadlines, and download a court-ready Evidence Report PDF.",
              },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <Card key={step.num} className="relative overflow-hidden">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-400">
                        STEP {step.num}
                      </span>
                    </div>
                    <CardTitle className="pt-4">{step.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-slate-600">{step.desc}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="border-b border-slate-200/80 bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="outline" className="mb-3">
              Core Capabilities
            </Badge>
            <h2 className="text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">
              Built for real consumer disputes, not generic chat
            </h2>
            <p className="mt-3 text-slate-600">
              Every module enforces factual verification, cryptographic evidence integrity, and
              clear escalation paths.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <Card key={feat.title} className="transition-shadow hover:shadow-md">
                  <CardHeader>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-950 text-white">
                      <Icon className="h-5 w-5" />
                    </div>
                    <CardTitle className="pt-3 text-base">{feat.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-slate-600">{feat.desc}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Real Example Section - Headphones Rs. 2499 */}
      <section id="example" className="border-b border-slate-200/80 bg-slate-50/70 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <Badge className="mb-3">Real Case Walkthrough</Badge>
              <h2 className="text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">
                Headphones ₹2,499 Damaged Delivery Case
              </h2>
              <p className="mt-2 max-w-2xl text-slate-600">
                See how ProofTrail AI turns a rejected return ticket into an airtight 4-step
                evidence trail ready for Seller Grievance Escalation & Consumer Helpline 1915.
              </p>
            </div>
            <Button variant="default" asChild>
              <Link href="/demo">
                Run Live AI Demo on This Case
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {EXAMPLE_STEPS.map((item) => (
              <Card key={item.step} className="flex flex-col justify-between">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <Badge variant="dark">{item.step}</Badge>
                    <span className="font-mono text-xs text-slate-500">{item.date}</span>
                  </div>
                  <CardTitle className="pt-3 text-base">{item.title}</CardTitle>
                  <CardDescription className="font-mono text-[11px] text-blue-700">
                    {item.proof}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-slate-600">{item.detail}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="border-b border-slate-200/80 bg-white py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <Badge variant="outline" className="mb-3">
              Simple Pricing
            </Badge>
            <h2 className="text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">
              Start free. Upgrade when you scale disputes.
            </h2>
          </div>

          <div className="mt-12 grid gap-8 md:grid-cols-2">
            <Card className="flex flex-col justify-between">
              <CardHeader>
                <CardTitle>Free</CardTitle>
                <CardDescription>For individual consumers resolving a dispute</CardDescription>
                <div className="pt-4">
                  <span className="text-4xl font-bold text-zinc-950">₹0</span>
                  <span className="text-sm text-slate-500"> / forever</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-600">
                {[
                  "Up to 3 active consumer cases",
                  "SHA-256 Evidence Vault (up to 25 MB)",
                  "4-step Auto Case Timeline",
                  "AI Missing-Proof Detector",
                  "Complaint Email & Refund Drafts",
                  "Evidence Report PDF Export",
                ].map((item) => (
                  <div key={item} className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-600" />
                    <span>{item}</span>
                  </div>
                ))}
                <div className="pt-6">
                  <Button variant="outline" className="w-full" asChild>
                    <Link href="/auth">Get Started Free</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="flex flex-col justify-between border-blue-600 shadow-lg shadow-blue-600/10">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Pro</CardTitle>
                  <Badge>Most Popular</Badge>
                </div>
                <CardDescription>
                  For frequent shoppers, consumer advocates & legal clinics
                </CardDescription>
                <div className="pt-4">
                  <span className="text-4xl font-bold text-zinc-950">₹299</span>
                  <span className="text-sm text-slate-500"> / month</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-600">
                {[
                  "Unlimited consumer cases & follow-ups",
                  "Unlimited SHA-256 Evidence Vault storage",
                  "Priority Gemini AI Expert (English, Tamil, Tanglish)",
                  "Full Audit Trail & Draft Version History",
                  "NCH 1915 & Consumer Forum Escalation Playbooks",
                  "Detailed Token & INR Cost Analytics",
                ].map((item) => (
                  <div key={item} className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-600" />
                    <span>{item}</span>
                  </div>
                ))}
                <div className="pt-6">
                  <Button variant="default" className="w-full" asChild>
                    <Link href="/auth">Start Pro Trial</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="border-b border-slate-200/80 bg-slate-50/60 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <Badge variant="outline" className="mb-3">
              Trusted by Consumers
            </Badge>
            <h2 className="text-3xl font-bold tracking-tight text-zinc-950">
              Real clarity when sellers stop replying
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                quote:
                  "My ₹2,499 headphones arrived broken and the seller kept closing my ticket. ProofTrail caught that I hadn't uploaded the delivery screenshot, organized the SHA-256 PDF report, and I got my full refund in 4 days.",
                name: "Karthik Subramanian",
                role: "Chennai · Consumer Case Resolved",
              },
              {
                quote:
                  "Being able to ask questions in Tanglish and immediately get a structured English complaint citing Consumer Protection Act 2019 saved me hours of stress.",
                name: "Priya Dharshini",
                role: "Coimbatore · Verified User",
              },
              {
                quote:
                  "The Evidence Vault + Timeline + Escalation Tracker turns consumer grievances into clean, audit-ready documentation for NCH 1915 and e-Daakhil.",
                name: "Aravindhan R.",
                role: "Madurai · Consumer Rights Volunteer",
              },
            ].map((t) => (
              <Card key={t.name}>
                <CardContent className="pt-6">
                  <p className="text-sm leading-relaxed text-slate-700">&ldquo;{t.quote}&rdquo;</p>
                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <p className="text-sm font-semibold text-zinc-950">{t.name}</p>
                    <p className="text-xs text-slate-500">{t.role}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-b border-slate-200/80 bg-white py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <Badge variant="outline" className="mb-3">
              FAQ
            </Badge>
            <h2 className="text-3xl font-bold tracking-tight text-zinc-950">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="mt-10 space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl border border-slate-200 bg-white transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between px-6 py-4 text-left"
                  >
                    <span className="text-sm font-semibold text-zinc-950 sm:text-base">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-slate-100 px-6 py-4 text-sm leading-relaxed text-slate-600">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-zinc-950 py-12 text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 px-4 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div>
            <div className="flex items-center gap-2.5 text-white">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <span className="text-base font-bold">ProofTrail AI</span>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              Every problem has proof. Every proof deserves a solution.
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-xs">
            <Link href="/demo" className="hover:text-white">
              Live Demo
            </Link>
            <Link href="/auth" className="hover:text-white">
              Sign In
            </Link>
            <Link href="/cases/new" className="hover:text-white">
              Start New Case
            </Link>
            <Link href="/#pricing" className="hover:text-white">
              Pricing
            </Link>
            <Link href="/#faq" className="hover:text-white">
              FAQ
            </Link>
          </div>
          <p className="text-xs text-slate-500">
            © {new Date().getFullYear()} ProofTrail AI. Built for Consumer Protection.
          </p>
        </div>
      </footer>
    </div>
  );
}
