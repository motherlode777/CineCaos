import { useState, useEffect } from "react";

const FUNNY_MESSAGES = [
  "Convencendo a IA de que isso é arte...",
  "Acordando o diretor de fotografia digital...",
  "Pintando pixel por pixel com glitter cósmico...",
  "Renderizando atuações dignas do Oscar™️ paralelo...",
  "Negociando direitos autorais com a musa inspiradora...",
  "Ajustando o foco da câmera mental da IA...",
  "Bordando cada sombra com paciência de mosteiro...",
  "Conferindo se o roteiro faz sentido (spoiler: não faz)...",
  "Lubrificando os neurônios sintéticos...",
  "Avisando os atores de pixel sobre a próxima cena...",
];

export default function Generation({ count }) {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      setIdx((i) => (i + 1) % FUNNY_MESSAGES.length);
    }, 2200);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-lg w-full text-center animate-fade-in">
        <div className="relative mx-auto h-32 w-32 mb-8">
          <div className="absolute inset-0 rounded-full border-4 border-slate-800" />
          <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-fuchsia-500 border-r-amber-400 animate-spin-slow" />
          <div className="absolute inset-0 flex items-center justify-center text-5xl">
            🎬
          </div>
        </div>
        <h2 className="font-display text-4xl text-amber-300 mb-3">
          Gerando as cenas...
        </h2>
        <p className="text-slate-300 min-h-[1.5rem] transition" key={idx}>
          <span className="animate-fade-in inline-block">{FUNNY_MESSAGES[idx]}</span>
        </p>
        {typeof count === "number" && (
          <p className="text-slate-500 text-sm mt-6">
            {count} cena{count === 1 ? "" : "s"} em produção
          </p>
        )}
      </div>
    </div>
  );
}
