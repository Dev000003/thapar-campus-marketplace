"use client";
import Link from "next/link";
import {
  Armchair,
  ArrowLeftRight,
  BedSingle,
  Bike,
  BookOpen,
  Box,
  Dumbbell,
  FlaskConical,
  Heart,
  Image as ImageIcon,
  Laptop,
  MapPin,
  Search,
  Shirt,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ReactNode } from "react";
import type { Listing } from "@/lib/types";
import { asking, stateLabel } from "@/lib/types";
import { classroom } from "@/lib/market";
import { useMarket } from "./store";
const icons = {
  books: BookOpen,
  electronics: Laptop,
  furniture: Armchair,
  cycles: Bike,
  lab: FlaskConical,
  hostel: BedSingle,
  sports: Dumbbell,
  clothing: Shirt,
};
export function CatIcon({ slug, size = 23 }: { slug: string; size?: number }) {
  const I = icons[slug as keyof typeof icons] || Box;
  return <I size={size} strokeWidth={1.5} />;
}
export const Demo = () => <span className="demo-tag">Demo</span>;
export function Heading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
export function Gate({ children }: { children: ReactNode }) {
  const { data, loading, error } = useMarket();
  if (loading)
    return (
      <div className="empty" role="status">
        Opening the marketplace…
      </div>
    );
  if (error) return null;
  if (!data.account)
    return (
      <div className="gate">
        <h2>Open the campus marketplace</h2>
        <p>
          {classroom
            ? "Enter a fictional profile with an @thapar.edu demo email to try the project."
            : "Sign in with your confirmed TIET email to browse and contact students."}
        </p>
        <Link className="btn primary" href="/login">
          {classroom ? "Create a demo profile" : "Sign in"}
        </Link>
      </div>
    );
  return <>{children}</>;
}
export function SearchBox() {
  const router = useRouter(),
    [q, setQ] = useState("");
  return (
    <form
      className="hero-search"
      onSubmit={(e) => {
        e.preventDefault();
        router.push("/browse" + (q ? "?q=" + encodeURIComponent(q) : ""));
      }}
    >
      <Search size={18} />
      <input
        aria-label="Search marketplace"
        placeholder="Search cycles, books, calculators…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <button type="submit">Search</button>
    </form>
  );
}
export function Cards({ list }: { list: Listing[] }) {
  return (
    <div className="cards">
      {list.map((l) => (
        <Card key={l.id} item={l} />
      ))}
    </div>
  );
}
export function Card({ item: l }: { item: Listing }) {
  const { data, photos, saved, toggleSaved } = useMarket(),
    s = data.students.find((s) => s.id === l.seller_id),
    h = data.hostels.find((h) => h.code === s?.hostel_code);
  const c = data.categories.find((c) => c.slug === l.category_slug)?.name,
    src = l.cover_path?.startsWith("demo/")
      ? "/catalog/" + l.cover_path.slice(5)
      : photos[l.cover_path || ""];
  return (
    <article className="card">
      <Link
        className="card-photo"
        href={"/listings/" + l.id}
        aria-label={"View " + l.title}
      >
        {src ? (
          <img src={src} alt={l.title} loading="lazy" />
        ) : (
          <span className="no-photo">
            <ImageIcon size={25} />
            No photograph
          </span>
        )}
      </Link>
      <button
        className={"heart " + (saved.includes(l.id) ? "selected" : "")}
        aria-label={(saved.includes(l.id) ? "Unsave " : "Save ") + l.title}
        aria-pressed={saved.includes(l.id)}
        onClick={() => toggleSaved(l.id)}
      >
        <Heart
          size={16}
          fill={saved.includes(l.id) ? "currentColor" : "none"}
        />
      </button>
      <div className="card-body">
        <div className="card-type">
          <span>{c}</span>
          {l.is_demo && <Demo />}
        </div>
        <Link href={"/listings/" + l.id}>
          <h3>{l.title}</h3>
        </Link>
        <div className="card-price">
          {l.kind === "exchange" && <ArrowLeftRight size={15} />} {asking(l)}
        </div>
        <div className="condition">
          {l.condition}
          {l.status !== "available" && " · " + stateLabel(l)}
        </div>
        <div className="location">
          <MapPin size={13} />
          {h?.name}
        </div>
      </div>
    </article>
  );
}
