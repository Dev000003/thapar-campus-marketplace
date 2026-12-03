import { createClient } from "@supabase/supabase-js";
import { students, uid, demoEmail } from "../data/fixtures.mjs";
const {
  SUPABASE_URL: url,
  SUPABASE_SECRET_KEY: key,
  DEMO_PASSWORD: password,
} = process.env;
if (!url || !key || !password || password.length < 12)
  throw Error(
    "Set the URL, server secret and a demo password of at least 12 characters in .env.seed.local.",
  );
const admin = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
for (let n = 1; n <= students.length; n++) {
  const id = uid(1, n),
    email = demoEmail(n);
  const { data: profile, error } = await admin
    .from("students")
    .select("id,auth_user_id")
    .eq("id", id)
    .eq("is_demo", true)
    .single();
  if (error)
    throw Error(
      "Apply migrations and seed.sql before creating demo logins. " +
        error.message,
    );
  if (profile.auth_user_id) {
    console.log(email + " already linked");
    continue;
  }
  const result = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { market_demo_id: id },
  });
  if (result.error) throw Error(email + ": " + result.error.message);
  console.log("Created " + email);
}
