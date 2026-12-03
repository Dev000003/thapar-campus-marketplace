"use client";
import Link from "next/link";
import {Heading} from "./common";
import {useMarket} from "./store";
export function SettingsScreen(){const {data}=useMarket();return <><Heading title="Settings" subtitle="Manage your campus profile and preferences."/><section className="editor panel"><h2>Campus account</h2><p>{data.account?.full_name} · {data.account?.email}</p><p>Hostel: {data.hostels.find(h=>h.code===data.account?.hostel_code)?.name}</p><div className="actions"><Link className="btn primary" href="/dashboard">Edit profile</Link><Link className="btn" href="/saved">View saved items</Link></div></section></>}
