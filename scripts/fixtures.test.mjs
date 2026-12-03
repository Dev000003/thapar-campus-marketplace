// Exercise the actual migrations with PostgreSQL roles. Every run uses its own temporary database.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { uid, listings } from "../data/fixtures.mjs";
import { database, asDemo, action } from "../lib/classroom-db.mjs";
test("campus marketplace database", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "tiet-db-"));
  process.env.CLASSROOM_DB_DIR = dir;
  const db = await database();
  t.after(async () => {
    await db.close();
    await rm(dir, { recursive: true, force: true });
  });
  const first = (sql, p = []) => db.query(sql, p).then((q) => q.rows[0]);
  const input = {
    id: crypto.randomUUID(),
    category_slug: "lab",
    title: "Test scientific calculator",
    description: "Working display and slide cover included.",
    condition: "Good",
    kind: "sale",
    price_inr: 480,
    exchange_for: null,
    cover_path: null,
  };
  let thread;
  await t.test("all 15 academic SQL statements execute", async () => {
    const sql = await readFile("docs/academic-queries.sql", "utf8");
    assert.equal((sql.match(/;\s*(?:--|$)/g) || []).length, 15);
    await db.exec(sql);
  });
  await t.test("Google onboarding is atomic and bound to the authenticated identity", async () => {
    const id = crypto.randomUUID();
    await db.query("insert into auth.users values($1,$2,now(),$3,'{}')", [id, "oauth@thapar.edu", JSON.stringify({provider:"google"})]);
    assert.equal((await asDemo(id, tx=>tx.query("select * from public.my_account()"))).rows.length,0);
    const enter = (email="oauth@thapar.edu") => asDemo(id, tx=>tx.query("select public.enter_campus('OAuth Student',$1,'A') id",[email]));
    const first = await enter();
    assert.deepEqual(await enter(),first);
    await assert.rejects(enter("other@thapar.edu"));
    await db.query("delete from auth.users where id=$1",[id]);
  });
  await t.test(
    "eight domain tables, exact seed counts and repeatable seed",
    async () => {
      await db.exec(
        await readFile(
          new URL("../supabase/seed.sql", import.meta.url),
          "utf8",
        ),
      );
      const q = await first(
        "select count(*)::int as total from information_schema.tables where table_schema='public' and table_type='BASE TABLE'",
      );
      assert.equal(q.total, 8);
      for (const [table, n] of Object.entries({
        hostels: 17,
        categories: 8,
        students: 20,
        listings: 30,
        requests: 10,
        conversations: 5,
        conversation_members: 10,
        messages: 15,
      })) {
        assert.equal(
          (await first("select count(*)::int n from public." + table)).n,
          n,
        );
      }
      assert.equal(
        (
          await first(
            "select count(*) n from public.listings where not is_demo",
          )
        ).n,
        0,
      );
      for (const row of listings)
        await access(
          new URL("../public/catalog/" + row[5] + ".webp", import.meta.url),
        );
    },
  );
  await t.test(
    "combined SQL filters, sorting, match and aggregates",
    async () => {
      const result = await action(1, "search", {
        query: "calculator",
        max: 500,
        category: "lab",
        hostel: "PG-2",
        sort: "price_asc",
      });
      assert.deepEqual(
        result.map((l) => l.price_inr),
        [450],
      );
      const all = await action(1, "search", { min: 1, sort: "price_desc" });
      assert.ok(all.every((l, i) => !i || l.price_inr <= all[i - 1].price_inr));
      assert.deepEqual(
        (await action(1, "matches", { id: uid(3, 1) })).map((l) => l.id),
        [uid(2, 25)],
      );
      const stats = await action(1, "stats");
      assert.equal(stats.totals.sold, 2);
      assert.equal(stats.totals.exchanged, 1);
      assert.equal(stats.hostels.length, 17);
      assert.equal(
        stats.categories.reduce((s, c) => s + c.listings, 0),
        30,
      );
    },
  );
  await t.test(
    "create, edit, revision protection, owner rights and value checks",
    async () => {
      await action(1, "listing", { input });
      const edit = { ...input, price_inr: 470 };
      await action(1, "listing", { input: edit, editing: true, revision: 1 });
      await assert.rejects(
        action(1, "listing", { input, editing: true, revision: 1 }),
      );
      await assert.rejects(
        action(2, "listing", { input, editing: true, revision: 2 }),
      );
      await assert.rejects(
        action(1, "listing", {
          input: { ...input, id: crypto.randomUUID(), price_inr: -1 },
        }),
      );
      await assert.rejects(action(2, "delete", { id: input.id, revision: 2 }));
      const row = (await action(1, "snapshot")).listings.find(
        (l) => l.id === input.id,
      );
      assert.equal(row.price_inr, 470);
      assert.equal(row.seller_id, uid(1, 1));
      assert.equal(row.is_demo, true);
    },
  );
  await t.test(
    "one two-member thread per buyer and post, private persistent history",
    async () => {
      const ids = await Promise.all([
        action(2, "open", { listing: input.id }),
        action(2, "open", { listing: input.id }),
      ]);
      assert.equal(ids[0], ids[1]);
      thread = ids[0];
      assert.equal(
        (
          await first(
            "select count(*) n from conversation_members where conversation_id=$1",
            [thread],
          )
        ).n,
        2,
      );
      const parent = await action(2, "send", {
        id: crypto.randomUUID(),
        thread,
        body: "Can we meet at the library?",
      });
      assert.equal(parent.sender_id, uid(1, 2));
      assert.equal(
        (await action(1, "history", { thread }))[0].body,
        parent.body,
      );
      assert.deepEqual(await action(3, "history", { thread }), []);
      await assert.rejects(
        action(3, "send", { id: crypto.randomUUID(), thread, body: "hello" }),
      );
      await assert.rejects(action(1, "open", { listing: input.id }));
    },
  );
  await t.test(
    "committed messages notify each member in realtime",
    async () => {
      const received = [];
      const off = await db.listen(
        "market_" + uid(1, 2).replaceAll("-", ""),
        (s) => received.push(s),
      );
      try {
        await action(1, "send", {
          id: crypto.randomUUID(),
          thread,
          body: "Yes, see you at the main entrance.",
        });
        assert.deepEqual(received, [thread]);
      } finally {
        await off();
      }
    },
  );
  await t.test(
    "one competing status change succeeds and completion updates the report",
    async () => {
      const results = await Promise.allSettled(
        ["sold", "reserved"].map((status) =>
          action(1, "status", {
            entity: "listing",
            id: input.id,
            status,
            expected: "available",
          }),
        ),
      );
      assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
      const { status } = await first(
        "select status from listings where id=$1",
        [input.id],
      );
      if (status === "reserved")
        await action(1, "status", {
          entity: "listing",
          id: input.id,
          status: "sold",
          expected: "reserved",
        });
      await assert.rejects(
        action(1, "status", {
          entity: "listing",
          id: input.id,
          status: "exchanged",
          expected: "sold",
        }),
      );
      const row = await first("select completed_at from listings where id=$1", [
        input.id,
      ]);
      assert.ok(row.completed_at);
      assert.equal((await action(1, "stats")).totals.sold, 3);
      await assert.rejects(
        action(2, "status", {
          entity: "listing",
          id: input.id,
          status: "available",
          expected: "sold",
        }),
      );
    },
  );
  await t.test(
    "private gallery is published through the cover and removed with its owner",
    async () => {
      const l = crypto.randomUUID(),
        folder = [uid(1, 1), l, crypto.randomUUID()].join("/"),
        name = folder + "/" + crypto.randomUUID() + ".webp";
      await asDemo(1, (tx) =>
        tx.query(
          "insert into storage.objects values('listing-photos',$1,'image/webp',$2)",
          [name, new Uint8Array([1, 2, 3])],
        ),
      );
      assert.deepEqual(await action(2, "gallery", { folder }), []);
      await action(1, "listing", {
        input: { ...input, id: l, cover_path: name },
      });
      assert.deepEqual(await action(2, "gallery", { folder }), [name]);
      await action(2, "remove", { paths: [name] });
      assert.deepEqual(await action(1, "gallery", { folder }), [name]);
      await action(1, "delete", { id: l, revision: 1 });
      assert.deepEqual(await action(2, "gallery", { folder }), []);
      await action(1, "remove", { paths: [name] });
      assert.deepEqual(await action(1, "gallery", { folder }), []);
    },
  );
  await t.test(
    "deleting a listing preserves both members and their prior messages",
    async () => {
      const row = await first("select revision from listings where id=$1", [
        input.id,
      ]);
      await action(1, "delete", { id: input.id, revision: row.revision });
      assert.equal(
        (await first("select count(*) n from listings where id=$1", [input.id]))
          .n,
        0,
      );
      const conversation = (await action(2, "snapshot")).conversations.find(
        (c) => c.id === thread,
      );
      assert.equal(conversation.listing_id, null);
      assert.equal(conversation.archived_title, input.title);
      assert.equal((await action(1, "history", { thread })).length, 2);
    },
  );
  await t.test(
    "requests, requester contact, fulfilment and profile edits",
    async () => {
      const id = crypto.randomUUID(),
        request = {
          id,
          category_slug: "lab",
          title: "Scientific calculator",
          description: "Needed for the next practical.",
          budget_inr: 500,
        };
      await action(1, "request", { input: request });
      await action(1, "request", {
        input: { ...request, budget_inr: 490 },
        editing: true,
        revision: 1,
      });
      assert.ok((await action(1, "matches", { id })).length);
      assert.ok(await action(2, "open", { request: id }));
      await action(1, "status", { entity: "request", id, status: "fulfilled" });
      assert.deepEqual(await action(1, "matches", { id }), []);
      await action(1, "profile", {
        full_name: "Copper Kite",
        hostel_code: "D",
      });
      assert.equal((await action(1, "snapshot")).account.hostel_code, "D");
    },
  );
  await t.test(
    "real signup requires institutional email, unique college ID and email confirmation",
    async () => {
      const authId = crypto.randomUUID(),
        metadata = JSON.stringify({
          full_name: "Fixture Student",
          college_id: "TEST-001",
          hostel_code: "A",
        });
      const insert = (id, email) =>
        db.query("insert into auth.users values($1,$2,null,'{}',$3)", [
          id,
          email,
          metadata,
        ]);
      await assert.rejects(
        insert(crypto.randomUUID(), "fixture@example.invalid"),
      );
      await insert(authId, "fixture@thapar.edu");
      await assert.rejects(insert(crypto.randomUUID(), "duplicate@thapar.edu"));
      const account = () =>
        db.transaction(async (tx) => {
          await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
            authId,
          ]);
          await tx.exec("set local role authenticated");
          return (await tx.query("select * from public.my_account()")).rows;
        });
      assert.equal((await account()).length, 0);
      await db.query(
        "update auth.users set email_confirmed_at=now() where id=$1",
        [authId],
      );
      assert.equal((await account())[0].college_id, "TEST-001");
      await assert.rejects(
        db.query(
          "update auth.users set email='new@example.invalid' where id=$1",
          [authId],
        ),
      );
      await assert.rejects(
        asDemo(1, (tx) => tx.query("select college_id from public.students")),
      );
      assert.equal((await action(0, "snapshot")).listings.length, 0);
    },
  );
});
