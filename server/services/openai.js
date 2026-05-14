const OpenAI = require("openai");

const apiKey = process.env.OPENAI_API_KEY;
const IMAGE_MODEL = process.env.OPENAI_IMAGE_MODEL || "gpt-image-1";
const TEXT_MODEL = process.env.OPENAI_TEXT_MODEL || "gpt-4o-mini";

let client = null;
if (apiKey) {
  client = new OpenAI({ apiKey });
} else {
  console.warn(
    "[openai] OPENAI_API_KEY não definida. O servidor vai usar imagens placeholder e narrativa fallback."
  );
}

const PLACEHOLDER_IMAGE =
  "https://placehold.co/1024x1024/0f172a/f8fafc?text=Cena+Indispon%C3%ADvel";

async function generateImageOnce(prompt) {
  if (!client) throw new Error("OpenAI client not initialized");
  const res = await client.images.generate({
    model: IMAGE_MODEL,
    prompt,
    size: "1024x1024",
    n: 1,
  });
  const data = res.data && res.data[0];
  if (!data) throw new Error("No image returned");
  if (data.url) return data.url;
  if (data.b64_json) return `data:image/png;base64,${data.b64_json}`;
  throw new Error("Image response missing url and b64_json");
}

async function generateImage(prompt) {
  if (!client) return PLACEHOLDER_IMAGE;
  try {
    return await generateImageOnce(prompt);
  } catch (err) {
    console.warn("[openai] image gen falhou, retry:", err.message);
    try {
      return await generateImageOnce(prompt);
    } catch (err2) {
      console.error("[openai] image gen falhou de novo:", err2.message);
      return PLACEHOLDER_IMAGE;
    }
  }
}

async function generateImagesInParallel(prompts) {
  return Promise.all(prompts.map((p) => generateImage(p)));
}

function fallbackNarrative({ isFinale }) {
  if (isFinale) {
    return "Tudo converge para um instante impossível de prever, o destino da história se decide agora ...e agora?";
  }
  const opts = [
    "O cenário ficou ainda mais estranho ...e agora?",
    "Um silêncio tenso paira sobre os personagens ...e agora?",
    "Algo absurdo está prestes a acontecer ...e agora?",
  ];
  return opts[Math.floor(Math.random() * opts.length)];
}

async function generateNarrative({ storyHistory, isFinale }) {
  if (!client) return fallbackNarrative({ isFinale });

  const systemPrompt = isFinale
    ? `Você é o narrador de um jogo de criação de filmes absurdos. Esta é a RODADA FINAL — o GRAND FINALE. Com base nas cenas anteriores, escreva UMA frase curta, intensa e instigante que monte o clima de clímax e provoque os jogadores a criarem a cena final mais marcante. Termine com "...e agora?".`
    : `Você é o narrador de um jogo de criação de filmes absurdos. Com base nas cenas anteriores, escreva UMA frase curta e instigante que resuma o momento atual e provoque os jogadores a criarem a próxima cena. Termine com "...e agora?".`;

  const userContent = storyHistory.length
    ? "Cenas até agora:\n" +
      storyHistory
        .map(
          (s, i) =>
            `Rodada ${i + 1}: (narrativa) ${s.narrativePrompt}\n(cena vencedora) ${s.winner.promptText}`
        )
        .join("\n\n")
    : "Nenhuma cena anterior. Crie uma frase de abertura absurda e instigante.";

  try {
    const res = await client.chat.completions.create({
      model: TEXT_MODEL,
      temperature: 0.9,
      max_tokens: 120,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
      ],
    });
    let text = res.choices?.[0]?.message?.content?.trim();
    if (!text) return fallbackNarrative({ isFinale });
    if (!/\.\.\.e agora\??$/i.test(text)) {
      text = text.replace(/[.!?]*$/, "") + " ...e agora?";
    }
    return text;
  } catch (err) {
    console.error("[openai] narrative gen falhou:", err.message);
    return fallbackNarrative({ isFinale });
  }
}

module.exports = {
  generateImage,
  generateImagesInParallel,
  generateNarrative,
  PLACEHOLDER_IMAGE,
};
