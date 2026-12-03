"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMarket, explain } from "./store";
import {
  createDemoRecoveryCode,
  deleteListing,
  setStatus,
  signOut,
  updateProfile,
  classroom,
} from "@/lib/market";
import { asking, rupees, stateLabel } from "@/lib/types";
import type { Listing } from "@/lib/types";
import { Demo, Empty, Heading } from "./common";
export function Dashboard() {
  const { data, refresh } = useMarket(),
    account = data.account!,
    router = useRouter();
  const [recoveryCode, setRecoveryCode] = useState("");
  const [tab, setTab] = useState("Listings"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [deleting, setDeleting] = useState<string | null>(null);
  const mine = data.listings.filter((l) => l.seller_id === account.id),
    requests = data.requests.filter((r) => r.requester_id === account.id),
    complete = mine.filter(
      (l) => l.status === "sold" || l.status === "exchanged",
    );
  async function run(work: () => Promise<unknown>, message = "") {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await work();
      await refresh();
      setNotice(message);
    } catch (e) {
      setError(explain(e));
      await refresh();
    } finally {
      setBusy(false);
    }
  }
  function listingRow(l: Listing) {
    return (
      <div className="manage-row" key={l.id}>
        <div>
          <Link href={"/listings/" + l.id}>
            <strong>{l.title}</strong>
          </Link>
          <small>
            {asking(l)} · {stateLabel(l)}
          </small>
        </div>
        <div className="manage-actions">
          <select
            aria-label={"Status of " + l.title}
            value={l.status}
            disabled={busy}
            onChange={(e) =>
              void run(
                () => setStatus("listing", l.id, e.target.value, l.status),
                "Listing status updated.",
              )
            }
          >
            <option value="available">Available</option>
            <option value="reserved">Reserved</option>
            {l.kind === "sale" ? (
              <option value="sold">Sold</option>
            ) : (
              <option value="exchanged">Exchanged</option>
            )}
          </select>
          <Link className="text-btn" href={"/sell?edit=" + l.id}>
            Edit
          </Link>
          <button className="text-btn danger" onClick={() => setDeleting(l.id)}>
            Delete
          </button>
        </div>
        {deleting === l.id && (
          <div className="delete-check">
            <p>
              Delete this listing and its photos? Existing conversations will
              keep their history.
            </p>
            <button
              disabled={busy}
              className="btn danger"
              onClick={() =>
                void run(async () => {
                  await deleteListing(l);
                  setDeleting(null);
                }, "Listing deleted.")
              }
            >
              Delete listing
            </button>
            <button className="btn" onClick={() => setDeleting(null)}>
              Keep listing
            </button>
          </div>
        )}
      </div>
    );
  }
  return (
    <>
      <Heading
        title="Student dashboard"
        subtitle={
          account.full_name +
          " · " +
          data.hostels.find((h) => h.code === account.hostel_code)?.name +
          ` · User ID ${account.public_id}`
        }
        action={
          <div className="actions"><Link className="btn" href="/statistics">Market statistics</Link>
          <Link className="btn primary" href="/sell">
            Post an item
          </Link></div>
        }
      />
      <div className="metrics">
        {[
          ["My listings", mine.length],
          ["My requests", requests.length],
          ["My conversations", data.conversations.length],
          ["Completed", complete.length],
        ].map(([name, n]) => (
          <div key={name}>
            <strong>{n}</strong>
            <span>{name}</span>
          </div>
        ))}
      </div>
      <div className="tabs" aria-label="Dashboard sections">
        {["Listings", "Requests", "Messages", "Completed", "Profile"].map(
          (t) => (
            <button
              key={t}
              aria-pressed={t === tab}
              className={t === tab ? "on" : ""}
              onClick={() => {
                setTab(t);
                setError("");
                setNotice("");
                setDeleting(null);
              }}
            >
              {t}
            </button>
          ),
        )}
      </div>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      {(tab === "Listings" || tab === "Completed") && (
        <div className="panel">
          {(tab === "Listings" ? mine : complete).length ? (
            (tab === "Listings" ? mine : complete).map(listingRow)
          ) : (
            <Empty>
              {tab === "Listings"
                ? "You have no listings yet."
                : "No completed sales or exchanges yet."}
            </Empty>
          )}
        </div>
      )}
      {tab === "Requests" && (
        <>
          <div className="section-title">
            <h2>My requests</h2>
            <Link href="/requests/new">Post a request</Link>
          </div>
          <div className="panel">
            {requests.length ? (
              requests.map((r) => (
                <div className="manage-row" key={r.id}>
                  <div>
                    <strong>{r.title}</strong>
                    <small>
                      {r.budget_inr
                        ? "Up to " + rupees(r.budget_inr)
                        : "Open budget"}{" "}
                      · {r.status}
                    </small>
                  </div>
                  <div className="manage-actions">
                    <Link
                      className="text-btn"
                      href={"/requests/new?edit=" + r.id}
                    >
                      Edit
                    </Link>
                    <button
                      className="btn"
                      disabled={busy}
                      onClick={() =>
                        void run(
                          () =>
                            setStatus(
                              "request",
                              r.id,
                              r.status === "open" ? "fulfilled" : "open",
                            ),
                          "Request updated.",
                        )
                      }
                    >
                      {r.status === "open"
                        ? "Mark fulfilled"
                        : "Reopen request"}
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <Empty>You have no requests yet.</Empty>
            )}
          </div>
        </>
      )}
      {tab === "Messages" && (
        <div className="panel">
          {data.conversations.length ? (
            data.conversations.map((c) => (
              <div className="manage-row" key={c.id}>
                <Link href={"/messages/" + c.id}>
                  <strong>
                    {data.listings.find((l) => l.id === c.listing_id)?.title ||
                      data.requests.find((r) => r.id === c.request_id)?.title ||
                      c.archived_title}
                  </strong>
                  <small>Open conversation</small>
                </Link>
              </div>
            ))
          ) : (
            <Empty>No conversations yet.</Empty>
          )}
        </div>
      )}
      {tab === "Profile" && (
        <form
          key={account.id}
          className="editor panel"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void run(
              () =>
                updateProfile(
                  account.id,
                  String(f.get("name")).trim(),
                  String(f.get("hostel")),
                ),
              "Profile saved.",
            );
          }}
        >
          <h2>My profile {account.is_demo && <Demo />}</h2>
          <label>
            Full name
            <input
              name="name"
              required
              minLength={2}
              maxLength={80}
              defaultValue={account.full_name}
            />
          </label>
          <label>
            Hostel
            <select name="hostel" defaultValue={account.hostel_code}>
              {data.hostels.map((h) => (
                <option key={h.code} value={h.code}>
                  {h.name}
                </option>
              ))}
            </select>
          </label>
          <div className="profile-info">
            <strong>Thapar email</strong>
            <span>{account.email}</span>
          </div>
          <div className="profile-info">
            <strong>Private User ID</strong>
            <span>{account.public_id}</span>
          </div>
          {!classroom && account.is_demo && (
            <div className="profile-info">
              <strong>Sign in on another browser</strong>
              <span>Save a recovery code privately. Generating a code replaces any previous code.</span>
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => void run(async () => setRecoveryCode(await createDemoRecoveryCode()))}
              >
                Generate recovery code
              </button>
              {recoveryCode && <code role="status">{recoveryCode}</code>}
            </div>
          )}
          <div className="actions">
            <button className="btn primary" disabled={busy}>
              Save profile
            </button>
            {classroom && (
              <Link href="/login" className="btn">
                Switch profile
              </Link>
            )}
            <button
              type="button"
              className="text-btn"
              onClick={() =>
                void run(async () => {
                  await signOut();
                  router.push("/login");
                })
              }
            >
              {account.is_demo ? "Exit demo" : "Sign out"}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
