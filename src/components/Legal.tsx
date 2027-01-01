"use client";
import { useI18n } from "@/i18n/LanguageProvider";
import Link from "next/link";
import type { ReactNode } from "react";
import type { LegalInfo } from "@/server/legal";
import { Screen } from "@/components/Screen";
import { ContactSection, LegalIntro, PrivacySections, TermsSections } from "@/components/LegalText";

function Shell({ title, legal, children }: { title: string; legal: LegalInfo; children: ReactNode }) {
  const { language, tr } = useI18n();
  return (
    <Screen title={title} tab="today" back="/" showTabs={false} showSettings={false}>
      <div className="o-page o-narrow o-legal">
        {language === "bn" && (
          <div className="o-card o-card-guide" role="note" lang="bn" data-testid="legal-english-only">
            {tr("This page is in English. The English text is the one that applies; a Bangla translation has not been made.")}
          </div>
        )}
        <LegalIntro title={title} legal={legal} />
        {children}
        <ContactSection legal={legal} />
        <p className="o-meta">
          <Link href="/privacy">{tr("Privacy notice")}</Link> · <Link href="/terms">{tr("Terms of use")}</Link>
        </p>
      </div>
    </Screen>
  );
}

export function PrivacyNotice({ legal }: { legal: LegalInfo }) {
  return (
    <Shell title="Privacy notice" legal={legal}>
      <PrivacySections legal={legal} />
    </Shell>
  );
}

export function TermsOfUse({ legal }: { legal: LegalInfo }) {
  return (
    <Shell title="Terms of use" legal={legal}>
      <TermsSections legal={legal} />
    </Shell>
  );
}
