export type InvoiceStatus = "paid" | "partial" | "unpaid" | "overdue" | "cancelled" | "open";
export type PayMethod = "cash" | "wave" | "orange_money" | "bank" | "other";

export const STATUS_LABEL: Record<InvoiceStatus, string> = {
  paid: "Payée",
  partial: "Partiellement payée",
  unpaid: "Non payée",
  overdue: "En retard",
  cancelled: "Annulée",
  open: "En cours",
};
export const METHOD_LABEL: Record<PayMethod, string> = {
  cash: "Espèces",
  wave: "Wave",
  orange_money: "Orange Money",
  bank: "Virement bancaire",
  other: "Autre",
};

export const METHOD_LOGO: Record<PayMethod, string> = {
  cash: "/logos/cash.jpg",
  wave: "/logos/wave.jpg",
  orange_money: "/logos/om.png",
  bank: "/logos/bank.jpg",
  other: "/logos/autre.jpg",
};

export type InvoiceRow = {
  id: string;
  number: string;
  client_id: string | null;
  client_name: string;
  client_phone: string | null;
  client_address: string | null;
  issue_date: string;
  due_date: string | null;
  note: string | null;
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  balance: number;
  status: InvoiceStatus;
  share_token: string;
  is_open: boolean;
  period_start: string | null;
};
export type ItemRow = { id: string; name: string; unit_price: number; qty: number; line_total: number; entry_date: string | null };
export type PaymentRow = {
  id: string;
  amount: number;
  method: PayMethod;
  paid_on: string;
  reference: string | null;
  note: string | null;
  receipt_number: string;
};
export type ShopRow = {
  id: string;
  name: string;
  owner_name: string;
  phone: string;
  email: string | null;
  address: string | null;
  logo: string | null;
  invoice_prefix: string;
  next_invoice_seq: number;
  next_receipt_seq: number;
  due_days: number;
  default_note: string;
  trial_ends_at: Date;
  paid_until: Date | null;
  suspended_at: Date | null;
  suspended_note: string | null;
  brand_color: string;
};
export type ClientRow = { id: string; name: string; phone: string | null; address: string | null };
export type ProductRow = { id: string; name: string; price: number; has_image: boolean; image_v: number };

export type ActionState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  message?: string;
  redirectTo?: string;
  values?: Record<string, string>;
};
