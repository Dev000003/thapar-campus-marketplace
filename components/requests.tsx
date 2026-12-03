"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { MapPin, Plus } from "lucide-react";
import { matches } from "@/lib/market";
import { asking, rupees } from "@/lib/types";
import type { CampusRequest, Listing } from "@/lib/types";
import { useMarket, explain } from "./store";
import { Demo, Empty, Heading } from "./common";
import { Contact } from "./posts";
function MatchList({ id, revision }: { id: string; revision: number }) {
  const {data} = useMarket();
  const [rows, setRows] = useState<Listing[] | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    setRows(null);
    setError("");
    matches(id)
      .then((v) => {
        if (live) setRows(v);
      })
      .catch((e) => {
        if (live) setError(explain(e));
      });
    return () => {
      live = false;
    };
  }, [id, revision, data.listings]);
  return (
    <div className="matches">
      <strong>Matching listings</strong>
      {error ? (
        <p role="alert">{error}</p>
      ) : rows === null ? (
        <small>Finding matches…</small>
      ) : rows.length ? (
        <ul>
          {rows.map((l) => (
            <li key={l.id}>
              <Link href={"/listings/" + l.id}>
                {l.title} <b>{asking(l)}</b>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <small>
          No available listings match the category, keywords and budget yet.
        </small>
      )}
    </div>
  );
}
function RequestRow({ r, focus }: { r: CampusRequest; focus: boolean }) {
  const { data } = useMarket(),
    owner = data.students.find((s) => s.id === r.requester_id),
    hall = data.hostels.find((h) => h.code === owner?.hostel_code)?.name;
  return (
    <article className={"request panel " + (focus ? "focus-row" : "")}>
      <div className="overline">
        {data.categories.find((c) => c.slug === r.category_slug)?.name}{" "}
        {r.is_demo && <Demo />}
      </div>
      <div className="request-title">
        <h2>{r.title}</h2>
        <strong>
          {r.budget_inr ? "Up to " + rupees(r.budget_inr) : "Open budget"}
        </strong>
      </div>
      <p className="preserve">{r.description}</p>
      <div className="location">
        <MapPin size={14} />
        {hall} · {owner?.full_name} · {owner && `User ID ${owner.public_id} · `}
        {r.status === "open" ? "Open" : "Fulfilled"}
      </div>
      {r.status === "open" && <MatchList id={r.id} revision={r.revision} />}
      <div className="actions">
        {r.requester_id === data.account?.id ? (
          <Link className="btn" href={"/requests/new?edit=" + r.id}>
            Edit my request
          </Link>
        ) : (
          r.status === "open" && (
            <Contact entity="request" id={r.id} label="Contact requester" />
          )
        )}
      </div>
    </article>
  );
}
export function Requests() {
  const { data } = useMarket(),
    [state, setState] = useState("open"),
    focus = useSearchParams().get("focus");
  const list = data.requests
    .filter((r) => state === "all" || r.status === state)
    .sort((a, b) => Number(b.id === focus) - Number(a.id === focus));
  return (
    <>
      <Heading
        title="Campus requests"
        subtitle="See what fellow students need and which listings fit their budget."
        action={
          <Link className="btn primary" href="/requests/new">
            <Plus size={16} />
            Post a request
          </Link>
        }
      />
      <div className="section-title">
        <h2>{list.length} requests</h2>
        <select
          aria-label="Request status"
          value={state}
          onChange={(e) => setState(e.target.value)}
        >
          <option value="open">Open requests</option>
          <option value="fulfilled">Fulfilled requests</option>
          <option value="all">All requests</option>
        </select>
      </div>
      <div className="request-grid">
        {list.map((r) => (
          <RequestRow key={r.id} r={r} focus={r.id === focus} />
        ))}
      </div>
      {!list.length && <Empty>No requests with this status.</Empty>}
    </>
  );
}
