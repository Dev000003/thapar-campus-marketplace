import { writeFileSync } from "node:fs";
import * as f from "../data/fixtures.mjs";
const literal = (v) =>
  v == null
    ? "null"
    : typeof v === "number"
      ? String(v)
      : "'" + String(v).replaceAll("'", "''") + "'";
function insert(table, columns, rows, conflict) {
  return (
    `insert into public.${table} (${columns.join(", ")}) values\n` +
    rows.map((row) => "  (" + row.map(literal).join(", ") + ")").join(",\n") +
    `\non conflict (${conflict}) do nothing;\n`
  );
}
const reference = [
  insert(
    "hostels",
    ["code", "name", "residence_group", "former_name"],
    f.hostels,
    "code",
  ),
  insert(
    "categories",
    ["slug", "name", "position"],
    f.categories.map((r, i) => [...r, i + 1]),
    "slug",
  ),
];
writeFileSync(
  new URL(
    "../supabase/migrations/20261130000300_reference_data.sql",
    import.meta.url,
  ),
  "-- Stable reference data is available even without the classroom fixtures.\n" +
    reference.join("\n"),
);
const sql = [
  insert(
    "students",
    ["id", "full_name", "college_id", "hostel_code", "is_demo"],
    f.students.map(([name, h], i) => [
      f.uid(1, i + 1),
      name,
      `DEMO-${String(i + 1).padStart(3, "0")}`,
      h,
      "true",
    ]),
    "id",
  ),
  insert(
    "listings",
    [
      "id",
      "seller_id",
      "title",
      "category_slug",
      "condition",
      "kind",
      "price_inr",
      "exchange_for",
      "cover_path",
      "description",
      "status",
    ],
    f.listings.map(([title, cat, owner, cond, ask, photo, desc], i) => [
      f.uid(2, i + 1),
      f.uid(1, owner),
      title,
      cat,
      cond,
      typeof ask === "number" ? "sale" : "exchange",
      typeof ask === "number" ? ask : null,
      typeof ask === "string" ? ask : null,
      `demo/${photo}.webp`,
      desc,
      { 17: "sold", 18: "exchanged", 20: "reserved", 29: "sold" }[i] ||
        "available",
    ]),
    "id",
  ),
  insert(
    "requests",
    [
      "id",
      "requester_id",
      "title",
      "category_slug",
      "budget_inr",
      "description",
    ],
    f.requests.map(([title, cat, owner, budget, desc], i) => [
      f.uid(3, i + 1),
      f.uid(1, owner),
      title,
      cat,
      budget,
      desc,
    ]),
    "id",
  ),
];
const threads = [],
  members = [],
  messages = [];
for (const [i, [source, post, starter, lines]] of f.conversations.entries()) {
  const owner = (source === "listing" ? f.listings : f.requests)[post - 1][2],
    thread = f.uid(4, i + 1);
  threads.push([
    thread,
    source === "listing" ? f.uid(2, post) : null,
    source === "request" ? f.uid(3, post) : null,
    f.uid(1, starter),
  ]);
  members.push([thread, f.uid(1, starter)], [thread, f.uid(1, owner)]);
  lines.forEach((body, j) =>
    messages.push([
      f.uid(5, i * 10 + j + 1),
      thread,
      f.uid(1, j % 2 ? owner : starter),
      body,
    ]),
  );
}
sql.push(
  insert(
    "conversations",
    ["id", "listing_id", "request_id", "started_by"],
    threads,
    "id",
  ),
  insert(
    "conversation_members",
    ["conversation_id", "student_id"],
    members,
    "conversation_id,student_id",
  ),
  insert(
    "messages",
    ["id", "conversation_id", "sender_id", "body"],
    messages,
    "id",
  ),
);
// Relative fixture dates are assigned on the first insert and remain stable on reruns.
function dated(statement, minutes) {
  let i = 0;
  return statement
    .replace(") values", ", created_at) values")
    .replace(
      /^  \((.*)\)(,?)$/gm,
      (_, values, comma) =>
        `  (${values}, now() - interval '${minutes(i++)} minutes')${comma}`,
    );
}
sql[1] = dated(sql[1], (i) => ([4,3,1,12].includes(i) ? 10 + [4,3,1,12].indexOf(i) : 60 + i * 83));
sql[2] = dated(sql[2], (i) => 45 + i * 102);
sql[3] = dated(sql[3], (i) => 28 - i);
sql[5] = dated(sql[5], (i) => 20 - i);
writeFileSync(
  new URL("../supabase/seed.sql", import.meta.url),
  "-- Generated from data/fixtures.mjs. Safe to run again.\nbegin;\n" +
    sql.join("\n") +
    "\ncommit;\n",
);
