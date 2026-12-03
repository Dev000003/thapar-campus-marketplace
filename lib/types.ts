export type Hostel = {
  code: string;
  name: string;
  residence_group: string;
  former_name: string;
};
export type Category = { slug: string; name: string; position: number };
export type Student = {
  id: string;
  public_id: number;
  full_name: string;
  hostel_code: string;
  is_demo: boolean;
};
export type Account = Student & { college_id: string; email: string };
export type ListingInput = {
  id: string;
  title: string;
  description: string;
  category_slug: string;
  kind: "sale" | "exchange";
  condition: "Like new" | "Good" | "Fair";
  price_inr: number | null;
  exchange_for: string | null;
  cover_path: string | null;
};
export type Listing = ListingInput & {
  seller_id: string;
  revision: number;
  status: "available" | "reserved" | "sold" | "exchanged";
  is_demo: boolean;
  created_at: string;
};
export type RequestInput = {
  id: string;
  title: string;
  category_slug: string;
  description: string;
  budget_inr: number | null;
};
export type CampusRequest = RequestInput & {
  requester_id: string;
  revision: number;
  status: "open" | "fulfilled";
  is_demo: boolean;
  created_at: string;
};
export type Conversation = {
  id: string;
  started_by: string;
  archived_title: string | null;
  listing_id: string | null;
  request_id: string | null;
  created_at: string;
};
export type Member = { conversation_id: string; student_id: string };
export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
};
export type Snapshot = {
  account: Account | null;
  hostels: Hostel[];
  categories: Category[];
  students: Student[];
  listings: Listing[];
  requests: CampusRequest[];
  conversations: Conversation[];
  members: Member[];
};
export const empty: Snapshot = {
  account: null,
  hostels: [],
  categories: [],
  students: [],
  listings: [],
  requests: [],
  conversations: [],
  members: [],
};
export const rupees = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
export const asking = (l: Listing) =>
  l.kind === "sale" ? rupees(l.price_inr!) : "Exchange";
export const stateLabel = (l: Listing) =>
  ({
    available: "Available",
    reserved: "Reserved",
    sold: "Sold",
    exchanged: "Exchanged",
  })[l.status];
export function relativeTime(iso: string) {
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - Date.parse(iso)) / 60000),
  );
  if (minutes < 1) return "Just now";
  if (minutes < 60) return minutes + "m ago";
  if (minutes < 1440) return Math.floor(minutes / 60) + "h ago";
  return Math.floor(minutes / 1440) + "d ago";
}
