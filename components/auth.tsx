"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { classroom, enterCampus, resumeCampusById } from "@/lib/market";
import { Heading } from "./common";
import { explain, useMarket } from "./store";

export function Auth({ register = false }: { register?: boolean }) {
  const { data, refresh } = useMarket();
  const router = useRouter();
  const [useId, setUseId] = useState(!register);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");

    try {
      if (useId) {
        await resumeCampusById(
          String(form.get("publicId")).trim(),
          String(form.get("recoveryCode") || "").trim(),
        );
      } else {
        await enterCampus({
          name: String(form.get("name")).trim(),
          email: String(form.get("email")).trim().toLowerCase(),
          hostel: String(form.get("hostel")),
        });
      }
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
      <Heading title={useId ? "Sign in with your User ID" : "CampusX demo profile"} />
      <form className="editor panel" onSubmit={submit} key={String(useId)}>
        {useId ? (
          <>
            <label>
              User ID
              <input name="publicId" type="text" inputMode="numeric" pattern="[1-9][0-9]{4}" maxLength={5} required autoComplete="off" />
            </label>
            {!classroom && (
              <label>
                Recovery code
                <input name="recoveryCode" type="password" maxLength={32} autoComplete="off" />
                <small>Needed on a new browser. Get your code from your dashboard while signed in.</small>
              </label>
            )}
          </>
        ) : (
          <>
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
            <small>Use fictional details. Your private User ID appears on your dashboard.</small>
          </>
        )}
        {error && <p className="notice error" role="alert">{error}</p>}
        <div className="actions">
          <button className="btn primary" disabled={busy}>{busy ? "Opening…" : "Continue"}</button>
          <button className="btn" type="button" disabled={busy} onClick={() => {
            setUseId(!useId);
            setError("");
          }}>
            {useId ? "Create profile or use profile details" : "Sign in with User ID"}
          </button>
        </div>
      </form>
    </>
  );
}
