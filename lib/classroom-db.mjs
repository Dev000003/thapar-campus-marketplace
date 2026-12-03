// A persistent, local PostgreSQL classroom. The Next route calls only these named operations.
// Its roles, RLS, RPCs and marketplace rows use the same SQL files as Supabase.
import { PGlite } from "@electric-sql/pglite";
import { mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { uid, demoEmail, students } from "../data/fixtures.mjs";
const root = process.cwd();
const key = Symbol.for("tiet.marketplace.classroom.database.v1");
async function openDatabase() {
  const directory =
    process.env.CLASSROOM_DB_DIR || path.join(root, ".classroom", "postgres");
  await mkdir(directory, { recursive: true });
  const db = new PGlite(directory);
  await db.waitReady;
  await db.exec(
    "create schema if not exists classroom_meta; create table if not exists classroom_meta.versions(name text primary key)",
  );
  const files = (await readdir(path.join(root, "supabase/migrations")))
    .filter((n) => n.endsWith(".sql"))
    .sort();
  const steps = [
    ["platform", "lib/classroom-platform.sql"],
    ...files.map((n) => [n, "supabase/migrations/" + n]),
    ["classroom-events", "lib/classroom-events.sql"],
  ];
  for (const [name, file] of steps) {
    const applied = await db.query(
      "select 1 from classroom_meta.versions where name=$1",
      [name],
    );
    if (applied.rows.length) continue;
    const sql = await readFile(path.join(root, file), "utf8");
    await db.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.query("insert into classroom_meta.versions values($1)", [name]);
    });
  }
  if (
    !(
      await db.query(
        "select 1 from classroom_meta.versions where name='demo-v1'",
      )
    ).rows.length
  ) {
    await db.exec(await readFile(path.join(root, "supabase/seed.sql"), "utf8"));
    await db.transaction(async (tx) => {
      for (let i = 1; i <= students.length; i++)
        await tx.query(
          "insert into auth.users values($1,$2,now(),$3,$4) on conflict(id) do nothing",
          [
            uid(9, i),
            demoEmail(i),
            JSON.stringify({ market_demo_id: uid(1, i) }),
            "{}",
          ],
        );
      await tx.exec("insert into classroom_meta.versions values('demo-v1')");
    });
  }
  return db;
}
export function database() {
  if (!globalThis[key])
    globalThis[key] = openDatabase().catch((e) => {
      delete globalThis[key];
      throw e;
    });
  return globalThis[key];
}
export const personas = students.map(([full_name], i) => ({
  number: i + 1,
  full_name,
  id: uid(1, i + 1),
}));
export async function asDemo(number, work) {
  const db = await database();
  return db.transaction(async (tx) => {
    if (number === 0) await tx.exec("set local role anon");
    else {
      if (typeof number !== "string" && (!Number.isInteger(number) || number < 1 || number > students.length))
        throw Error("Select a demo profile.");
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
        typeof number === "string" ? number : uid(9, number),
      ]);
      await tx.exec("set local role authenticated");
    }
    return work(tx);
  });
}
const listingFields = [
  "category_slug",
  "title",
  "description",
  "condition",
  "kind",
  "price_inr",
  "exchange_for",
  "cover_path",
];
const requestFields = ["category_slug", "title", "description", "budget_inr"];
async function writePost(tx, table, fields, input, editing, revision) {
  const values = fields.map((f) => input[f] ?? null);
  const positions = fields.map((_, i) => "$" + (i + 2));
  const sql = editing
    ? `update public.${table} set ${fields.map((f, i) => f + "=" + positions[i]).join(",")} where id=$1 and revision=$${fields.length + 2} returning id`
    : `insert into public.${table}(id,${fields.join(",")}) values ($1,${positions.join(",")}) returning id`;
  const { rows } = await tx.query(
    sql,
    editing ? [input.id, ...values, revision] : [input.id, ...values],
  );
  if (!rows.length)
    throw Error("This post changed or is unavailable. Refresh before editing.");
  return rows[0].id;
}
export async function action(number, op, p = {}) {
  return asDemo(number, async (tx) => {
    const rows = async (sql, args = []) => (await tx.query(sql, args)).rows;
    if (op === "snapshot") {
      const hostels = await rows("select * from public.hostels order by name");
      const categories = await rows(
        "select * from public.categories order by position",
      );
      const data = {
        hostels,
        categories,
        account: null,
        students: [],
        listings: [],
        requests: [],
        conversations: [],
        members: [],
      };
      if (!number) return data;
      data.account = (await rows(
        "select a.*, s.public_id from public.my_account() a join public.students s on s.id=a.id",
      ))[0];
      data.students = await rows(
        "select id,full_name,hostel_code,is_demo,public_id from public.students order by id",
      );
      data.listings = await rows(
        "select * from public.listings order by created_at desc,id",
      );
      data.requests = await rows(
        "select * from public.requests order by created_at desc,id",
      );
      data.conversations = await rows(
        "select * from public.conversations order by created_at desc,id",
      );
      data.members = await rows("select * from public.conversation_members");
      return data;
    }
    if (!number) throw Error("Choose a demo profile to continue.");
    switch (op) {
      case "search":
        return rows(
          "select * from public.search_listings($1,$2,$3,$4,$5,$6,$7)",
          [
            p.query || "",
            p.category || null,
            p.hostel || null,
            p.min ?? null,
            p.max ?? null,
            p.kind || null,
            p.sort || "newest",
          ],
        );
      case "matches":
        return rows("select * from public.matching_listings($1)", [p.id]);
      case "stats":
        return {
          totals: (await rows("select * from public.marketplace_stats"))[0],
          hostels: await rows(
            "select * from public.hostel_listing_stats order by listings desc,name",
          ),
          categories: await rows(
            "select * from public.category_listing_stats order by listings desc,name",
          ),
        };
      case "delete": {
        if (
          !(
            await rows(
              "delete from public.listings where id=$1 and revision=$2 returning id",
              [p.id, p.revision],
            )
          ).length
        )
          throw Error("Only the owner can delete this listing.");
        return true;
      }
      case "listing":
        return writePost(
          tx,
          "listings",
          listingFields,
          p.input,
          p.editing,
          p.revision,
        );
      case "request":
        return writePost(
          tx,
          "requests",
          requestFields,
          p.input,
          p.editing,
          p.revision,
        );
      case "status": {
        if (p.entity === "listing")
          return rows("select public.set_listing_status($1,$2,$3)", [
            p.id,
            p.expected,
            p.status,
          ]);
        const table = "requests";
        if (
          !(
            await rows(
              `update public.${table} set status=$2 where id=$1 returning id`,
              [p.id, p.status],
            )
          ).length
        )
          throw Error("Only the owner can change this post.");
        return true;
      }
      case "profile": {
        await rows(
          "update public.students set full_name=$1,hostel_code=$2 where id=marketplace_private.student_id()",
          [p.full_name, p.hostel_code],
        );
        return true;
      }
      case "open":
        return (
          await rows("select public.start_conversation($1,$2) as id", [
            p.listing ?? null,
            p.request ?? null,
          ])
        )[0].id;
      case "history":
        return rows(
          "select * from public.messages where conversation_id=$1 order by created_at,id",
          [p.thread],
        );
      case "send":
        return (
          await rows(
            "insert into public.messages(id,conversation_id,body) values($1,$2,$3) returning *",
            [p.id, p.thread, p.body],
          )
        )[0];
      case "gallery":
        return (
          await rows(
            "select name from storage.objects where bucket_id='listing-photos' and storage.foldername(name)=string_to_array($1,'/') order by name",
            [p.folder],
          )
        ).map((r) => r.name);
      case "remove":
        await rows(
          "delete from storage.objects where bucket_id='listing-photos' and name=any($1::text[])",
          [p.paths],
        );
        return true;
      default:
        throw Error("Unknown classroom operation.");
    }
  });
}
