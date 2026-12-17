import { createClient } from "./supabase/client";

export const DEMO_HEADPHONES_CASE = {
  product_name: "boAt Rockerz 550 Wireless Headphones",
  amount: 2499,
  purchase_date: "2026-11-28",
  seller: "Flipkart / Appario Retail",
  problem:
    "Received package with a snapped left earcup hinge and non-working right driver. Outer delivery box had intact tape, showing the product was packed defective. Reported within 24 hours with unboxing photos.",
  delivery_date: "2026-12-02",
  damage_reported_date: "2026-12-03",
  seller_response:
    "Seller support closed Ticket #FK-9921 stating '7-day open-box check completed' despite clear timestamped unboxing proof.",
  requested_resolution: "Full refund of Rs. 2,499 to original UPI account within 7 business days.",
};

export async function seedSampleDatasetForUser(userId: string, userEmail: string) {
  const supabase = createClient();

  await supabase.from("users").upsert(
    { id: userId, email: userEmail },
    { onConflict: "id" }
  );

  const sampleCases = [
    {
      ...DEMO_HEADPHONES_CASE,
      user_id: userId,
      status: "awaiting_response",
    },
    {
      user_id: userId,
      product_name: "Mi 10000mAh Power Bank 3i",
      amount: 1299,
      purchase_date: "2026-11-10",
      seller: "Amazon India",
      problem: "Power bank stopped charging after 12 days; warranty portal rejected invoice.",
      delivery_date: "2026-11-13",
      damage_reported_date: "2026-11-26",
      seller_response: "Directed to brand service center.",
      requested_resolution: "Warranty replacement or refund of Rs. 1,299.",
      status: "escalated",
    },
    {
      user_id: userId,
      product_name: "Prestige Induction Cooktop PIC 20",
      amount: 2190,
      purchase_date: "2026-10-05",
      seller: "Croma Online",
      problem: "E0 coil error on first use; pickup delayed twice.",
      delivery_date: "2026-10-08",
      damage_reported_date: "2026-10-09",
      seller_response: "Refund approved after NCH 1915 grievance filing.",
      requested_resolution: "Full refund of Rs. 2,190.",
      status: "resolved",
    },
  ];

  const { data: insertedCases, error } = await supabase
    .from("cases")
    .insert(sampleCases)
    .select();

  if (error) {
    throw new Error(error.message);
  }

  if (insertedCases && insertedCases.length > 0) {
    const primary = insertedCases[0];
    await supabase.from("followups").insert([
      {
        case_id: primary.id,
        date: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
        channel: "Consumer Helpline",
        status: "Pending",
        notes: "Submit grievance on consumerhelpline.gov.in (1915) if seller grievance officer does not reply within 48 hours.",
      },
    ]);

    await supabase.from("audit_logs").insert({
      case_id: primary.id,
      user_id: userId,
      action: "SAMPLE_CASE_SEEDED",
      details: { product_name: primary.product_name, amount: primary.amount },
    });
  }

  return insertedCases || [];
}
