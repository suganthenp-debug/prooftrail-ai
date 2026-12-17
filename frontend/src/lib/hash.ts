export async function computeFileSha256(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function extractReadableText(file: File): Promise<string> {
  const lower = file.name.toLowerCase();
  const isTextLike =
    file.type.startsWith("text/") ||
    lower.endsWith(".txt") ||
    lower.endsWith(".eml") ||
    lower.endsWith(".csv") ||
    lower.endsWith(".json");

  if (!isTextLike) {
    return "";
  }

  try {
    const text = await file.text();
    return text.slice(0, 4000);
  } catch {
    return "";
  }
}
