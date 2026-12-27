import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  jidNormalizedUser
} from "baileys";
import pino from "pino";
import fs from "node:fs";
import "dotenv/config";
import { registerExtraCommands, getStatusSettings, rememberStatusReaction } from "./extra-commands.js";

const PREFIX = process.env.BOT_PREFIX || ".";
const BOT_NAME = process.env.BOT_NAME || "PAPA NOEL";
const BOT_GROUP_LINK = "https://chat.whatsapp.com/LMLrELCAbV16m4bZM7XqD9?s=cl&p=a&iam=2";
const BOT_CHANNEL_LINK = "https://whatsapp.com/channel/0029VbETUwd96H4RPPFDru17";
const PAIRING_NUMBER = (process.env.PAIRING_NUMBER || "").replace(/\D/g, "");
const OWNER_NUMBER = (process.env.OWNER_NUMBER || process.env.PAIRING_NUMBER || "").replace(/\D/g, "");
const MODE_FILE = process.env.MODE_FILE || "bot-mode.json";
let botMode = "public";
try {
  const savedMode = JSON.parse(fs.readFileSync(MODE_FILE, "utf8"));
  if (savedMode.mode === "public" || savedMode.mode === "self") botMode = savedMode.mode;
} catch {}
function saveBotMode() {
  fs.writeFileSync(MODE_FILE, JSON.stringify({ mode: botMode }, null, 2));
}
const logger = pino({ level: process.env.LOG_LEVEL || "silent" });
const startedAt = Date.now();

const commands = new Map();

// Suivi des accusés de réception des publications de chaîne.
const newsletterServerIds = new Map();
const newsletterServerWaiters = new Map();

function waitForNewsletterServerId(jid, messageId, timeout = 12000) {
  const key = `${jid}|${messageId}`;
  const existing = newsletterServerIds.get(key);
  if (existing) return Promise.resolve(existing);

  return new Promise(resolve => {
    const timer = setTimeout(() => {
      newsletterServerWaiters.delete(key);
      resolve(null);
    }, timeout);

    newsletterServerWaiters.set(key, serverId => {
      clearTimeout(timer);
      newsletterServerWaiters.delete(key);
      resolve(serverId);
    });
  });
}

const register = (names, handler, description, category = "GENERAL", ownerOnly = false, groupOnly = false, adminOnly = false) => {
  for (const name of names.split(" ")) commands.set(name, { handler, description, category, ownerOnly, groupOnly, adminOnly });
};
const text = (value) => String(value ?? "");
const getTarget = (message, args) => {
  const mentioned = message.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
  return mentioned[0] || (args[0]?.replace(/[^0-9]/g, "") ? args[0].replace(/[^0-9]/g, "") + "@s.whatsapp.net" : null);
};

const stylizeCommand = value => [...String(value)].map(char => {
  const code = char.codePointAt(0);
  if (code >= 97 && code <= 122) return String.fromCodePoint(0x1D41A + code - 97);
  if (code >= 65 && code <= 90) return String.fromCodePoint(0x1D400 + code - 65);
  if (code >= 48 && code <= 57) return String.fromCodePoint(0x1D7CE + code - 48);
  return char;
}).join("");

register("menu help all-menu bot-menu", async ({ sock, chat }) => {
  const categories = {};
  const hidden = new Set(["BUG", "BUGS", "BUG-MENU"]);
  const order = [
    "MAIN", "AI", "MOVIES", "GAMES", "SPORTS", "TEXT", "TOOLS",
    "DOWNLOAD", "SHORTENER", "GROUP", "OWNER", "GFX", "UTILITY",
    "STALK", "FUN", "RANDOM", "CONVERT", "EMOJI", "NEWS",
    "OTHER", "SCREENSHOT", "CHECK", "TWEET"
  ];

  const titles = {
    GENERAL: "MAIN",
    GROUPINFO: "GROUP"
  };

  for (const [name, command] of commands) {
    let category = String(command.category || "GENERAL").toUpperCase();
    category = titles[category] || category;
    if (hidden.has(category)) continue;
    (categories[category] ||= []).push(name);
  }

  const elapsed = Math.floor((Date.now() - startedAt) / 1000);
  const uptime = [
    Math.floor(elapsed / 86400) + "d",
    Math.floor((elapsed % 86400) / 3600) + "h",
    Math.floor((elapsed % 3600) / 60) + "m"
  ].join(" ");

  const today = new Date().toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });

  const line = "┆𖤍╭────↯";
  const bottom = "┆𖤍╰────↯";
  const footer = "╰┄┄┄┄┄┄┄┄┄┄┄┄┄〩";

  let output = [
    "> ╭┈〔 𝙸𝙽𝙵𝙾 𝙱𝙾𝚃 〕",
    line,
    "┃𖤍│➣ OWNER : MADO",
    "┃𖤍│➣ BOT : " + BOT_NAME,
    "┃𖤍│➣ VERSION : 1.0.0",
    "┃𖤍│➣ COMMANDS : " + commands.size,
    "┃𖤍│➣ PREFIX : " + PREFIX,
    "┃𖤍│➣ DATE : " + today,
    "┃𖤍│➣ UPTIME : " + uptime,
    "┃𖤍│➣ MODE : " + (botMode === "public" ? "🌍 PUBLIC" : "🔒 SELF"),
    bottom,
    footer,
    "",
    "> ╭┈〔 𝙼𝙰𝙸𝙽 𝙼𝙴𝙽𝚄 〕",
    line,
    "┃𖤍│➣ " + PREFIX + stylizeCommand("menu"),
    "┃𖤍│➣ " + PREFIX + stylizeCommand("info"),
    "┃𖤍│➣ " + PREFIX + stylizeCommand("owner"),
    "┃𖤍│➣ " + PREFIX + stylizeCommand("ping"),
    "┃𖤍│➣ " + PREFIX + stylizeCommand("alive"),
    "┃𖤍│➣ " + PREFIX + stylizeCommand("runtime"),
    bottom,
    footer,
    ""
  ].join("\n");

  const ordered = [
    ...order.filter(c => categories[c]),
    ...Object.keys(categories).filter(c => !order.includes(c)).sort()
  ];

  for (const category of ordered) {
    const items = categories[category];
    if (!items || !items.length) continue;

    output += "> ╭┈〔 " + category + " 𝙼𝙴𝙽𝚄 〕\n";
    output += line + "\n";
    output += items.map(name => "┃𖤍│➣ " + PREFIX + stylizeCommand(name)).join("\n");
    output += "\n" + bottom + "\n" + footer + "\n\n";
  }

  output += "┃𖤍│➣ PAPA NOEL BOT";
  output += "\n┃𖤍│➣ CREATED BY MADO\n";
  output += footer;

  const bannerPath = new URL("./assets/papa-noel-banner.webp", import.meta.url);
  if (fs.existsSync(bannerPath)) {
    return await sock.sendMessage(chat, {
      image: fs.readFileSync(bannerPath),
      caption: output
    });
  } else {
    return await sock.sendMessage(chat, { text: output });
  }
}, "Show the PAPA NOEL BOT dashboard");

register("publishmenu", async ({ sock, chat }) => {
  if (chat.endsWith("@g.us")) {
    return sock.sendMessage(chat, {
      text: "⚠️ Utilise .publishmenu en conversation privée."
    });
  }

  const channelJid = "120363413497177702@newsletter";

  try {
    const sent = await commands.get("menu").handler({
      sock,
      chat: channelJid
    });

    const messageId = sent?.key?.id;

    if (!messageId) {
      return sock.sendMessage(chat, {
        text: "⚠️ Publication envoyée, mais identifiant du message introuvable."
      });
    }

    const serverId =
      sent?.key?.server_id ||
      await waitForNewsletterServerId(channelJid, messageId);

    if (!serverId) {
      return sock.sendMessage(chat, {
        text: "⚠️ Le menu a été envoyé, mais WhatsApp n'a pas encore fourni son identifiant serveur. Vérifie la chaîne avant tout nouvel envoi."
      });
    }

    console.log("✅ ACK NEWSLETTER :", serverId);

    return sock.sendMessage(chat, {
      text: "✅ Accusé de publication reçu dans MADO Dev Bot.\n\nIdentifiant serveur : " + serverId
    });
  } catch (error) {
    console.error("❌ ERREUR PUBLICATION MENU:", error);
    return sock.sendMessage(chat, {
      text: "❌ Erreur : " + (error?.message || "inconnue")
    });
  }
}, "Publish the menu in the official channel", "OWNER", true);
register("ping", async ({ sock, chat }) => {
  const channelJid = "120363413497177702@newsletter";
  const text = "🏓 Pong! PAPA NOEL is online.";

  try {
    const published = await sock.sendMessage(channelJid, { text });

    if (!published?.key?.id || !published?.message) {
      return sock.sendMessage(chat, {
        text: "⚠️ Message publié, mais son contenu original est introuvable."
      });
    }

    return await sock.sendMessage(chat, {
      forward: published
    });
  } catch (error) {
    console.error("Erreur transfert ping:", error);
    return sock.sendMessage(chat, {
      text: "❌ Échec du transfert : " + (error?.message || "erreur inconnue")
    });
  }
}, "Publish and natively forward the ping from the official channel");

register("alive", async ({ sock, chat }) => {
  await sock.sendMessage(chat, { text: `🎅 ${BOT_NAME} is alive and ready!\nPrefix: ${PREFIX}` });
}, "Check bot status");

register("runtime uptime", async ({ sock, chat }) => {
  const seconds = Math.floor((Date.now() - startedAt) / 1000);
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  await sock.sendMessage(chat, { text: `⏱️ Runtime: ${days}d ${hours}h ${minutes}m` });
}, "Show bot uptime");

register("owner", async ({ sock, chat }) => {
  await sock.sendMessage(chat, { text: "👑 OWNER : MADO" });
}, "Show bot owner");

register("mode", async ({ sock, chat, args }) => {
  const requested = (args[0] || "").toLowerCase();
  if (!requested) {
    await sock.sendMessage(chat, { text: "⚙️ Current mode: " + botMode.toUpperCase() + "\nUse .mode public or .mode self" });
    return;
  }
  if (!["public", "self"].includes(requested)) {
    await sock.sendMessage(chat, { text: "Usage: .mode public or .mode self" });
    return;
  }
  const previousMode = botMode;
  botMode = requested;
  try {
    saveBotMode();
  } catch (error) {
    botMode = previousMode;
    console.error("Could not save bot mode:", error?.message || error);
    await sock.sendMessage(chat, { text: "Could not save the mode. Check file permissions." });
    return;
  }
  await sock.sendMessage(chat, { text: "PAPA NOEL BOT mode changed to " + botMode.toUpperCase() + "." });
}, "Show or change PUBLIC/SELF mode", "GENERAL", true);

register("info", async ({ sock, chat }) => {
  const elapsed = Math.floor((Date.now() - startedAt) / 1000);
  const uptime = Math.floor(elapsed / 3600) + "h " + Math.floor((elapsed % 3600) / 60) + "m";
  const today = new Date().toLocaleDateString("fr-FR");
  const output = [
    "┃",
    "┃  ۞ 〔 INFO BOT 〕",
    "┃",
    "┃  ۞  ┌──────────────⚡",
    "┃  ۞  │ ➤ OWNER : MADO",
    "┃  ۞  │ ➤ VERSION : 1.0.0",
    "┃  ۞  │ ➤ PREFIX : " + PREFIX,
    "┃  ۞  │ ➤ DATE : " + today,
    "┃  ۞  │ ➤ UPTIME : " + uptime,
    "┃  ۞  │ ➤ MODE : " + (botMode === "public" ? "🌐 PUBLIC" : "🔒 SELF"),
    "┃  ۞  └──────────────⚡",
    "┃",
    "┃  ۞  PAPA NOEL BOT — WHATSAPP DEV",
    "┃  ۞  CREATED BY MADO",
    "┃",
    "┃  ۞  │ ➤ CHANNEL : " + BOT_CHANNEL_LINK,
    "┃  ۞  │ ➤ GROUP : " + BOT_GROUP_LINK,
    "┗━━━━━━━━━━━━━━━━━━文"
  ].join("\n");
  await sock.sendMessage(chat, { text: output });
}, "Show bot information");
register("group", async ({ sock, chat }) => {
  await sock.sendMessage(chat, { text: `👥 *PAPA NOEL OFFICIAL GROUP*\\n${BOT_GROUP_LINK}` });
}, "Get the official bot group link");

register("channel", async ({ sock, chat }) => {
  await sock.sendMessage(chat, { text: `📢 *PAPA NOEL OFFICIAL CHANNEL*\\n${BOT_CHANNEL_LINK}` });
}, "Get the official bot channel link");

register("jid", async ({ sock, chat, sender }) => {
  await sock.sendMessage(chat, { text: `Chat JID: ${chat}\nYour JID: ${sender}` });
}, "Show chat and sender IDs");

register("groupinfo", async ({ sock, chat }) => {
  const meta = await sock.groupMetadata(chat);
  await sock.sendMessage(chat, { text: `👥 *GROUP INFO*\nName: ${meta.subject}\nMembers: ${meta.participants.length}\nGroup ID: ${chat}` });
}, "Show group details", "GENERAL", false, true);

register("tagall", async ({ sock, chat, args, metadata }) => {
  const members = metadata.participants.map(p => p.id);
  const title = args.join(" ") || "Attention everyone!";
  await sock.sendMessage(chat, { text: `📢 *${title}*\n\n${members.map(id => "@" + id.split("@")[0]).join(" ")}`, mentions: members });
}, "Mention all group members", "GROUP", false, true);

register("hidetag", async ({ sock, chat, args, metadata }) => {
  const members = metadata.participants.map(p => p.id);
  await sock.sendMessage(chat, { text: args.join(" ") || "📢 Attention everyone!", mentions: members });
}, "Send a hidden group mention", "GROUP", false, true);


register("link grouplink", async ({ sock, chat }) => {
  const code = await sock.groupInviteCode(chat);
  await sock.sendMessage(chat, { text: `🔗 Group link: https://chat.whatsapp.com/${code}` });
}, "Get the group invite link", "GROUP", false, true);

register("revoke", async ({ sock, chat }) => {
  const code = await sock.groupRevokeInvite(chat);
  await sock.sendMessage(chat, { text: `♻️ Invite link reset.\nNew link: https://chat.whatsapp.com/${code}` });
}, "Reset the group invite link", "GROUP", false, true);

register("promote", async ({ sock, chat, message, args }) => {
  const target = getTarget(message, args);
  if (!target) return sock.sendMessage(chat, { text: "Tag a member or provide a phone number." });
  await sock.groupParticipantsUpdate(chat, [target], "promote");
  await sock.sendMessage(chat, { text: "✅ Member promoted to admin." });
}, "Promote a member", "GROUP", false, true);

register("demote", async ({ sock, chat, message, args }) => {
  const target = getTarget(message, args);
  if (!target) return sock.sendMessage(chat, { text: "Tag a member or provide a phone number." });
  await sock.groupParticipantsUpdate(chat, [target], "demote");
  await sock.sendMessage(chat, { text: "✅ Admin demoted." });
}, "Demote an admin", "GROUP", false, true);

register("kick remove", async ({ sock, chat, message, args }) => {
  const target = getTarget(message, args);
  if (!target) return sock.sendMessage(chat, { text: "Tag a member or provide a phone number." });
  await sock.groupParticipantsUpdate(chat, [target], "remove");
  await sock.sendMessage(chat, { text: "✅ Member removed." });
}, "Remove a member", "GROUP", false, true);

register("add", async ({ sock, chat, args }) => {
  const number = args[0]?.replace(/[^0-9]/g, "");
  if (!number) return sock.sendMessage(chat, { text: "Usage: .add 1234567890" });
  await sock.groupParticipantsUpdate(chat, [number + "@s.whatsapp.net"], "add");
  await sock.sendMessage(chat, { text: "📨 Add request processed." });
}, "Add a member by number", "GROUP", false, true);

register("open", async ({ sock, chat }) => {
  await sock.groupSettingUpdate(chat, "not_announcement");
  await sock.sendMessage(chat, { text: "🔓 Group opened. All members can send messages." });
}, "Allow all members to send messages", "GROUP", false, true);

register("close", async ({ sock, chat }) => {
  await sock.groupSettingUpdate(chat, "announcement");
  await sock.sendMessage(chat, { text: "🔒 Group closed. Only admins can send messages." });
}, "Allow only admins to send messages", "GROUP", false, true);

register("setname", async ({ sock, chat, args }) => {
  const name = args.join(" ").trim();
  if (!name) return sock.sendMessage(chat, { text: "Usage: .setname New group name" });
  await sock.groupUpdateSubject(chat, name);
  await sock.sendMessage(chat, { text: "✅ Group name updated." });
}, "Change group name", "GROUP", false, true);

register("setdesc", async ({ sock, chat, args }) => {
  const description = args.join(" ").trim();
  if (!description) return sock.sendMessage(chat, { text: "Usage: .setdesc New group description" });
  await sock.groupUpdateDescription(chat, description);
  await sock.sendMessage(chat, { text: "✅ Group description updated." });
}, "Change group description", "GROUP", false, true);

register("delete del", async ({ sock, chat, message, sender }) => {
  const context = message.message?.extendedTextMessage?.contextInfo;
  const key = context?.stanzaId;
  const participant = context?.participant || sender;
  if (!key) return sock.sendMessage(chat, { text: "Reply to a message with .delete" });
  const botJid = jidNormalizedUser(sock.user.id);
  const authorJid = jidNormalizedUser(participant);
  await sock.sendMessage(chat, { delete: {
    remoteJid: chat,
    fromMe: authorJid === botJid,
    id: key,
    ...(chat.endsWith("@g.us") ? { participant } : {})
  } });
}, "Delete a replied message", "GROUP", false, true);

register("echo say", async ({ sock, chat, args }) => {
  const value = args.join(" ").trim();
  if (!value) return sock.sendMessage(chat, { text: "Usage: .say Hello everyone!" });
  await sock.sendMessage(chat, { text: value });
}, "Repeat your text");

register("reverse", async ({ sock, chat, args }) => {
  await sock.sendMessage(chat, { text: args.join(" ").split("").reverse().join("") || "Usage: .reverse hello" });
}, "Reverse text");

register("count", async ({ sock, chat, args }) => {
  const value = args.join(" ");
  await sock.sendMessage(chat, { text: `Characters: ${value.length}\nWords: ${value.trim() ? value.trim().split(/\s+/).length : 0}` });
}, "Count characters and words");

register("choose", async ({ sock, chat, args }) => {
  const choices = args.join(" ").split("|").map(x => x.trim()).filter(Boolean);
  if (choices.length < 2) return sock.sendMessage(chat, { text: "Usage: .choose tea | coffee" });
  await sock.sendMessage(chat, { text: `🎯 I choose: *${choices[Math.floor(Math.random() * choices.length)]}*` });
}, "Choose between options");

register("coinflip", async ({ sock, chat }) => {
  await sock.sendMessage(chat, { text: Math.random() < 0.5 ? "🪙 Heads!" : "🪙 Tails!" });
}, "Flip a coin");

register("dice", async ({ sock, chat }) => {
  await sock.sendMessage(chat, { text: `🎲 You rolled a ${1 + Math.floor(Math.random() * 6)}` });
}, "Roll a dice");


register("pair", async ({ sock, chat, sender }) => {
  if (!chat || chat.endsWith("@g.us") || chat === "status@broadcast") {
    if (chat) {
      await sock.sendMessage(chat, {
        text: "🔒 Please send .pair in a private chat with PAPA NOEL."
      });
    }
    return;
  }

  if (!sender) {
    await sock.sendMessage(chat, {
      text: "❌ I could not verify the WhatsApp account that sent this request."
    });
    return;
  }

  await sock.sendMessage(chat, {
    text: [
      "🎅 PAPA NOEL — DEVICE LINKING",
      "",
      "Your request was received in this private chat.",
      "",
      "This version does not create or store companion-device sessions.",
      "Never share a WhatsApp linking code with another person."
    ].join("\n")
  });
}, "Show secure device-linking information");

registerExtraCommands(register);

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState(process.env.SESSION_DIR || "session");
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({
    version,
    auth: state,
    logger,
    printQRInTerminal: false,
    browser: ["PAPA NOEL", "Chrome", "1.0.0"],
    markOnlineOnConnect: false
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("messages.update", updates => {
    for (const item of updates || []) {
      const key = item.key;
      const serverId = item.update?.key?.server_id || key?.server_id;

      if (
        key?.remoteJid?.endsWith("@newsletter") &&
        key?.id &&
        serverId
      ) {
        const cacheKey = `${key.remoteJid}|${key.id}`;
        newsletterServerIds.set(cacheKey, serverId);

        if (newsletterServerIds.size > 100) {
          const oldest = newsletterServerIds.keys().next().value;
          newsletterServerIds.delete(oldest);
        }

        const waiter = newsletterServerWaiters.get(cacheKey);
        if (waiter) waiter(serverId);

        console.log("✅ ACK NEWSLETTER REÇU :", serverId);
      }
    }
  });


  if (!state.creds.registered) {
    if (!PAIRING_NUMBER) {
      console.log("Set PAIRING_NUMBER in .env to receive a WhatsApp pairing code.");
    } else if (!/^\d{8,15}$/.test(PAIRING_NUMBER)) {
      console.log("PAIRING_NUMBER must contain 8 to 15 digits, including country code.");
    } else {
      setTimeout(async () => {
        try {
          const pairingCode = await sock.requestPairingCode(PAIRING_NUMBER);
          console.log("\n================================");
          console.log("PAPA NOEL BOT - WHATSAPP PAIRING");
          console.log("PAIRING CODE:", pairingCode);
          console.log("Enter it in WhatsApp > Linked devices > Link with phone number.");
          console.log("================================\n");
        } catch (error) {
          console.error("Could not request WhatsApp pairing code:", error?.message || error);
        }
      }, 3000);
    }
  }

  sock.ev.on("connection.update", ({ connection, lastDisconnect }) => {
    if (connection === "open") {
      console.log(`🎅 ${BOT_NAME} connected successfully!`);

    }
    if (connection === "close") {
      console.log("===== DIAGNOSTIC DE CONNEXION =====");
      console.log("Code:", lastDisconnect?.error?.output?.statusCode);
      console.log("Erreur:", lastDisconnect?.error?.message);
      console.log("Cause:", lastDisconnect?.error?.cause?.message);
      console.log("===================================");

      const code = lastDisconnect?.error?.output?.statusCode;
      if (code !== DisconnectReason.loggedOut) {
        console.log("Connection lost. Reconnecting...");
        setTimeout(startBot, 3000);
      } else {
        console.log("Session logged out. Delete the session folder and reconnect.");
      }
    }
  });

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    console.log("📩 EVENEMENT MESSAGE:", type, "Nombre:", messages.length);
    if (type !== "notify" && type !== "append") return;
    for (const message of messages) {
      if (!message.message) continue;
      const chat = message.key.remoteJid;
      if (!chat) continue;

      if (chat === "status@broadcast") {
        if (message.key.fromMe) continue;

        const settings = getStatusSettings();

        if (settings.autoview) {
          try {
            await sock.readMessages([message.key]);
            console.log("👁️ STATUS VU:", message.key.id);
          } catch (error) {
            console.error("Erreur Auto View:", error.message);
          }
        }

        if (settings.autoreact && message.key.participant && message.key.id) {
          const statusId = message.key.participant + ":" + message.key.id;

          try {
            const alreadyReacted = (settings.reacted || []).includes(statusId);

            if (!alreadyReacted) {
              await sock.sendMessage("status@broadcast", {
                react: {
                  text: "❤️",
                  key: message.key
                }
              });

              rememberStatusReaction(statusId);
              console.log("❤️ STATUS RÉAGI:", message.key.id);
            }
          } catch (error) {
            console.error("Erreur Auto React:", error.message);
          }
        }

        continue;
      }
      const sender = message.key.fromMe ? jidNormalizedUser(sock.user.id) : jidNormalizedUser(message.key.participant || message.key.remoteJid);
      // Déballer les messages WhatsApp enveloppés
      let content = message.message;
      for (let i = 0; i < 6 && content; i++) {
        const wrapped =
          content.ephemeralMessage?.message ||
          content.viewOnceMessage?.message ||
          content.viewOnceMessageV2?.message ||
          content.viewOnceMessageV2Extension?.message ||
          content.documentWithCaptionMessage?.message;
        if (!wrapped) break;
        content = wrapped;
      }

      const raw = String(
        content?.conversation ||
        content?.extendedTextMessage?.text ||
        content?.imageMessage?.caption ||
        content?.videoMessage?.caption ||
        content?.documentMessage?.caption ||
        content?.buttonsResponseMessage?.selectedButtonId ||
        content?.listResponseMessage?.singleSelectReply?.selectedRowId ||
        content?.templateButtonReplyMessage?.selectedId ||
        ""
      ).trim();

      console.log("📨 MESSAGE LU:", JSON.stringify(raw), "| fromMe:", message.key.fromMe);
      console.log("🧪 TYPES REÇUS:", Object.keys(message.message || {}));
      console.log("🧪 CONTENU:", JSON.stringify({
        conversation: Boolean(message.message?.conversation),
        extendedText: Boolean(message.message?.extendedTextMessage),
        image: Boolean(message.message?.imageMessage),
        video: Boolean(message.message?.videoMessage),
        document: Boolean(message.message?.documentMessage)
      }));

      console.log("🧪 PREFIX:", JSON.stringify(PREFIX));
      console.log("🧪 RAW:", JSON.stringify(raw));
      console.log("🧪 MATCH:", raw.startsWith(PREFIX));
      console.log("🧪 FROM ME:", message.key.fromMe);
      console.log("🧪 BOT MODE:", botMode);

      if (!raw.startsWith(PREFIX)) continue;

      console.log("🟢 PRÉFIXE ACCEPTÉ");

      if (botMode === "self" && !message.key.fromMe) {
        await sock.sendMessage(chat, { text: "🔒 PAPA NOEL BOT is currently in SELF mode.\n\nOnly the WhatsApp account linked to this bot can use commands.\n\nSwitch to PUBLIC mode to allow everyone to use the bot." });
        continue;
      }

      const [name, ...args] = raw.slice(PREFIX.length).trim().split(/\s+/);
      const commandName = (name || "").toLowerCase();
      const command = commands.get(commandName);

      console.log("🔎 COMMANDE:", commandName);
      console.log("🔎 TROUVÉE:", Boolean(command));
      console.log("🔎 DESTINATION:", chat);

      if (!command) continue;

      try {
        console.log("▶️ EXÉCUTION:", commandName);
        const isGroup = chat.endsWith("@g.us");
        if (command.groupOnly && !isGroup) {
          await sock.sendMessage(chat, { text: "This command can only be used in groups." });
          continue;
        }
        const owner = Boolean(message.key.fromMe || (OWNER_NUMBER && sender.split("@")[0] === OWNER_NUMBER));
        let metadata = null;
        let isAdmin = false;
        let isBotAdmin = false;
        if (isGroup) {
          metadata = await sock.groupMetadata(chat);
          const participant = metadata.participants.find(p => jidNormalizedUser(p.id) === sender);
          const botJid = jidNormalizedUser(sock.user.id);
          const botParticipant = metadata.participants.find(p => jidNormalizedUser(p.id) === botJid);
          isAdmin = Boolean(participant?.admin);
          isBotAdmin = Boolean(botParticipant?.admin);
        }
        if (command.ownerOnly && !owner) {
          await sock.sendMessage(chat, { text: "⛔ Owner only command." });
          continue;
        }
        if (command.adminOnly && !isAdmin && !owner) {
          await sock.sendMessage(chat, { text: "⛔ Only group admins can use this command." });
          continue;
        }
        const readOnlyGroupCommands = new Set([
          "admins", "members", "membercount", "groupname", "groupdesc",
          "groupowner", "groupjid", "groupadmins", "groupmembers",
          "groupadmincount", "groupmemberscount", "groupadminslist",
          "groupmemberlist", "groupdescription", "groupjidinfo",
          "groupstats", "grouptype", "groupstatus", "grouprules",
          "grouphelp", "groupcommands", "groupactivity", "groupprivacy",
          "groupcreated", "groupinvite", "groupinvitecode"
        ]);
        const isReadOnlyGroupCommand = readOnlyGroupCommands.has(commandName);

        if (command.category === "GROUP" && !isReadOnlyGroupCommand && !isAdmin && !owner) {
          await sock.sendMessage(chat, { text: "⛔ Only group admins can use this command." });
          continue;
        }
        if (command.category === "GROUP" && !isBotAdmin &&
            !isReadOnlyGroupCommand &&
            !["groupinfo", "tagall", "hidetag", "jid"].includes(commandName)) {
          await sock.sendMessage(chat, { text: "⚠️ Please make the bot a group admin first." });
          continue;
        }
        const reactionByCategory = {
          GENERAL: "⚡",
          MATH: "🧮",
          GROUP: "👥",
          GROUPINFO: "👥",
          TEXT: "✍️",
          FUN: "🎉",
          RANDOM: "🎲",
          DATE: "📅",
          CONVERT: "🔄",
          ADMIN: "🛡️",
          OWNER: "👑"
        };

        const reactionByCommand = {
          menu: "📜",
          help: "📜",
          ping: "🏓",
          alive: "💚",
          group: "👥",
          channel: "📢",
          info: "ℹ️",
          mode: "⚙️",
          owner: "👑"
        };

        const emoji = reactionByCommand[commandName] ||
          reactionByCategory[String(command.category || "GENERAL").toUpperCase()] ||
          "✨";

        try {
          await sock.sendMessage(chat, {
            react: { text: emoji, key: message.key }
          });
        } catch (reactionError) {
          console.log("Reaction unavailable:", reactionError.message);
        }

        await command.handler({ sock, chat, sender, message, args, metadata, owner, commandCount: commands.size, startedAt, prefix: PREFIX });
        console.log("✅ COMMANDE TERMINÉE:", commandName);
      } catch (error) {
        console.error(`Command .${name} failed:`, error?.message || error);
        await sock.sendMessage(chat, { text: "❌ Command failed. Check the bot logs and try again." });
      }
    }
  });
}

process.on("uncaughtException", error => console.error("Uncaught error:", error));
process.on("unhandledRejection", error => console.error("Unhandled rejection:", error));
startBot().catch(error => {
  console.error("Failed to start PAPA NOEL:", error);
  process.exitCode = 1;
});
