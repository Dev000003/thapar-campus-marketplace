"use client";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import type { Listing } from "@/lib/types";
import { searchListings } from "@/lib/market";
import { useMarket, explain } from "./store";
import { Cards, CatIcon, Empty, Heading } from "./common";
export function Directory({ hostels }: { hostels: boolean }) {
  const { data } = useMarket();
  const count = (code: string) =>
    data.listings.filter(
      (l) =>
        ["available", "reserved"].includes(l.status) &&
        (hostels
          ? data.students.find((s) => s.id === l.seller_id)?.hostel_code ===
            code
          : l.category_slug === code),
    ).length;
  return (
    <>
      <Heading
        title={hostels ? "Browse by hostel" : "Browse by category"}
        subtitle={
          hostels
            ? "Choose a hall to see items listed by its residents."
            : "Choose a category to explore the campus inventory."
        }
      />
      {(hostels ? ["Boys", "Girls"] : ["Categories"]).map((group) => (
        <section key={group}>
          <div className="section-title">
            <h2>
              {hostels
                ? group === "Boys"
                  ? "Boys’ hostels"
                  : "Girls’ hostels"
                : group}
            </h2>
          </div>
          <div className="directory">
            {(hostels
              ? data.hostels
                  .filter((h) => h.residence_group === group)
                  .map((h) => ({
                    key: h.code,
                    title: h.name,
                    sub: h.former_name,
                  }))
              : data.categories.map((c) => ({
                  key: c.slug,
                  title: c.name,
                  sub: "",
                }))
            ).map((row) => (
              <Link
                key={row.key}
                href={
                  "/browse?" +
                  (hostels ? "hostel" : "category") +
                  "=" +
                  encodeURIComponent(row.key)
                }
              >
                {hostels ? (
                  <span className="hall-code">{row.key}</span>
                ) : (
                  <CatIcon slug={row.key} />
                )}
                <div>
                  <strong>{row.title}</strong>
                  <small>
                    {row.sub}
                    {row.sub && " · "}
                    {count(row.key)} listings
                  </small>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
export function Browse() {
  const { data } = useMarket(),
    params = useSearchParams(),
    router = useRouter(),
    query = params.toString(),
    [items, setItems] = useState<Listing[]>([]),
    [busy, setBusy] = useState(true),
    [error, setError] = useState("");
  const [text, setText] = useState(params.get("q") || ""),
    [min, setMin] = useState(params.get("min") || ""),
    [max, setMax] = useState(params.get("max") || "");
  useEffect(() => {
    setText(params.get("q") || "");
    setMin(params.get("min") || "");
    setMax(params.get("max") || "");
  }, [params]);
  function navigate(fields: Record<string, string>) {
    const next = new URLSearchParams(query);
    for (const [k, v] of Object.entries(fields)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    router.replace("/browse" + (next.size ? "?" + next : ""), {
      scroll: false,
    });
  }
  useEffect(() => {
    let active = true;
    setBusy(true);
    setError("");
    const p = new URLSearchParams(query);
    const number = (k: string) => {
      const s = p.get(k);
      return s && /^\d{1,8}$/.test(s) ? Number(s) : null;
    };
    const low = number("min"),
      high = number("max");
    if (low !== null && high !== null && low > high) {
      setError("Minimum price exceeds maximum price.");
      setBusy(false);
      return;
    }
    searchListings({
      query: p.get("q") || "",
      category: p.get("category") || "",
      hostel: p.get("hostel") || "",
      kind: p.get("kind") || "",
      min: low,
      max: high,
      sort: p.get("sort") || "newest",
    })
      .then((rows) => {
        if (active) setItems(rows);
      })
      .catch((e) => {
        if (active) setError(explain(e));
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [query, data.listings]);
  return (
    <>
      <Heading
        title="Browse listings"
        subtitle="Search the items available to buy or exchange on campus."
      />
      <form
        className="filter-form"
        onSubmit={(e) => {
          e.preventDefault();
          navigate({ q: text.trim(), min, max });
        }}
      >
        <div className="filter-search">
          <Search size={18} />
          <input
            aria-label="Search listings"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Search by item or keyword"
          />
        </div>
        <label>
          Min ₹
          <input
            type="number"
            min="0"
            max="10000000"
            step="1"
            value={min}
            onChange={(e) => setMin(e.target.value)}
          />
        </label>
        <label>
          Max ₹
          <input
            type="number"
            min="0"
            max="10000000"
            step="1"
            value={max}
            onChange={(e) => setMax(e.target.value)}
          />
        </label>
        <button className="btn primary">Apply</button>
      </form>
      <div className="filter-bar">
        <span>
          <SlidersHorizontal size={17} /> Filters
        </span>
        <select
          aria-label="Category"
          value={params.get("category") || ""}
          onChange={(e) => navigate({ category: e.target.value })}
        >
          <option value="">All categories</option>
          {data.categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Hostel"
          value={params.get("hostel") || ""}
          onChange={(e) => navigate({ hostel: e.target.value })}
        >
          <option value="">All hostels</option>
          {data.hostels.map((h) => (
            <option key={h.code} value={h.code}>
              {h.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Listing type"
          value={params.get("kind") || ""}
          onChange={(e) => navigate({ kind: e.target.value })}
        >
          <option value="">Sale or exchange</option>
          <option value="sale">For sale</option>
          <option value="exchange">For exchange</option>
        </select>
        {query && (
          <Link className="text-btn" href="/browse">
            Reset filters
          </Link>
        )}
      </div>
      <div className="section-title">
        <h2 aria-live="polite">
          {busy
            ? "Searching…"
            : items.length + (items.length === 1 ? " listing" : " listings")}
        </h2>
        <select
          aria-label="Sort listings"
          value={params.get("sort") || "newest"}
          onChange={(e) => navigate({ sort: e.target.value })}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="price_asc">Price · low to high</option>
          <option value="price_desc">Price · high to low</option>
        </select>
      </div>
      {error ? (
        <p className="notice error" role="alert">
          {error}
        </p>
      ) : (
        !busy &&
        (items.length ? (
          <Cards list={items} />
        ) : (
          <Empty>
            No items match these filters.{" "}
            <Link href="/browse">Clear filters</Link>
          </Empty>
        ))
      )}
    </>
  );
}
