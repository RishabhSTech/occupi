/** What the super admin panel shows. Plan and usage only: never guests, reservations or messages. */

export type PlanState = "PAYING" | "FREE_MONTH" | "FREE_ENDED" | "FREE_ACCESS" | "GRACE" | "LAPSED" | "NOT_PAYING";

export type SetupStep = "home" | "photo" | "price" | "live" | "inbox" | "calendar";

export type Business = {
  id: string;
  slug: string;
  name: string;
  suspended: boolean;
  createdAt: string;
  ownerName: string;
  ownerEmail: string;
  phone: string;
  founding: boolean;
  gstAddon: boolean;
  plan: PlanState;
  paidUntil: string | null;
  paidProperties: number;
  homes: number;
  live: number;
  members: number;
  emailsThisMonth: number;
  inbox: "none" | "ok" | "error";
  calendars: number;
  calendarsFailing: number;
  emailsToCheck: number;
  referredBy: string | null;
  referralCredited: boolean;
  /** Set while a "please take my payment" request has not been answered. */
  request: { at: string; note: string } | null;
  setup: Record<SetupStep, boolean>;
};

export type PlatformInvoice = {
  id: string;
  number: string;
  businessId: string;
  businessName: string;
  buyerGstin: string;
  buyerState: string;
  issuedAt: string;
  financialYear: string;
  reference: string;
  basePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalPaise: number;
};

export type Activity = {
  id: string;
  at: string;
  businessId: string;
  businessName: string;
  actor: string;
  action: string;
  detail: Record<string, unknown>;
};

export type SystemCheck = { id: string; label: string; ok: boolean; without: string; settings: string };

export type Snapshot = {
  /** True when everything here is made up. */
  sample: boolean;
  takenAt: string;
  businesses: Business[];
  invoices: PlatformInvoice[];
  activity: Activity[];
  checks: SystemCheck[];
  admins: string[];
  foundingTaken: number;
};
