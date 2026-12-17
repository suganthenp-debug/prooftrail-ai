import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type {
  AuditLogRecord,
  CaseRecord,
  ComplaintDraftRecord,
  EvidenceRecord,
  FollowupRecord,
} from "./types";
import { buildCaseTimeline } from "./api";
import { formatBytes, formatDate, formatDateTime } from "./utils";

function addHeader(doc: jsPDF, title: string, subtitle: string) {
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 28, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("ProofTrail AI", 14, 13);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(191, 219, 254);
  doc.text("Every problem has proof. Every proof deserves a solution.", 14, 20);

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(title, 14, 40);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text(subtitle, 14, 46);
}

export function downloadComplaintPdf(params: {
  productName: string;
  seller: string;
  amount: number;
  subject: string;
  body: string;
  draftType: string;
}) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  addHeader(
    doc,
    "Verified Consumer Resolution Draft",
    `Type: ${params.draftType.replace("_", " ").toUpperCase()} | Generated: ${new Date().toLocaleString("en-IN")}`
  );

  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, 52, 182, 22, 2, 2, "FD");

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(`Product: ${params.productName}`, 18, 59);
  doc.text(`Seller / Platform: ${params.seller}`, 18, 65);
  doc.text(`Amount: Rs. ${Number(params.amount).toLocaleString("en-IN")}`, 18, 71);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(`Subject: ${params.subject}`, 14, 84, { maxWidth: 182 });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(30, 41, 59);

  const lines = doc.splitTextToSize(params.body, 182);
  let y = 94;
  for (const line of lines) {
    if (y > 276) {
      doc.addPage();
      y = 20;
    }
    doc.text(line, 14, y);
    y += 5.5;
  }

  const fileSlug = params.productName.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32);
  doc.save(`prooftrail-${params.draftType}-${fileSlug || "draft"}.pdf`);
}

export function downloadEvidenceReportPdf(params: {
  caseRecord: CaseRecord;
  evidences: EvidenceRecord[];
  followups: FollowupRecord[];
  latestDraft?: ComplaintDraftRecord | null;
  auditLogs?: AuditLogRecord[];
}) {
  const { caseRecord, evidences, followups, latestDraft, auditLogs = [] } = params;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const timeline = buildCaseTimeline(caseRecord, evidences, followups);

  addHeader(
    doc,
    `Evidence & Case Dossier: ${caseRecord.product_name}`,
    `Case ID: ${caseRecord.id} | Generated: ${new Date().toLocaleString("en-IN")}`
  );

  // 1. Case Details Table
  autoTable(doc, {
    startY: 52,
    head: [["Case Attribute", "Verified Value"]],
    body: [
      ["Product Name", caseRecord.product_name],
      ["Purchase Amount", `Rs. ${Number(caseRecord.amount).toLocaleString("en-IN")}`],
      ["Purchase Date", formatDate(caseRecord.purchase_date)],
      ["Delivery Date", caseRecord.delivery_date ? formatDate(caseRecord.delivery_date) : "Not Provided"],
      ["Seller / Platform", caseRecord.seller],
      ["Current Status", caseRecord.status.replace("_", " ").toUpperCase()],
      ["Problem Description", caseRecord.problem],
      [
        "Seller Response",
        caseRecord.seller_response || caseRecord.ai_analysis?.seller_response || "Awaiting / Not Recorded",
      ],
      [
        "Requested Resolution",
        caseRecord.requested_resolution ||
          caseRecord.ai_analysis?.requested_resolution ||
          "Refund / Replacement",
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontSize: 9.5 },
    styles: { fontSize: 9, cellPadding: 3, overflow: "linebreak" },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 46 } },
  });

  // 2. Chronological Timeline
  const afterDetailsY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text("2. Chronological Evidence Timeline", 14, afterDetailsY);

  autoTable(doc, {
    startY: afterDetailsY + 3,
    head: [["#", "Milestone", "Date", "Status", "Evidence Linked"]],
    body: timeline.map((step) => [
      String(step.stepNumber),
      step.title,
      step.date ? formatDate(step.date) : "Missing",
      step.status,
      step.linkedEvidences.length > 0
        ? step.linkedEvidences.map((e) => e.file_name).join(", ")
        : "None linked",
    ]),
    theme: "striped",
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
  });

  // 3. Evidence Vault with SHA-256 Hashes
  const afterTimelineY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("3. Evidence Vault & SHA-256 Integrity Hashes", 14, afterTimelineY);

  autoTable(doc, {
    startY: afterTimelineY + 3,
    head: [["File Name", "Type", "Size", "Uploaded At", "SHA-256 Hash"]],
    body:
      evidences.length > 0
        ? evidences.map((ev) => [
            ev.file_name,
            ev.file_type,
            formatBytes(ev.file_size),
            formatDateTime(ev.uploaded_at),
            ev.file_hash,
          ])
        : [["No files uploaded yet", "-", "-", "-", "-"]],
    theme: "grid",
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontSize: 8.5 },
    styles: { fontSize: 7.5, cellPadding: 2.5, overflow: "linebreak" },
    columnStyles: { 4: { cellWidth: 55, font: "courier" } },
  });

  // 4. AI Analysis & Escalation Intelligence
  let cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  if (cursorY > 245) {
    doc.addPage();
    cursorY = 20;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("4. AI Analysis & Escalation Intelligence", 14, cursorY);
  cursorY += 4;

  if (caseRecord.ai_analysis) {
    const a = caseRecord.ai_analysis;
    autoTable(doc, {
      startY: cursorY,
      head: [["Analysis Field", "AI Finding"]],
      body: [
        ["Verified Problem", a.problem],
        ["Seller Response", a.seller_response],
        ["Requested Resolution", a.requested_resolution],
        [
          "Missing Evidence",
          a.missing_evidence.length > 0 ? a.missing_evidence.join("; ") : "None detected",
        ],
        [
          "Recommended Escalation",
          `${a.escalation_recommendation.channel} — ${a.escalation_recommendation.reason}`,
        ],
        ["Next Action", a.escalation_recommendation.next_step],
      ],
      theme: "grid",
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 9 },
      styles: { fontSize: 8.5, cellPadding: 2.5 },
      columnStyles: { 0: { fontStyle: "bold", cellWidth: 46 } },
    });
    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  } else {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.text("AI Analysis has not been executed for this case yet.", 14, cursorY + 4);
    cursorY += 12;
  }

  // 5. Latest Complaint Draft
  if (cursorY > 235) {
    doc.addPage();
    cursorY = 20;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("5. Latest Complaint Draft", 14, cursorY);
  cursorY += 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  if (latestDraft) {
    doc.setFont("helvetica", "bold");
    doc.text(`Subject: ${latestDraft.subject}`, 14, cursorY, { maxWidth: 182 });
    cursorY += 6;
    doc.setFont("helvetica", "normal");
    const draftLines = doc.splitTextToSize(latestDraft.content, 182);
    for (const line of draftLines) {
      if (cursorY > 276) {
        doc.addPage();
        cursorY = 20;
      }
      doc.text(line, 14, cursorY);
      cursorY += 4.8;
    }
  } else {
    doc.text("No complaint draft generated yet.", 14, cursorY);
    cursorY += 8;
  }

  // 6. Audit Trail Summary (if present)
  if (auditLogs.length > 0) {
    cursorY += 4;
    if (cursorY > 245) {
      doc.addPage();
      cursorY = 20;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("6. Integrity Audit Trail", 14, cursorY);
    autoTable(doc, {
      startY: cursorY + 3,
      head: [["Timestamp", "Event"]],
      body: auditLogs.slice(0, 12).map((log) => [formatDateTime(log.created_at), log.action]),
      theme: "striped",
      headStyles: { fillColor: [71, 85, 105], textColor: 255, fontSize: 8.5 },
      styles: { fontSize: 8, cellPadding: 2 },
    });
  }

  const slug = caseRecord.product_name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 28);
  doc.save(`prooftrail-evidence-report-${slug || caseRecord.id.slice(0, 8)}.pdf`);
}
