"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { enterCampus } from "@/lib/market";
import { Heading } from "./common";
import { explain, useMarket } from "./store";

export function Auth() {
  const { data, refresh } = useMarket();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");

    try {
      await enterCampus({
        name: String(form.get("name")).trim(),
        email: String(form.get("email")).trim().toLowerCase(),
        hostel: String(form.get("hostel")),
      });
      await refresh();
      router.replace("/dashboard");
    } catch (error) {
      setError(explain(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Heading title="CampusX demo profile" />
      <form className="editor panel" onSubmit={submit}>
        <label>
          Full name
          <input name="name" required minLength={2} maxLength={80} autoComplete="name" />
        </label>
        <label>
          Thapar email
          <input name="email" type="email" required maxLength={254} pattern="[^@\s]+@thapar\.edu" title="Use an @thapar.edu address" autoComplete="email" />
        </label>
        <label>
          Hostel
          <select name="hostel" defaultValue="" required>
            <option value="" disabled>Select your hostel</option>
            {data.hostels.map((hall) => <option key={hall.code} value={hall.code}>{hall.name}</option>)}
          </select>
        </label>
        <small>Use fictional details. To return to your demo profile after exiting, use the same name, email and hostel in this browser.</small>
        {error && <p className="notice error" role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? "Opening…" : "Continue"}</button>
      </form>
    </>
  );
}
