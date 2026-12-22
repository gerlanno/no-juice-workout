// Créditos do autor — o NOJUICE Workout é um projeto open source do
// Gerlanno Harrisson (GG Services). Footer discreto + tela "Sobre".
import { AtSign, Github, Instagram } from "lucide-react";
import { logoNojuice } from "./assets/logo";
import { Sheet, SheetHead } from "./shared";

export const AUTHOR = {
  name: "Gerlanno Harrisson",
  studio: "GG Services",
  handle: "@gerlanno.h",
  threads: "https://www.threads.net/@gerlanno.h",
  instagram: "https://www.instagram.com/gerlanno.h",
  repo: "https://github.com/gerlanno/no-juice-workout",
};

function SocialLinks({ labeled = false }: { labeled?: boolean }) {
  return (
    <span className={labeled ? "social-links labeled" : "social-links"}>
      <a
        href={AUTHOR.threads}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Threads de ${AUTHOR.name} (${AUTHOR.handle})`}
        title={`Threads ${AUTHOR.handle}`}
      >
        <AtSign aria-hidden="true" />
        {labeled ? <span>Threads {AUTHOR.handle}</span> : null}
      </a>
      <a
        href={AUTHOR.instagram}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Instagram de ${AUTHOR.name} (${AUTHOR.handle})`}
        title={`Instagram ${AUTHOR.handle}`}
      >
        <Instagram aria-hidden="true" />
        {labeled ? <span>Instagram {AUTHOR.handle}</span> : null}
      </a>
    </span>
  );
}

/** Linha discreta de crédito, usada no login e no rodapé das telas. */
export function CreditFooter({ onAbout }: { onAbout: () => void }) {
  return (
    <div className="credit-footer">
      <span>
        Desenvolvido por <b>{AUTHOR.name}</b> · {AUTHOR.studio}
      </span>
      <SocialLinks />
      <button type="button" className="credit-about" onClick={onAbout}>
        Sobre
      </button>
    </div>
  );
}

export function AboutModal({ onClose }: { onClose: () => void }) {
  return (
    <Sheet onClose={onClose} label="Sobre o NOJUICE Workout">
      <SheetHead title="Sobre" onClose={onClose} />
      <img className="about-logo" src={logoNojuice} alt="NOJUICE Workout" draggable={false} />
      <p className="about-text">
        App de musculação pra registrar teu treino: rotinas, séries com carga e
        repetições, biblioteca de exercícios com vídeo e progresso. Projeto open
        source — usa, adapta e compartilha, mantendo os créditos.
      </p>
      <div className="about-author">
        <small>Desenvolvido por</small>
        <b>
          {AUTHOR.name} <span>· {AUTHOR.studio}</span>
        </b>
        <SocialLinks labeled />
      </div>
      <a
        className="btn btn-ghost btn-block about-repo"
        href={AUTHOR.repo}
        target="_blank"
        rel="noopener noreferrer"
      >
        <Github aria-hidden="true" />
        Código no GitHub
      </a>
      <p className="about-credit">
        Dados de exercícios:{" "}
        <a href="https://movekit.com" target="_blank" rel="noopener noreferrer">
          MoveKit
        </a>{" "}
        (CC BY 4.0)
      </p>
    </Sheet>
  );
}
