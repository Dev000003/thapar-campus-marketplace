"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowLeftRight,
  Camera,
  Heart,
  MapPin,
  MessageSquare,
  Upload,
} from "lucide-react";
import { asking, relativeTime, stateLabel } from "@/lib/types";
import type { Listing, ListingInput, RequestInput } from "@/lib/types";
import {
  gallery,
  openThread,
  photoUrls,
  removePhotos,
  savePost,
  uploadPhotos,
} from "@/lib/market";
import { Demo, Empty, Heading } from "./common";
import { useMarket, explain } from "./store";
export function Contact({
  entity,
  id,
  label,
}: {
  entity: "listing" | "request";
  id: string;
  label: string;
}) {
  const { refresh } = useMarket(),
    router = useRouter(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function contact() {
    setBusy(true);
    setError("");
    try {
      const thread = await openThread(entity, id);
      await refresh();
      router.push("/messages/" + thread);
    } catch (e) {
      setError(explain(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <button
        className="btn primary"
        disabled={busy}
        onClick={() => void contact()}
      >
        <MessageSquare size={16} />
        {busy ? "Opening…" : label}
      </button>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
export function Details({ id }: { id: string }) {
  const { data, photos, saved, toggleSaved } = useMarket(),
    l = data.listings.find((l) => l.id === id);
  const [images, setImages] = useState<string[]>([]),
    [index, setIndex] = useState(0),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setImages([]);
    setIndex(0);
    setError("");
    if (l)
      gallery(l)
        .then(async (paths) => {
          const urls = await photoUrls(paths);
          if (active) setImages(paths.map((p) => urls[p]).filter(Boolean));
        })
        .catch((e) => {
          if (active) setError(explain(e));
        });
    return () => {
      active = false;
    };
  }, [l]);
  if (!l)
    return (
      <Empty>
        Listing unavailable. <Link href="/browse">Browse the marketplace</Link>
      </Empty>
    );
  const student = data.students.find((s) => s.id === l.seller_id),
    hostel = data.hostels.find((h) => h.code === student?.hostel_code);
  const src =
    images[index] ||
    photos[l.cover_path || ""] ||
    (l.cover_path?.startsWith("demo/")
      ? "/catalog/" + l.cover_path.slice(5)
      : "");
  return (
    <>
      <Link className="back-link" href="/browse">
        All listings
      </Link>
      <div className="detail-grid">
        <div>
          <div className="detail-image">
            {src ? (
              <img src={src} alt={l.title + " · photograph " + (index + 1)} />
            ) : (
              <span className="no-photo">
                <Camera />
                No photograph supplied
              </span>
            )}
          </div>
          {images.length > 1 && (
            <div className="thumbs">
              {images.map((src, i) => (
                <button
                  key={src}
                  className={index === i ? "on" : ""}
                  onClick={() => setIndex(i)}
                  aria-label={"View photo " + (i + 1)}
                >
                  <img src={src} alt="" />
                </button>
              ))}
            </div>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
        <div className="detail-info">
          <div className="overline">
            {data.categories.find((c) => c.slug === l.category_slug)?.name}{" "}
            {l.is_demo && <Demo />}
          </div>
          <h1>{l.title}</h1>
          <div className="big-price">{asking(l)}</div>
          {l.exchange_for && (
            <p>
              <ArrowLeftRight size={15} /> Looking for {l.exchange_for}
            </p>
          )}
          <div className="badges">
            <span>{l.condition}</span>
            <span>{stateLabel(l)}</span>
          </div>
          <div className="detail-block">
            <h2>Description</h2>
            <p className="preserve">{l.description}</p>
          </div>
          <div className="seller">
            <strong>
              {student?.full_name} {student?.is_demo && <Demo />}
            </strong>
            <span>
              <MapPin size={14} />
              {hostel?.name} · {student && `User ID ${student.public_id} · `}{relativeTime(l.created_at)}
            </span>
          </div>
          <div className="actions">
            {l.seller_id === data.account?.id ? (
              <Link className="btn primary" href={"/sell?edit=" + l.id}>
                Edit listing
              </Link>
            ) : (
              l.status === "available" && (
                <Contact entity="listing" id={l.id} label="Contact seller" />
              )
            )}
            <button className="btn" onClick={() => toggleSaved(id)}>
              <Heart
                size={16}
                fill={saved.includes(id) ? "currentColor" : "none"}
              />
              {saved.includes(id) ? "Saved" : "Save item"}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
export function Composer({
  request = false,
  editId,
}: {
  request?: boolean;
  editId?: string;
}) {
  const { data, refresh } = useMarket(),
    router = useRouter();
  const listing =
    !request && editId ? data.listings.find((l) => l.id === editId) : undefined;
  const req =
      request && editId
        ? data.requests.find((r) => r.id === editId)
        : undefined,
    existing = listing || req;
  const [kind, setKind] = useState<"sale" | "exchange">(
      listing?.kind || "sale",
    ),
    [files, setFiles] = useState<File[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const ref = useRef(""),
    account = data.account!;
  if (
    editId &&
    (!existing ||
      (listing ? listing.seller_id : req?.requester_id) !== account.id)
  )
    return <Empty>You can edit your own posts from the dashboard.</Empty>;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const form = new FormData(e.currentTarget),
      value = (name: string) => String(form.get(name) || "").trim();
    const id = editId || (ref.current ||= crypto.randomUUID()),
      base = {
        id,
        title: value("title"),
        description: value("description"),
        category_slug: value("category"),
      };
    let staged: string[] = [],
      committed = false;
    try {
      if (request) {
        const input: RequestInput = {
          ...base,
          budget_inr: value("budget") ? Number(value("budget")) : null,
        };
        await savePost("request", input, Boolean(editId), existing?.revision);
        committed = true;
        await refresh();
        router.push("/requests?focus=" + id);
      } else {
        staged = await uploadPhotos(files, account.id, id);
        const input: ListingInput = {
          ...base,
          kind,
          condition: value("condition") as Listing["condition"],
          price_inr: kind === "sale" ? Number(value("price")) : null,
          exchange_for: kind === "exchange" ? value("exchange") : null,
          cover_path: staged[0] || listing?.cover_path || null,
        };
        const oldPaths =
          listing && staged.length
            ? (await gallery(listing)).filter(
                (p) => !p.startsWith("demo/") && !staged.includes(p),
              )
            : [];
        await savePost("listing", input, Boolean(editId), existing?.revision);
        committed = true;
        if (oldPaths.length) await removePhotos(oldPaths);
        await refresh();
        router.push("/listings/" + id);
      }
    } catch (e) {
      // Only remove staged files if a follow-up read confirms the write did not commit.
      if (!committed && staged.length) {
        try {
          const { snapshot } = await import("@/lib/market");
          const row = (await snapshot()).listings.find((l) => l.id === id);
          if (!row || row.cover_path !== staged[0]) await removePhotos(staged);
        } catch {}
      }
      setError(
        committed
          ? "Post saved. Gallery cleanup needs a retry: " + explain(e)
          : explain(e),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Heading
        title={
          editId
            ? request
              ? "Edit request"
              : "Edit listing"
            : request
              ? "Post a campus request"
              : "Sell or exchange an item"
        }
        subtitle={
          request
            ? "Describe what you need and the most you want to spend."
            : "Arrange payment or a swap directly with another student."
        }
      />
      <form className="editor panel" onSubmit={submit}>
        {!request && (
          <fieldset className="segmented">
            <legend>Listing type</legend>
            {(["sale", "exchange"] as const).map((k) => (
              <label key={k}>
                <input
                  type="radio"
                  name="kind"
                  checked={kind === k}
                  onChange={() => setKind(k)}
                />
                {k === "sale" ? "For sale" : "For exchange"}
              </label>
            ))}
          </fieldset>
        )}
        <label>
          {request ? "What do you need?" : "Item title"}
          <input
            required
            name="title"
            minLength={3}
            maxLength={90}
            defaultValue={existing?.title}
            placeholder={
              request
                ? "Scientific calculator under ₹500"
                : "e.g. 21-speed campus bicycle"
            }
          />
        </label>
        <div className="form-pair">
          <label>
            Category
            <select
              name="category"
              required
              defaultValue={existing?.category_slug || ""}
            >
              <option disabled value="">
                Select category
              </option>
              {data.categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          {!request && (
            <label>
              Condition
              <select
                name="condition"
                defaultValue={listing?.condition || "Good"}
              >
                {["Like new", "Good", "Fair"].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          )}
        </div>
        {request ? (
          <label>
            Maximum budget in ₹ (optional)
            <input
              name="budget"
              type="number"
              min={1}
              max={10000000}
              step="1"
              defaultValue={req?.budget_inr ?? ""}
            />
          </label>
        ) : kind === "sale" ? (
          <label>
            Asking price in ₹
            <input
              name="price"
              type="number"
              min={1}
              max={10000000}
              step="1"
              required
              defaultValue={listing?.price_inr ?? ""}
            />
          </label>
        ) : (
          <label>
            What would you exchange it for?
            <input
              name="exchange"
              minLength={2}
              maxLength={140}
              required
              defaultValue={listing?.exchange_for ?? ""}
            />
          </label>
        )}
        <label>
          Description
          <textarea
            name="description"
            required
            minLength={8}
            maxLength={2500}
            rows={4}
            defaultValue={existing?.description}
            placeholder={
              request
                ? "Mention size, edition or other details."
                : "Describe the item, its condition and what is included."
            }
          />
        </label>
        {!request && (
          <label className="upload">
            <span>
              <Upload size={18} />{" "}
              {editId ? "Replace photographs" : "Product photographs"}
            </span>
            <small>
              Up to four JPEG, PNG or WebP files, 5 MB each. The first is the
              cover.{editId ? " Leave empty to keep the current gallery." : ""}
            </small>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setFiles(Array.from(e.target.files || []))}
            />
          </label>
        )}
        {error && (
          <p role="alert" className="notice error">
            {error}
          </p>
        )}
        <div className="actions">
          <button className="btn primary" disabled={busy}>
            {busy
              ? "Saving…"
              : editId
                ? "Save changes"
                : request
                  ? "Post request"
                  : "Publish listing"}
          </button>
          <Link className="btn" href="/dashboard">
            Cancel
          </Link>
        </div>
      </form>
    </>
  );
}
