import { validatePhoto } from "../../../lib/photo-validation.mjs";
import { NextResponse } from "next/server";
import {
  action,
  asDemo,
  database,
  personas,
} from "../../../lib/classroom-db.mjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const disabled = () =>
  Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.CLASSROOM_DISABLED === "1" ||
    process.env.VERCEL === "1" ||
    (process.env.NODE_ENV === "production" && process.env.CLASSROOM_ENABLED !== "1"),
  );
const noStore = { "Cache-Control": "private, no-store" };
const response = (data, status = 200) =>
  NextResponse.json(data, { status, headers: noStore });
function persona(req) {
  const value = req.cookies.get("tiet_persona")?.value;
  return value && /^[a-f0-9-]{36}$/.test(value) ? value : value === undefined ? 0 : Number(value);
}
export async function GET(req) {
  if (disabled()) return response({ error: "Classroom unavailable." }, 404);
  if (req.nextUrl.searchParams.has("events")) {
    const actor = await asDemo(persona(req),async tx => persona(req) ? (await tx.query("select id from public.my_account()")).rows[0] : null);
    if (!actor) return response({ error: "Choose a demo student." }, 401);
    const db = await database(),
      encoder = new TextEncoder();
    let finish;
    const stream = new ReadableStream({
      async start(controller) {
        let closed = false,
          timer;
        const write = (value) => {
          if (!closed) controller.enqueue(encoder.encode(value));
        };
        const stop = await db.listen(
          "market_" + actor.id.replaceAll("-", ""),
          (thread) => write("data: " + JSON.stringify({ thread }) + "\n\n"),
        );
        finish = () => {
          if (closed) return;
          closed = true;
          clearInterval(timer);
          void stop().catch(() => {});
          try {
            controller.close();
          } catch {}
        };
        req.signal.addEventListener("abort", finish, { once: true });
        if (req.signal.aborted) {
          finish();
          return;
        }
        write("event: ready\ndata: {}\n\n");
        timer = setInterval(() => write(": heartbeat\n\n"), 20000);
      },
      cancel() {
        finish?.();
      },
    });
    return new Response(stream, {
      headers: {
        ...noStore,
        "Content-Type": "text/event-stream",
        "X-Accel-Buffering": "no",
      },
    });
  }
  const photo = req.nextUrl.searchParams.get("photo");
  if (!photo) return response({ personas });
  try {
    const rows = await asDemo(
      persona(req),
      async (tx) =>
        (
          await tx.query(
            "select content,media_type from storage.objects where bucket_id='listing-photos' and name=$1",
            [photo],
          )
        ).rows,
    );
    if (!rows[0]) return response({ error: "Photo unavailable." }, 404);
    return new Response(rows[0].content, {
      headers: {
        ...noStore,
        "Content-Type": rows[0].media_type,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return response({ error: "Photo unavailable." }, 404);
  }
}
export async function POST(req) {
  if (disabled()) return response({ error: "Classroom unavailable." }, 404);
  if (req.headers.get("sec-fetch-site") === "cross-site")
    return response({ error: "Open the marketplace to continue." }, 403);
  try {
    const number = persona(req);
    if (req.headers.get("content-type")?.startsWith("multipart/form-data")) {
      const data = await req.formData(),
        file = data.get("file"),
        name = data.get("path");
      if (
        !(file instanceof File) ||
        !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        !file.size ||
        file.size > 5242880
      )
        throw Error("Choose a JPEG, PNG or WebP photograph up to 5 MB.");
      await validatePhoto(file);
      await asDemo(number, async (tx) =>
        tx.query(
          "insert into storage.objects(bucket_id,name,media_type,content) values($1,$2,$3,$4)",
          [
            "listing-photos",
            name,
            file.type,
            new Uint8Array(await file.arrayBuffer()),
          ],
        ),
      );
      return response({ data: name });
    }
    const { op, ...payload } = await req.json();
    if(op==="profile-login"){
      const {name,email,hostel}=payload;
      if(typeof name!=="string" || name.trim().length<2 || name.trim().length>80 || typeof email!=="string" || !/^[^@\s]+@thapar\.edu$/i.test(email.trim()) || typeof hostel!=="string") throw Error("Enter a name, @thapar.edu email and hostel.");
      const normalized=email.trim().toLowerCase(), db=await database();
      const identity=await db.transaction(async tx=>{
        const existing=(await tx.query("select s.auth_user_id,s.full_name,s.hostel_code from public.students s join auth.users u on u.id=s.auth_user_id where lower(u.email)=$1",[normalized])).rows[0];
        if(existing){if(existing.full_name.toLowerCase()!==name.trim().toLowerCase() || existing.hostel_code!==hostel)throw Error("Check the name and hostel registered for this demo email.");return existing.auth_user_id;}
        const id=crypto.randomUUID(), auth=crypto.randomUUID(), college="USR-"+id.replaceAll("-","").slice(0,20).toUpperCase();
        await tx.query("insert into public.students(id,full_name,college_id,hostel_code,is_demo) values($1,$2,$3,$4,true)",[id,name.trim(),college,hostel]);
        await tx.query("insert into auth.users values($1,$2,now(),$3,$4)",[auth,normalized,JSON.stringify({market_demo_id:id}),"{}"]);
        return auth;
      });
      const res=response({data:true});res.cookies.set("tiet_persona",identity,{httpOnly:true,sameSite:"lax",path:"/"});return res;
    }
    if (op === "persona") {
      if (
        !Number.isInteger(payload.number) ||
        payload.number < 0 ||
        payload.number > personas.length
      )
        throw Error("Invalid demo profile.");
      const res = response({ data: true });
      res.cookies.set("tiet_persona", String(payload.number), {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
      });
      return res;
    }
    return response({ data: await action(number, op, payload) });
  } catch (e) {
    return response(
      { error: e instanceof Error ? e.message : "The operation failed." },
      400,
    );
  }
}
