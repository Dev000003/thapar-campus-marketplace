"use client";
import { useSearchParams } from "next/navigation";
import { SettingsScreen } from "./settings";
import { Statistics } from "./statistics";
import { Home } from "./home";
import { Browse, Directory } from "./browse";
import { Auth } from "./auth";
import { Details, Composer } from "./posts";
import { Dashboard } from "./dashboard";
import { Messages } from "./messages";
import { Requests } from "./requests";

import { Cards, Empty, Gate, Heading } from "./common";
import { useMarket } from "./store";
export function Screen({ parts }: { parts: string[] }) {
  const [page, sub] = parts,
    params = useSearchParams(),
    { data, saved } = useMarket();
  if (!page) return <Home />;
  if (page === "register" || page === "login")
    return <Auth key={page} register={page === "register"} />;
  const editId = params.get("edit") || undefined;
  let content;
  switch (page) {
    case "browse":
      content = sub ? <Directory hostels={sub === "hostels"} /> : <Browse />;
      break;
    case "listings":
      content = <Details id={sub} />;
      break;
    case "sell":
      content = <Composer key={editId || "sell"} editId={editId} />;
      break;
    case "requests":
      content =
        sub === "new" ? (
          <Composer key={editId || "request"} request editId={editId} />
        ) : (
          <Requests />
        );
      break;
    case "messages":
      content = <Messages thread={sub} />;
      break;
    case "settings":
      content = <SettingsScreen />;
      break;
    case "statistics":
      content = <Statistics />;
      break;
    case "dashboard":
      content = <Dashboard />;
      break;
    case "saved": {
      const items = data.listings.filter((l) => saved.includes(l.id));
      content = (
        <>
          <Heading
            title="Saved items"
            subtitle="Your bookmarks on this browser."
          />
          {items.length ? (
            <Cards list={items} />
          ) : (
            <Empty>Use the heart on a listing to save it here.</Empty>
          )}
        </>
      );
      break;
    }
  }
  return <Gate>{content}</Gate>;
}
