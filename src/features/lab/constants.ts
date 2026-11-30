/** Shared by the pages, the actions and the MCP tools. Pure. */
export const LAB_STATUSES = ["idea", "research", "sourcing", "creative", "testing", "winner", "dropped"] as const;
export type LabStatus = (typeof LAB_STATUSES)[number];
export const STATUS_META: Record<LabStatus, { label: string; color: string }> = {
  idea: { label: "Idea", color: "#64748b" },
  research: { label: "Research", color: "#2563eb" },
  sourcing: { label: "Sourcing", color: "#7c3aed" },
  creative: { label: "Creative", color: "#db2777" },
  testing: { label: "Testing", color: "#d97706" },
  winner: { label: "Winner", color: "#16a34a" },
  dropped: { label: "Dropped", color: "#dc2626" },
};
export const PRIORITIES = [{ value: 1, label: "High", color: "#dc2626" }, { value: 2, label: "Normal", color: "#d97706" }, { value: 3, label: "Low", color: "#64748b" }] as const;
export const LINK_TYPES = ["competitor", "supplier", "ad_library", "landing", "inspiration", "other"] as const;
export const LINK_LABEL: Record<(typeof LINK_TYPES)[number], string> = { competitor: "Competitor", supplier: "Supplier", ad_library: "Ad library", landing: "Landing page", inspiration: "Inspiration", other: "Other" };
export const LANGUAGES = ["darija", "ar", "fr", "en"] as const;
export const LANGUAGE_LABEL: Record<(typeof LANGUAGES)[number], string> = { darija: "Darija", ar: "Arabic", fr: "French", en: "English" };
export const PLATFORMS = ["facebook", "instagram", "tiktok", "snapchat", "google", "youtube", "other"] as const;
export const CREATIVE_STATUSES = ["draft", "ready", "running", "paused", "winner", "loser"] as const;
export const CREATIVE_STATUS_COLOR: Record<(typeof CREATIVE_STATUSES)[number], string> = { draft: "#64748b", ready: "#2563eb", running: "#0d9488", paused: "#d97706", winner: "#16a34a", loser: "#dc2626" };

export const NOTE_TYPES = ["research", "competitor", "supplier", "creative", "learning", "decision"] as const;
export type NoteType = (typeof NOTE_TYPES)[number];
export const NOTE_META: Record<NoteType, { label: string; color: string }> = {
  research: { label: "Research", color: "#2563eb" },
  competitor: { label: "Competitor", color: "#dc2626" },
  supplier: { label: "Supplier", color: "#7c3aed" },
  creative: { label: "Creative idea", color: "#db2777" },
  learning: { label: "Test learning", color: "#d97706" },
  decision: { label: "Decision", color: "#16a34a" },
};
export const AD_STATUSES = ["active", "inactive", "unknown"] as const;
export const AD_STATUS_COLOR: Record<(typeof AD_STATUSES)[number], string> = { active: "#16a34a", inactive: "#64748b", unknown: "#d97706" };

export const DEFAULT_CHECKLIST = [
  "Check competitors and the ad library",
  "Confirm supplier, unit price and stock",
  "Fill in the economics and check the breakeven",
  "Order a sample and check quality",
  "Create the product page",
  "Prepare at least 3 creatives",
  "Write ad copy (Darija / French / Arabic)",
  "Set up pixel and tracking",
  "Place a test order from a phone",
  "Brief the person who confirms orders",
  "Launch the test with a fixed budget",
  "Review after 48–72 h: kill, keep or scale",
];

export const VIDEO_MAX = 25 * 1024 * 1024;
