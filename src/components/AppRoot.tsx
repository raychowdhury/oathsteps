"use client";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { getProfile } from "@/lib/store/repo";
import { useStoreRevision } from "@/lib/store/events";
import { useData } from "@/lib/store/useData";
import { ToastProvider } from "./Overlay";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { SwRegister } from "./SwRegister";

function subscribeDark(cb: () => void) {
  const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
  mq?.addEventListener?.("change", cb);
  return () => mq?.removeEventListener?.("change", cb);
}
const systemDark = () => Boolean(window.matchMedia?.("(prefers-color-scheme: dark)").matches);
const serverDark = () => false;

/** `.o-app` root: design tokens, appearance, text size and reduced-motion flags, toasts, service worker. */
export function AppRoot({ children }: { children: ReactNode }) {
  const rev = useStoreRevision();
  const sysDark = useSyncExternalStore(subscribeDark, systemDark, serverDark);
  const { data: profile } = useData(getProfile);
  const theme = profile?.theme ?? "system";
  const dark = theme === "dark" || (theme === "system" && sysDark);
  useEffect(() => {
    getProfile()
      .then((p) => {
        document.documentElement.lang = p.studyLanguage === "bn" ? "bn" : "en";
        document.documentElement.dataset.textSize = p.textSize;
        document.documentElement.dataset.reduceMotion = String(p.reduceMotion);
      })
      .catch(() => {});
  }, [rev]);
  useEffect(() => {
    document.documentElement.classList.toggle("o-dark-page", dark);
    document.documentElement.classList.toggle("o-light-page", !dark);
    for (const m of document.querySelectorAll('meta[name="theme-color"]')) m.setAttribute("content", dark ? "#172530" : "#FFFFFF");
  }, [dark]);
  return (
    <div className={`o-app ${dark ? "o-dark" : ""} ${profile?.reduceMotion ? "o-rm" : ""}`} id="o-app">
      <LanguageProvider language={profile?.studyLanguage}><ToastProvider>{children}</ToastProvider></LanguageProvider>
      <SwRegister />
    </div>
  );
}
