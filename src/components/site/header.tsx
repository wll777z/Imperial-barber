"use client";
import { useState } from "react";
import { Menu, X, Crown } from "lucide-react";
import { BookingLauncher } from "@/features/booking/wizard";
import type { PublicContent } from "@/lib/domain";
export default function Header({ content }: { content: PublicContent }) {
  const [open, setOpen] = useState(false);
  const links = [
    ["Sobre", "#sobre"],
    ["Trabalhos", "#trabalhos"],
    ["Serviços", "#servicos"],
    ...(content.settings.showTeam ? [["Profissionais", "#equipe"]] : []),
    ["Contato", "#contato"],
  ];

  return (
    <>
      <a className="skip-to-content" href="#conteudo">
        Ir para o conteúdo
      </a>
      <div className="topbar">
        <Crown size={14} />
        <span>
          {content.settings.promotionActive
            ? content.settings.promotion
            : content.settings.topbarTagline}
        </span>
      </div>
      <header className="site-header">
        <div className="container header-inner">
          <a className="header-wordmark" href="#inicio">
            {content.settings.brandName}
          </a>
          <button
            className="menu-toggle"
            aria-label={open ? "Fechar menu" : "Abrir menu"}
            aria-expanded={open}
            aria-controls="imperial-navigation"
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
          <nav
            id="imperial-navigation"
            className={open ? "nav open" : "nav"}
            aria-label="Navegação principal"
          >
            {links.map(([label, href]) => (
              <a key={href} href={href} onClick={() => setOpen(false)}>
                {label}
              </a>
            ))}
          </nav>
          <BookingLauncher content={content} className="button header-book">
            {content.settings.headerCta}
          </BookingLauncher>
        </div>
      </header>
    </>
  );
}
