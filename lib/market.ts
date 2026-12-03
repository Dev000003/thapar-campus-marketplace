import { validatePhoto } from "./photo-validation.mjs";
export { validatePhoto } from "./photo-validation.mjs";
import { createClient } from "@supabase/supabase-js";
import type {
  Snapshot,
  ListingInput,
  RequestInput,
  Message,
  Listing,
} from "./types";
import { empty } from "./types";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const classroom = !url && !key;
const configError = Boolean(url) !== Boolean(key);
export const supabase = url && key ? createClient(url, key) : null;
const bucket = "listing-photos";
export const demoExitKey = "campusx:paused-demo";

async function local<T>(
  op: string,
  body: Record<string, unknown> = {},
): Promise<T> {
  const res = await fetch("/api/classroom", {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op, ...body }),
  });
  const json = await res.json();
  if (!res.ok) throw Error(json.error || "The classroom request failed.");
  return json.data;
}
function result<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw Error(r.error.message);
  return r.data;
}
async function allRows(
  table: string,
  select = "*",
  order = "id",
  ascending = true,
  filter?: [string, string],
  secondary?: string,
) {
  const rows = [];
  for (let from = 0; ; from += 500) {
    let query = supabase!
      .from(table)
      .select(select)
      .order(order, { ascending });
    if (secondary) query = query.order(secondary);
    if (filter) query = query.eq(...filter);
    const page = result(await query.range(from, from + 499)) || [];
    rows.push(...page);
    if (page.length < 500) break;
  }
  return rows;
}
export async function snapshot(): Promise<Snapshot> {
  if (configError)
    throw Error("Set both Supabase values in .env.local and restart Next.js.");
  if (classroom) {
    const data = await local<Snapshot>("snapshot");
    if (data.account && localStorage.getItem(demoExitKey) === data.account.id)
      return { ...empty, hostels: data.hostels, categories: data.categories };
    return data;
  }
  const [session, hostels, categories] = await Promise.all([
    supabase!.auth.getSession(),
    allRows("hostels", "*", "name"),
    allRows("categories", "*", "position"),
  ]);
  if (session.error) throw session.error;
  const base = { ...empty, hostels, categories } as unknown as Snapshot;
  const current = session.data.session;
  if (!current || (current.user.is_anonymous && localStorage.getItem(demoExitKey) === current.user.id))
    return base;
  const account = (result(await supabase!.rpc("my_account")) || [])[0];
  if (!account) return base;
  const [publicId, students, listings, requests, conversations, members] =
    await Promise.all([
      supabase!.rpc("my_campus_user_id").then(result),
      allRows("students", "id,full_name,hostel_code,is_demo"),
      allRows("listings", "*", "created_at", false, undefined, "id"),
      allRows("requests", "*", "created_at", false, undefined, "id"),
      allRows("conversations", "*", "created_at", false, undefined, "id"),
      allRows(
        "conversation_members",
        "*",
        "conversation_id",
        true,
        undefined,
        "student_id",
      ),
    ]);
  return {
    ...base,
    account: { ...account, public_id: publicId },
    students,
    listings,
    requests,
    conversations,
    members,
  } as unknown as Snapshot;
}
export async function demoProfiles(): Promise<
  { number: number; full_name: string; id: string }[]
> {
  const res = await fetch("/api/classroom", { cache: "no-store" });
  if (!res.ok) throw Error("Classroom profiles unavailable.");
  return (await res.json()).personas;
}
export const chooseDemo = (number: number) => local("persona", { number });
export async function signOut() {
  if (classroom) {
    const { account } = await local<Snapshot>("snapshot");
    if (account) localStorage.setItem(demoExitKey, account.id);
    return;
  }
  const client = supabase!;
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  if (data.session?.user.is_anonymous) {
    // Keep the anonymous identity so its owner can resume on this browser.
    localStorage.setItem(demoExitKey, data.session.user.id);
    return;
  }
  const { error: signOutError } = await client.auth.signOut({ scope: "local" });
  if (signOutError) throw signOutError;
}
export async function savePost(
  entity: "listing" | "request",
  input: ListingInput | RequestInput,
  editing = false,
  revision?: number,
) {
  if (classroom) return local<string>(entity, { input, editing, revision });
  const { id, ...fields } = input,
    table = entity === "listing" ? "listings" : "requests";
  const values: Record<string, unknown> = { ...input };
  const query = editing
    ? supabase!
        .from(table)
        .update(fields)
        .eq("id", id)
        .eq("revision", revision!)
    : supabase!.from(table).insert(values);
  const saved = result(await query.select("id").single());
  if (!saved) throw Error("The post could not be saved.");
  return saved.id as string;
}
export async function setStatus(
  entity: "listing" | "request",
  id: string,
  status: string,
  expected?: string,
) {
  if (classroom) return local("status", { entity, id, status, expected });
  if (entity === "listing")
    return result(
      await supabase!.rpc("set_listing_status", {
        p_id: id,
        p_expected: expected,
        p_next: status,
      }),
    );
  result(
    await supabase!
      .from("requests")
      .update({ status })
      .eq("id", id)
      .select("id")
      .single(),
  );
}
export async function updateProfile(
  id: string,
  full_name: string,
  hostel_code: string,
) {
  if (classroom) return local("profile", { full_name, hostel_code });
  result(
    await supabase!
      .from("students")
      .update({ full_name, hostel_code })
      .eq("id", id)
      .select("id")
      .single(),
  );
}
export async function openThread(
  entity: "listing" | "request",
  id: string,
): Promise<string> {
  if (classroom) return local("open", { [entity]: id });
  return result(
    await supabase!.rpc("start_conversation", {
      p_listing: entity === "listing" ? id : null,
      p_request: entity === "request" ? id : null,
    }),
  );
}
export async function history(thread: string): Promise<Message[]> {
  if (classroom) return local("history", { thread });
  return (await allRows(
    "messages",
    "*",
    "created_at",
    true,
    ["conversation_id", thread],
    "id",
  )) as unknown as Message[];
}
export async function sendMessage(id: string, thread: string, body: string) {
  if (classroom) return local<Message>("send", { id, thread, body });
  return result(
    await supabase!
      .from("messages")
      .insert({ id, conversation_id: thread, body })
      .select()
      .single(),
  );
}
const ext: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
export async function uploadPhotos(
  files: File[],
  seller: string,
  listing: string,
) {
  if (files.length > 4) throw Error("Choose up to four photos per listing.");
  await Promise.all(files.map(validatePhoto));
  const paths: string[] = [],
    batch = crypto.randomUUID();
  try {
    for (const file of files) {
      const filename =
        String(paths.length).padStart(2, "0") +
        crypto.randomUUID().slice(2) +
        "." +
        ext[file.type];
      const path = [seller, listing, batch, filename].join("/");
      if (classroom) {
        const form = new FormData();
        form.set("file", file);
        form.set("path", path);
        const res = await fetch("/api/classroom", {
          method: "POST",
          body: form,
        });
        if (!res.ok) throw Error((await res.json()).error);
      } else {
        result(
          await supabase!.storage
            .from(bucket)
            .upload(path, file, { contentType: file.type, upsert: false }),
        );
      }
      paths.push(path);
    }
    return paths;
  } catch (e) {
    if (paths.length) await removePhotos(paths).catch(() => {});
    throw e;
  }
}
export async function removePhotos(paths: string[]) {
  if (!paths.length) return;
  if (classroom) await local("remove", { paths });
  else result(await supabase!.storage.from(bucket).remove(paths));
}
export async function photoUrls(
  paths: string[],
): Promise<Record<string, string>> {
  const urls: Record<string, string> = {},
    privatePaths = [];
  for (const path of [...new Set(paths)]) {
    if (path.startsWith("demo/")) urls[path] = "/catalog/" + path.slice(5);
    else if (classroom)
      urls[path] = "/api/classroom?photo=" + encodeURIComponent(path);
    else privatePaths.push(path);
  }
  if (privatePaths.length) {
    const results = result(
      await supabase!.storage.from(bucket).createSignedUrls(privatePaths, 3600),
    );
    for (const row of results || [])
      if (row.path && row.signedUrl) urls[row.path] = row.signedUrl;
  }
  return urls;
}
export async function gallery(listing: Listing): Promise<string[]> {
  if (!listing.cover_path) return [];
  if (listing.cover_path.startsWith("demo/")) return [listing.cover_path];
  const folder = listing.cover_path.slice(
    0,
    listing.cover_path.lastIndexOf("/"),
  );
  const files = classroom
    ? await local<string[]>("gallery", { folder })
    : (
        result(
          await supabase!.storage.from(bucket).list(folder, { limit: 100 }),
        ) || []
      )
        .filter((r) => r.id)
        .map((r) => folder + "/" + r.name);
  return [
    ...new Set([...(listing.cover_path ? [listing.cover_path] : []), ...files]),
  ];
}
export type Filters = {
  query?: string;
  category?: string;
  hostel?: string;
  min?: number | null;
  max?: number | null;
  kind?: string;
  sort?: string;
};
export async function searchListings(f: Filters): Promise<Listing[]> {
  if (classroom) return local("search", { ...f });
  const params = {
    p_query: f.query || "",
    p_category: f.category || null,
    p_hostel: f.hostel || null,
    p_min: f.min ?? null,
    p_max: f.max ?? null,
    p_kind: f.kind || null,
    p_sort: f.sort || "newest",
  };
  const rows: Listing[] = [];
  for (let offset = 0; ; offset += 500) {
    const page =
      result(
        await supabase!
          .rpc("search_listings", params)
          .range(offset, offset + 499),
      ) || [];
    rows.push(...page);
    if (page.length < 500) return rows;
  }
}
export async function matches(id: string): Promise<Listing[]> {
  return classroom
    ? local("matches", { id })
    : result(await supabase!.rpc("matching_listings", { p_request: id }));
}
export type Stats = {
  totals: {
    listings: number;
    available: number;
    sold: number;
    exchanged: number;
    average_inr: number | null;
  };
  hostels: { code: string; name: string; listings: number }[];
  categories: {
    slug: string;
    name: string;
    listings: number;
    average_inr: number | null;
  }[];
};
export async function stats(): Promise<Stats> {
  if (classroom) return local("stats");
  const [a, b, c] = await Promise.all([
    supabase!.from("marketplace_stats").select().single(),
    supabase!
      .from("hostel_listing_stats")
      .select()
      .order("listings", { ascending: false })
      .order("name"),
    supabase!
      .from("category_listing_stats")
      .select()
      .order("listings", { ascending: false })
      .order("name"),
  ]);
  return {
    totals: result(a),
    hostels: result(b),
    categories: result(c),
  } as Stats;
}
export async function deleteListing(listing: Listing) {
  const paths = (await gallery(listing)).filter((p) => !p.startsWith("demo/"));
  if (classroom)
    await local("delete", { id: listing.id, revision: listing.revision });
  else
    result(
      await supabase!
        .from("listings")
        .delete()
        .eq("id", listing.id)
        .eq("revision", listing.revision)
        .select("id")
        .single(),
    );
  await removePhotos(paths);
}

// Authentication transport lives here so forms can be redesigned independently.
export type CampusProfile = { name: string; email: string; hostel: string };
export async function enterCampus(fields: CampusProfile) {
  if (classroom) {
    const profileId = await local("profile-login", fields);
    localStorage.removeItem(demoExitKey);
    return profileId;
  }
  const client = supabase!;
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  if (data.session && !data.session.user.is_anonymous) await signOut();
  if (!data.session?.user.is_anonymous) result(await client.auth.signInAnonymously());
  const profileId = result(await client.rpc("enter_campus_demo", {
    p_name: fields.name, p_email: fields.email, p_hostel: fields.hostel,
  }));
  localStorage.removeItem(demoExitKey);
  return profileId;
}


export async function createDemoRecoveryCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const code = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  result(await supabase!.rpc("set_demo_recovery_code", { p_code: code }));
  return code;
}

export async function resumeCampusById(userId: string, recoveryCode = "") {
  const unavailable = "This profile has no saved session in this browser. Enter your private recovery code.";
  if (!/^[1-9][0-9]{4}$/.test(userId)) throw Error("Enter a five-digit User ID.");
  const id = Number(userId);
  if (classroom) {
    const { account } = await local<Snapshot>("snapshot");
    if (account?.public_id !== id) throw Error("This ID is not linked to your classroom session.");
  } else {
    const client = supabase!;
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    const savedId = data.session?.user.is_anonymous
      ? result(await client.rpc("my_campus_user_id"))
      : null;
    if (savedId !== id) {
      if (!recoveryCode) throw Error(unavailable);
      const code = recoveryCode.toLowerCase();
      if (!/^[0-9a-f]{32}$/.test(code)) throw Error("Enter your 32-character recovery code.");
      const recovery = createClient(url!, key!, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const { session } = result(await recovery.auth.signInAnonymously());
      if (!session) throw Error("Could not start a recovery session.");
      result(await recovery.rpc("recover_demo_profile", { p_user_id: id, p_code: code }));
      result(await client.auth.setSession({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
      }));
    }
  }
  localStorage.removeItem(demoExitKey);
}
