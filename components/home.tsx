"use client";

import Link from "next/link";
import { useState } from "react";
import { Hand, LayoutGrid, Plus, SlidersHorizontal, Tag } from "lucide-react";
import { Cards, Empty, Gate } from "./common";
import { Contact } from "./posts";
import { useMarket } from "./store";
import { rupees } from "@/lib/types";

const categories = [
  { label: "All categories", key: "", image: null },
  { label: "Books", key: "books", image: "/catalog/icon-books.webp" },
  { label: "Electronics", key: "electronics", image: "/catalog/icon-electronics.webp" },
  { label: "Cycles", key: "cycles", image: "/catalog/icon-cycles.webp" },
  { label: "Hostel essentials", key: "hostel", image: "/catalog/icon-hostel.webp" },
  { label: "Furniture", key: "furniture", image: "/catalog/icon-furniture.webp" },
  { label: "Calculators", key: "calculators", image: "/catalog/icon-calculator.webp" },
] as const;

export function Home() {
  const { data } = useMarket();
  const [filter, setFilter] = useState("");
  const [tab, setTab] = useState<"sale" | "requests">("sale");
  const categoryFits = (slug: string, title: string) =>
    !filter || (filter === "calculators"
      ? slug === "lab" && /calculator/i.test(title)
      : slug === filter);
  const listings = data.listings.filter(item =>
    item.status === "available" && categoryFits(item.category_slug, item.title)
  );
  const requests = data.requests.filter(item =>
    item.status === "open" && categoryFits(item.category_slug, item.title)
  );

  return <>
    <nav className="cx-cats" aria-label="Shop by category">
      {categories.map(category => <button
        key={category.key}
        type="button"
        aria-pressed={filter === category.key}
        onClick={() => setFilter(category.key)}
      >
        {category.image
          ? <img src={category.image} alt="" aria-hidden="true" />
          : <LayoutGrid size={29} strokeWidth={1.7} aria-hidden="true" />}
        <span>{category.label}</span>
      </button>)}
    </nav>

    <section className="hero cx-hero">
      <img className="campus-photo" src="/tiet-campus.webp" alt="Red academic buildings at Thapar University, Patiala" />
      <div className="hero-content">
        <p className="cx-overline">THAPAR INSTITUTE / PATIALA</p>
        <h1>Buy, sell &amp;<br />exchange on campus.</h1>
        <p className="cx-hero-sub">Find pre-owned books, gadgets and everyday essentials from students across Thapar.</p>
        <div className="actions">
          <Link className="btn primary" href="/sell"><Plus size={18} />Post a listing</Link>
          <Link className="btn" href="/requests/new"><Plus size={18} />Post a request</Link>
        </div>
      </div>
    </section>

    <div className="cx-home-tabs">
      <div role="tablist" aria-label="Marketplace view">
        <button type="button" role="tab" aria-selected={tab === "sale"} onClick={() => setTab("sale")}><Tag size={18} />For sale</button>
        <button type="button" role="tab" aria-selected={tab === "requests"} onClick={() => setTab("requests")}><Hand size={18} />Requests</button>
      </div>
      <Link className="btn" href="/browse"><SlidersHorizontal size={16} />Filters</Link>
    </div>

    <Gate>
      <section className="cx-inventory">
        <div className="section-title">
          <h2>{tab === "sale" ? "Latest listings" : "Campus requests"} <span className="cx-count">{tab === "sale" ? listings.length : requests.length}</span></h2>
          <Link href={tab === "sale" ? "/browse" : "/requests"}>View all</Link>
        </div>
        {tab === "sale"
          ? (listings.length
            ? <Cards list={listings.slice(0, 12)} />
            : <Empty>No available listings in this category.</Empty>)
          : (requests.length
            ? <div className="cx-request-cards">{requests.slice(0, 12).map(request => <article className="panel" key={request.id}>
                <small>{data.categories.find(category => category.slug === request.category_slug)?.name}</small>
                <h3>{request.title}</h3>
                <p>{request.description}</p>
                <strong>{request.budget_inr ? "Up to " + rupees(request.budget_inr) : "Open budget"}</strong>
                {request.requester_id !== data.account?.id && <Contact entity="request" id={request.id} label="Contact requester" />}
                <Link href="/requests">View requests</Link>
              </article>)}</div>
            : <Empty>No open requests in this category.</Empty>)}
      </section>
    </Gate>
  </>;
}
