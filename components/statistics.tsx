"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { stats } from "@/lib/market";
import type { Stats } from "@/lib/market";
import { rupees } from "@/lib/types";
import { Heading } from "./common";
import { useMarket, explain } from "./store";
export function Statistics() {
  const { data } = useMarket(),
    [values, setValues] = useState<Stats | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    stats()
      .then((v) => {
        if (live) setValues(v);
      })
      .catch((e) => {
        if (live) setError(explain(e));
      });
    return () => {
      live = false;
    };
  }, [data.listings]);
  const t = values?.totals;
  return (
    <>
      <Heading
        title="Market statistics"
        subtitle="Campus inventory, asking prices and completed sales or exchanges."
      />
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {values && t ? (
        <>
          <div className="metrics">
            {[
              ["Total listings", t.listings],
              [
                "Average asking price",
                t.average_inr === null ? "—" : rupees(t.average_inr),
              ],
              ["Sold", t.sold],
              ["Exchanged", t.exchanged],
            ].map(([label, value]) => (
              <div key={label}>
                <strong>{value}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
          <p className="small-note">
            Counts include every listing status. Average prices use sale
            listings with a rupee amount. Deleted posts are excluded.
          </p>
          <div className="stats-grid">
            <section>
              <h2>Popular categories</h2>
              <table>
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Listings</th>
                    <th>Avg. price</th>
                  </tr>
                </thead>
                <tbody>
                  {values.categories.map((c) => (
                    <tr key={c.slug}>
                      <td>
                        <Link href={"/browse?category=" + c.slug}>
                          {c.name}
                        </Link>
                      </td>
                      <td>{c.listings}</td>
                      <td>
                        {c.average_inr === null ? "—" : rupees(c.average_inr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <section>
              <h2>Listings by hostel</h2>
              <table>
                <thead>
                  <tr>
                    <th>Hostel</th>
                    <th>Listings</th>
                  </tr>
                </thead>
                <tbody>
                  {values.hostels.map((h) => (
                    <tr key={h.code}>
                      <td>
                        <Link href={"/browse?hostel=" + h.code}>{h.name}</Link>
                      </td>
                      <td>{h.listings}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
        </>
      ) : (
        !error && <p>Loading statistics…</p>
      )}
    </>
  );
}
