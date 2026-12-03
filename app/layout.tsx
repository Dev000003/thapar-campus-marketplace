import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/inter/wght.css";
import "./globals.css";
import { Provider } from "@/components/store";
import { Shell } from "@/components/shell";
export const metadata: Metadata = {
  title: "CampusX · Thapar University, Patiala",
  description: "Buy, sell and exchange within the TIET campus in Patiala.",
};
export default function Layout({ children }: { children: ReactNode }) {
  const theme =
    "try{var t=localStorage.getItem('tiet:theme');document.documentElement.dataset.theme=t||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch{}";
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: theme }} />
      </head>
      <body>
        <Provider>
          <Shell>{children}</Shell>
        </Provider>
      </body>
    </html>
  );
}
