const TEXT_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image";

function cleanPrompt(value) {
  return String(value || "").trim().slice(0, 6000);
}

async function gemini(parts, model = TEXT_MODEL, responseModalities) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is missing in .env");
  const url = "https://generativelanguage.googleapis.com/v1beta/models/" +
    encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(key);
  const body = { contents: [{ role: "user", parts }] };
  if (responseModalities) body.generationConfig = { responseModalities };
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(120000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data?.error?.message || ("Gemini HTTP " + response.status);
    throw new Error(message.slice(0, 500));
  }
  return data;
}

function responseParts(data) {
  return data?.candidates?.[0]?.content?.parts || [];
}

function getText(data) {
  return responseParts(data).filter(p => typeof p.text === "string").map(p => p.text).join("\n").trim();
}

async function sendText(c, prompt, system) {
  const data = await gemini([{ text: (system ? system + "\n\n" : "") + prompt }]);
  const answer = getText(data);
  if (!answer) throw new Error("Gemini n'a retourné aucun texte.");
  await c.sock.sendMessage(c.chat, { text: answer.slice(0, 12000) });
}

async function sendImage(c, prompt, kind) {
  const descriptions = {
    imagine: "Create a polished, high-quality original image based on this brief.",
    logo: "Design a professional, original brand logo. Make it clean, memorable, legible, and suitable for use as a brand identity. Avoid mockup scenes; show the logo clearly.",
    poster: "Create a polished promotional poster with strong visual hierarchy and readable typography. Use only the text supplied in the brief.",
    mascot: "Create an original, distinctive brand mascot character, cleanly composed and suitable for a logo or brand identity.",
    banner: "Create a professional wide-format banner with balanced composition and clear visual hierarchy.",
    avatar: "Create a distinctive square profile avatar based on the brief.",
    wallpaper: "Create a high-quality phone wallpaper with a clean composition and no unnecessary text.",
    stickerai: "Create a clean sticker illustration with a clear subject, bold silhouette, and simple background.",
    thumbnail: "Create an eye-catching video thumbnail with strong contrast and a clear focal point. Use only text supplied in the brief.",
    icon: "Create a simple, recognizable application icon with a polished, modern design."
  };
  const data = await gemini(
    [{ text: descriptions[kind] + "\nBrief: " + prompt }],
    IMAGE_MODEL,
    ["TEXT", "IMAGE"]
  );
  const parts = responseParts(data);
  const imagePart = parts.find(p => p.inlineData?.data);
  if (!imagePart) {
    const explanation = getText(data);
    throw new Error(explanation || "Aucune image reçue. Vérifie le modèle d'image et les limites de ton compte Gemini.");
  }
  const buffer = Buffer.from(imagePart.inlineData.data, "base64");
  const mime = imagePart.inlineData.mimeType || "image/png";
  const extension = mime.includes("jpeg") ? "jpg" : mime.includes("webp") ? "webp" : "png";
  await c.sock.sendMessage(c.chat, {
    image: buffer,
    mimetype: mime,
    caption: "🎨 PAPA NOEL AI — " + kind.toUpperCase() + "\n" + (getText(data) || "Création terminée."),
    fileName: "papa-noel-" + kind + "." + extension
  });
}

export function registerAICommands(register) {
  const textCommands = {
    ai: "Tu es PAPA NOEL AI, un assistant utile, précis et franc. Réponds en français sauf demande contraire.",
    ask: "Réponds clairement et de façon structurée.",
    gpt: "Tu es un assistant généraliste utile et pédagogique.",
    code: "Agis comme un développeur expérimenté. Donne du code complet, sûr et expliqué brièvement.",
    debug: "Aide à diagnostiquer le code fourni. Identifie la cause probable et propose une correction.",
    explain: "Explique simplement, étape par étape, avec un exemple si utile.",
    translate: "Traduis fidèlement le texte dans la langue demandée. Si aucune langue n'est précisée, demande-la.",
    summarize: "Résume le contenu en conservant les informations essentielles.",
    rewrite: "Réécris le texte de façon claire et naturelle en respectant son sens.",
    grammar: "Corrige l'orthographe, la grammaire et la ponctuation sans changer le sens.",
    caption: "Propose trois légendes adaptées au contenu décrit.",
    quiz: "Crée un petit quiz pédagogique avec les réponses à la fin.",
    story: "Écris une histoire originale, adaptée à tous les âges.",
    poem: "Écris un poème original selon le sujet demandé.",
    business: "Propose des idées de projets réalistes et explique les premières étapes sans promesse de gain.",
    prompt: "Transforme la demande en un prompt détaillé, clair et bien structuré.",
    math: "Résous le problème mathématique en montrant les étapes et en vérifiant le résultat.",
    teach: "Agis comme un professeur patient. Explique le sujet progressivement avec des exemples."
  };

  for (const [name, system] of Object.entries(textCommands)) {
    register(name, async c => {
      const prompt = cleanPrompt(c.args?.join(" "));
      if (!prompt) {
        await c.sock.sendMessage(c.chat, { text: "Usage: ." + name + " ta demande" });
        return;
      }
      try {
        await sendText(c, prompt, system);
      } catch (error) {
        console.error("PAPA NOEL AI error:", error?.message || error);
        await c.sock.sendMessage(c.chat, { text: "❌ Erreur IA : " + (error?.message || "service indisponible") });
      }
    }, "Gemini AI: " + name, "AI");
  }

  const imageCommands = ["imagine", "logo", "poster", "mascot", "banner", "avatar", "wallpaper", "stickerai", "thumbnail", "icon"];
  for (const name of imageCommands) {
    register(name, async c => {
      const prompt = cleanPrompt(c.args?.join(" "));
      if (!prompt) {
        await c.sock.sendMessage(c.chat, { text: "Usage: ." + name + " décris précisément ta création" });
        return;
      }
      try {
        await c.sock.sendMessage(c.chat, { text: "🎨 PAPA NOEL AI prépare ta création. Patiente un instant..." });
        await sendImage(c, prompt, name);
      } catch (error) {
        console.error("PAPA NOEL image error:", error?.message || error);
        await c.sock.sendMessage(c.chat, { text: "❌ Génération impossible : " + (error?.message || "service indisponible") });
      }
    }, "Gemini image generation: " + name, "AI");
  }
}
