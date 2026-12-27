import { registerAICommands } from "./ai-commands.js";
import fs from "node:fs";

const DATA_DIR = "data";
fs.mkdirSync(DATA_DIR, { recursive: true });

function readData(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(`${DATA_DIR}/${name}`, "utf8"));
  } catch {
    return fallback;
  }
}

function writeData(name, value) {
  const target = `${DATA_DIR}/${name}`;
  const temporary = `${target}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(value, null, 2));
  fs.renameSync(temporary, target);
}

const DEFAULT_STATUS_SETTINGS = {
  autoview: false,
  autoreact: false,
  reacted: []
};

export function getStatusSettings() {
  return {
    ...DEFAULT_STATUS_SETTINGS,
    ...readData("status-settings.json", {})
  };
}

export function updateStatusSettings(changes) {
  const current = getStatusSettings();
  const updated = { ...current, ...changes };
  writeData("status-settings.json", updated);
  return updated;
}

export function rememberStatusReaction(statusId) {
  const settings = getStatusSettings();
  const reacted = Array.isArray(settings.reacted) ? settings.reacted : [];

  if (reacted.includes(statusId)) return false;

  reacted.push(statusId);
  settings.reacted = reacted.slice(-500);
  writeData("status-settings.json", settings);
  return true;
}

const pick = a => a[Math.floor(Math.random() * a.length)];
const nums = a => a.map(Number).filter(Number.isFinite);
const fmt = n => Number.isFinite(n) ? String(Number(n.toFixed(8))) : "Résultat invalide.";
const jokes = [
  "Pourquoi l'ordinateur est-il allé chez le médecin ? Il avait un virus !",
  "Pourquoi le livre de maths était-il triste ? Il avait trop de problèmes.",
  "Que dit un ordinateur quand il a froid ? J'ai besoin d'une couverture."
];
const quotes = [
  "Les grandes réussites commencent par de petites actions.",
  "Reste curieux, continue d'apprendre et sois bienveillant.",
  "La régularité construit les résultats.",
  "Chaque jour est une occasion d'apprendre."
];
const facts = [
  "Les pieuvres possèdent trois cœurs.",
  "Une journée sur Vénus est plus longue que son année.",
  "Les abeilles communiquent notamment grâce à des danses.",
  "Le cœur humain bat des milliers de fois par jour."
];
const animals = ["Lion", "Éléphant", "Dauphin", "Pingouin", "Girafe", "Koala", "Aigle", "Renard"];
const countries = ["Côte d’Ivoire", "Japon", "Canada", "Brésil", "Ghana", "France", "Kenya"];
const foods = ["Attiéké", "Pizza", "Jollof rice", "Sushi", "Tacos", "Foutou"];
const emojis = ["😀", "🎄", "🌟", "🔥", "🎁", "🚀", "💡", "🎉"];
const words = ["soleil", "étoile", "aventure", "ordinateur", "musique", "amitié", "créativité"];
const months = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const days = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];

function textTool(n, a) {
  const s = a.join(" ");
  const w = s.trim().split(/\s+/).filter(Boolean);
  switch (n) {
    case "uppercase": case "upper": return s ? s.toUpperCase() : "Utilisation : .uppercase ton texte";
    case "lowercase": case "lower": return s ? s.toLowerCase() : "Utilisation : .lowercase TON TEXTE";
    case "titlecase": return s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
    case "sentencecase": return s.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, c => c.toUpperCase());
    case "reversechars": return [...s].reverse().join("");
    case "reversewords": return w.reverse().join(" ");
    case "trim": case "cleanspaces": return s.trim().replace(/\s+/g, " ");
    case "removespaces": return s.replace(/\s+/g, "");
    case "wordcount": return `Mots : ${w.length}`;
    case "charcount": return `Caractères : ${[...s].length}`;
    case "linecount": return `Lignes : ${s ? s.split(/\r?\n/).length : 0}`;
    case "bytecount": return `Octets UTF-8 : ${Buffer.byteLength(s)}`;
    case "palindrome": case "ispalindrome": {
      const x = s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]/gu, "");
      return x ? String(x === [...x].reverse().join("")) : "Utilisation : .palindrome kayak";
    }
    case "initials": case "acronym": return w.map(x => x[0].toUpperCase()).join("");
    case "slugify": case "kebabcase": return s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    case "snakecase": return s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
    case "camelcase": return w.map((x, i) => i ? x[0].toUpperCase() + x.slice(1).toLowerCase() : x.toLowerCase()).join("");
    case "alternatingcase": return [...s].map((c, i) => i % 2 ? c.toLowerCase() : c.toUpperCase()).join("");
    case "swapcase": return [...s].map(c => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join("");
    case "rot13": return s.replace(/[a-z]/gi, c => String.fromCharCode(c.charCodeAt(0) + (c.toLowerCase() <= "m" ? 13 : -13)));
    case "binaryencode": return [...Buffer.from(s)].map(b => b.toString(2).padStart(8, "0")).join(" ");
    case "binarydecode": {
      const parts = s.trim().split(/\s+/);
      if (!s || parts.some(x => !/^[01]{8}$/.test(x))) return "Format binaire invalide. Exemple : .binarydecode 01001000";
      return Buffer.from(parts.map(x => parseInt(x, 2))).toString("utf8");
    }
    case "base64encode": return Buffer.from(s).toString("base64");
    case "base64decode": return Buffer.from(s, "base64").toString("utf8");
    case "urlencode": return encodeURIComponent(s);
    case "urldecode": try { return decodeURIComponent(s); } catch { return "Texte URL invalide."; }
    default: return `Utilisation : .${n} ton texte`;
  }
}

function mathTool(n, a) {
  const x = nums(a);
  if (!x.length) return `Utilisation : .${n} 12 3`;
  const [v, b] = x;
  switch (n) {
    case "add": case "plus": case "sum": return fmt(x.reduce((p, q) => p + q, 0));
    case "subtract": case "minus": case "difference": return fmt(x.slice(1).reduce((p, q) => p - q, v));
    case "multiply": case "times": case "product": return fmt(x.reduce((p, q) => p * q, 1));
    case "divide": case "quotient": return b === undefined ? "Utilisation : .divide 12 3" : b === 0 ? "Division par zéro impossible." : fmt(v / b);
    case "remainder": case "modulo": return b === undefined ? "Utilisation : .modulo 12 3" : b === 0 ? "Modulo par zéro impossible." : fmt(v % b);
    case "power": return b === undefined ? "Utilisation : .power 2 3" : fmt(v ** b);
    case "square": return fmt(v * v);
    case "cube": return fmt(v ** 3);
    case "sqrt": case "root": return v < 0 ? "Entrez un nombre positif ou nul." : fmt(Math.sqrt(v));
    case "factorial": {
      if (v < 0 || !Number.isInteger(v) || v > 170) return "Entrez un entier entre 0 et 170.";
      let z = 1;
      for (let i = 2; i <= v; i++) z *= i;
      return fmt(z);
    }
    case "percentage": case "percent": return b === undefined ? "Utilisation : .percent 20 100" : fmt(v * b / 100);
    case "average": case "mean": return fmt(x.reduce((p, q) => p + q, 0) / x.length);
    case "median": {
      const z = [...x].sort((p, q) => p - q), m = Math.floor(z.length / 2);
      return fmt(z.length % 2 ? z[m] : (z[m - 1] + z[m]) / 2);
    }
    case "mode": {
      const counts = new Map();
      for (const q of x) counts.set(q, (counts.get(q) || 0) + 1);
      const max = Math.max(...counts.values());
      const result = [...counts].filter(([, c]) => c === max).map(([q]) => q);
      return max === 1 ? "Aucun mode." : `Mode : ${result.join(", ")}`;
    }
    case "minimum": return fmt(Math.min(...x));
    case "maximum": return fmt(Math.max(...x));
    case "round": return fmt(Math.round(v));
    case "floor": return fmt(Math.floor(v));
    case "ceil": return fmt(Math.ceil(v));
    case "absolute": return fmt(Math.abs(v));
    case "gcd": {
      const g = (p, q) => q ? g(q, p % q) : Math.abs(p);
      return fmt(x.slice(1).reduce(g, Math.abs(v)));
    }
    case "lcm": {
      const g = (p, q) => q ? g(q, p % q) : Math.abs(p);
      return fmt(x.slice(1).reduce((p, q) => Math.abs(p * q) / (g(p, q) || 1), Math.abs(v)));
    }
    default: return `Utilisation : .${n} 12 3`;
  }
}

function convert(n, a) {
  const x = Number(a[0]);
  if (!Number.isFinite(x)) return `Utilisation : .${n} 10`;
  const f = {
    km2m:x=>x*1000,m2km:x=>x/1000,miles2km:x=>x*1.609344,km2miles:x=>x/1.609344,
    cm2m:x=>x/100,m2cm:x=>x*100,mm2cm:x=>x/10,kg2g:x=>x*1000,g2kg:x=>x/1000,
    lb2kg:x=>x*.45359237,kg2lb:x=>x/.45359237,celsius2fahrenheit:x=>x*9/5+32,
    fahrenheit2celsius:x=>(x-32)*5/9,c2f:x=>x*9/5+32,f2c:x=>(x-32)*5/9,
    kmh2mph:x=>x/1.609344,mph2kmh:x=>x*1.609344,minutes2hours:x=>x/60,
    hours2minutes:x=>x*60,hours2days:x=>x/24,days2hours:x=>x*24,days2weeks:x=>x/7,
    weeks2days:x=>x*7,bytes2kb:x=>x/1024,kb2mb:x=>x/1024,mb2gb:x=>x/1024,
    liters2ml:x=>x*1000,ml2liters:x=>x/1000,meters2feet:x=>x*3.28084,
    feet2meters:x=>x/3.28084,inches2cm:x=>x*2.54,cm2inches:x=>x/2.54,
    grams2ounces:x=>x/28.3495,ounces2grams:x=>x*28.3495,celsius2kelvin:x=>x+273.15,
    kelvin2celsius:x=>x-273.15
  };
  return f[n] ? fmt(f[n](x)) : "Conversion indisponible.";
}

const cats = {
  TEXT: ["uppercase","upper","lowercase","lower","titlecase","sentencecase","reversewords","reversechars","trim","cleanspaces","removespaces","wordcount","charcount","linecount","bytecount","palindrome","ispalindrome","initials","acronym","slugify","kebabcase","snakecase","camelcase","alternatingcase","swapcase","rot13","binaryencode","binarydecode","base64encode","base64decode","urlencode","urldecode"],
  FUN: ["joke","memequote","randomquote","motivation","compliment","roast","riddle","brainteaser","trivia","truth","dare","eightball","magicball","fortune","lucky","color","mood","pickupline","wouldyourather","thisorthat","funfact","randomfact","pun","tongue","twister","emoji","heart","hug","wave","clap","celebrate","cheer","jokeofday","quoteofday","factofday"],
  MATH: ["add","plus","sum","subtract","minus","difference","multiply","times","product","divide","quotient","remainder","modulo","power","square","cube","sqrt","root","factorial","percentage","percent","average","mean","median","mode","minimum","maximum","round","floor","ceil","absolute","gcd","lcm"],
  RANDOM: ["randomnumber","randombetween","randomletter","randomword","randomname","randomcolor","randomhex","randomemoji","randomanimal","randomcountry","randomcity","randomfood","randomsport","randomteam","randomcard","randomcoin","randomdice","diceroll","coin","toss","pick","chooseone","shuffle","sortnumber","lottery","numberlist","passwordhint","randomday","randommonth","randomyear"],
  DATE: ["today","now","time","date","day","weekday","month","year","timezone","timestamp","unixdate","calendar","leapyear","daysinmonth","dayofyear","weeknumber","season","greeting","morning","afternoon","evening","night","tomorrow","yesterday","nextweek","nextmonth","nextyear","currentdate","currenttime"],
  CONVERT: ["km2m","m2km","miles2km","km2miles","cm2m","m2cm","mm2cm","kg2g","g2kg","lb2kg","kg2lb","celsius2fahrenheit","fahrenheit2celsius","c2f","f2c","kmh2mph","mph2kmh","minutes2hours","hours2minutes","hours2days","days2hours","days2weeks","weeks2days","bytes2kb","kb2mb","mb2gb","liters2ml","ml2liters","meters2feet","feet2meters","inches2cm","cm2inches","grams2ounces","ounces2grams","celsius2kelvin","kelvin2celsius"],
  GROUP: ["admins","members","membercount","groupname","groupdesc","groupowner","groupjid","groupadmins","groupmembers","mentionadmins","mentionmembers","tagadmins","tagmembers","groupcreated","groupprivacy","grouptype","groupstatus","groupwelcome","groupgoodbye","grouprules","groupstats","groupactivity","grouphelp","groupcommands","groupemoji","groupannounce","groupmemberscount","groupadminslist","groupmemberlist","groupdescription","groupjidinfo","groupadmincount","groupinvite","groupinvitecode"],
  ADMIN: ["warn","warnlist","warnings","resetwarn","unbaninfo","adminlist","botadmin","checkadmin","checkbotadmin","groupaudit","linkcheck","cleantext","poll","vote","pollresult","endpoll","announce","reminder","pininfo","groupnote","setrules","getrules","report","suggest","feedback","pollcreate","pollclose","pollstatus","reportadmin","reportuser","suggestion","bugreport"],
  OWNER: ["botstats","commandstats","commandcount","botversion","botname","botprefix","botuptime","botmemory","botplatform","botnode","botlibrary","botowner","botcreator","botrepo","bothelp","botstatus","botmode","autoread","autotyping","readreceipt","typingstatus","presence","pingowner","restartinfo","sessioninfo","connectioninfo","debuginfo","sysinfo","dateinfo","uptimeinfo","ownerinfo","botidentity","botconfiguration","botuptimecheck","nodeversion","libraryversion","sessionstatus","bothealth","botlogs"]
};

const publicReports = ["report","reportuser","reportadmin","bugreport","suggest","suggestion","feedback"];
const readGroup = new Set(["admins","members","membercount","groupname","groupdesc","groupowner","groupjid","groupadmins","groupmembers","groupadmincount","groupmemberscount","groupadminslist","groupmemberlist","groupdescription","groupjidinfo","groupstats","grouptype","groupstatus","grouprules","getrules","grouphelp","groupcommands","groupactivity","adminlist","botadmin","checkadmin","checkbotadmin","groupaudit"]);

export function registerExtraCommands(register) {
  registerAICommands(register);

  for (const [cat, names] of Object.entries(cats)) {
    for (const name of names) {
      const handler = async c => {
        const { sock, chat, args = [], sender, metadata } = c;
        const argText = args.join(" ").trim();
        let out = "";

        if (cat === "TEXT") out = textTool(name, args);
        else if (cat === "MATH") out = mathTool(name, args);
        else if (cat === "CONVERT") out = convert(name, args);

        else if (cat === "FUN") {
          if (["joke","jokeofday"].includes(name)) out = pick(jokes);
          else if (["randomquote","quoteofday","motivation"].includes(name)) out = pick(quotes);
          else if (["funfact","randomfact","factofday","trivia"].includes(name)) out = pick(facts);
          else if (["riddle","brainteaser"].includes(name)) out = pick(["Qu'est-ce qui a des touches mais n'ouvre aucune porte ? Un piano.","Qu'est-ce qui devient plus mouillé en séchant ? Une serviette.","Qu'est-ce qui a un visage et des aiguilles ? Une horloge."]);
          else if (name === "truth") out = "Quelle compétence aimerais-tu apprendre cette année ?";
          else if (name === "dare") out = "Fais un compliment sincère à quelqu'un.";
          else if (["eightball","magicball","fortune","lucky"].includes(name)) out = pick(["C'est possible !","Réessaie plus tard.","Une bonne occasion se prépare.","Continue tes efforts !"]);
          else if (name === "compliment") out = "Ta créativité et ta gentillesse peuvent faire la différence. 🌟";
          else if (name === "roast") out = "Même ton réveil hésite avant de te réveiller. 😄";
          else if (["wouldyourather","thisorthat"].includes(name)) out = "Tu préfères explorer l'océan ou voyager dans l'espace ?";
          else if (name === "hug") out = "🤗 Une pensée amicale pour toi !";
          else if (name === "wave") out = "Bonjour ! 👋";
          else if (name === "clap") out = "👏👏👏";
          else if (name === "heart") out = "❤️";
          else if (name === "emoji") out = pick(emojis);
          else if (name === "color") out = pick(["Rouge","#E63946","Bleu","#457B9D","Vert","#2A9D8F","Violet","#8A5CF6"]);
          else if (name === "mood") out = pick(["😊 Positif","🚀 Motivé","🌟 Créatif","📚 Concentré"]);
          else if (name === "pickupline") out = "Ton sourire rendrait une journée plus lumineuse. 😊";
          else if (name === "pun") out = "Les livres ont toujours de bonnes histoires à raconter.";
          else if (["tongue","twister"].includes(name)) out = "Un chasseur sachant chasser doit savoir chasser sans son chien.";
          else if (name === "celebrate") out = "🎉 Félicitations !";
          else if (name === "cheer") out = "Tu peux y arriver ! Continue à avancer ! 💪";
          else out = pick(["🎄 Joyeuses fêtes !","Reste positif et continue d'apprendre.","Un peu de gentillesse change beaucoup de choses."]);
        }

        else if (cat === "RANDOM") {
          if (["randomnumber","randombetween"].includes(name)) {
            const lo = args[0] === undefined ? 1 : Number(args[0]);
            const hi = args[1] === undefined ? 100 : Number(args[1]);
            out = Number.isInteger(lo) && Number.isInteger(hi) && hi >= lo && hi - lo <= 1000000 ? String(Math.floor(Math.random() * (hi - lo + 1)) + lo) : "Utilisation : .randombetween 1 100";
          } else if (name === "randomletter") out = String.fromCharCode(65 + Math.floor(Math.random() * 26));
          else if (name === "randomanimal") out = pick(animals);
          else if (name === "randomcountry") out = pick(countries);
          else if (name === "randomfood") out = pick(foods);
          else if (name === "randomday") out = pick(days);
          else if (name === "randommonth") out = pick(months);
          else if (name === "randomyear") out = String(new Date().getFullYear() + Math.floor(Math.random() * 10));
          else if (name === "randomcity") out = pick(["Abidjan","Yamoussoukro","Bouaké","Paris","Tokyo","Accra","Nairobi"]);
          else if (name === "randomsport") out = pick(["Football","Basketball","Tennis","Natation","Athlétisme"]);
          else if (name === "randomteam") out = pick(["Équipe A","Équipe B","Équipe C","Équipe D"]);
          else if (name === "randomword") out = pick(words);
          else if (name === "randomname") out = pick(["Alex","Sam","Maya","Noah","Lina","Amadou"]);
          else if (name === "randomcolor") out = pick(["Rouge","Bleu","Vert","Jaune","Violet","Orange"]);
          else if (name === "randomhex") out = "#" + Math.floor(Math.random()*16777215).toString(16).padStart(6,"0").toUpperCase();
          else if (name === "randomemoji") out = pick(emojis);
          else if (["randomcoin","coin","toss"].includes(name)) out = pick(["Pile","Face"]);
          else if (["randomdice","diceroll"].includes(name)) out = String(1 + Math.floor(Math.random() * 6));
          else if (name === "randomcard") out = pick(["As","Roi","Dame","Valet","10","9","8","7"]);
          else if (name === "shuffle") out = args.length ? [...args].sort(() => Math.random() - .5).join(" ") : "Utilisation : .shuffle rouge bleu vert";
          else if (name === "sortnumber") {
            const z = nums(args).sort((p,q)=>p-q);
            out = z.length ? z.join(", ") : "Utilisation : .sortnumber 4 2 8";
          } else if (name === "numberlist") {
            const count = Math.min(50, Math.max(1, Number(args[0]) || 10));
            out = Array.from({length:count},(_,i)=>i+1).join(", ");
          } else if (name === "pick" || name === "chooseone") out = args.length ? pick(args) : "Utilisation : .pick rouge bleu vert";
          else if (name === "passwordhint") out = "Conseil : crée un mot de passe long et unique. Ne partage jamais ton mot de passe dans une conversation.";
          else if (name === "lottery") out = "Cette commande de tirage n'est pas activée.";
          else out = pick(["7","12","23","42","88","101","starlight","adventure","wonder","kindness"]);
        }

        else if (cat === "DATE") {
          const d = new Date();
          if (name === "tomorrow") d.setDate(d.getDate()+1);
          if (name === "yesterday") d.setDate(d.getDate()-1);
          if (name === "nextweek") d.setDate(d.getDate()+7);
          if (name === "nextmonth") d.setMonth(d.getMonth()+1);
          if (name === "nextyear") d.setFullYear(d.getFullYear()+1);
          if (["time","now","currenttime"].includes(name)) out = d.toLocaleTimeString("fr-FR");
          else if (name === "timezone") out = Intl.DateTimeFormat().resolvedOptions().timeZone;
          else if (["timestamp","unixdate"].includes(name)) out = String(Math.floor(d.getTime()/1000));
          else if (name === "leapyear") out = ((d.getFullYear()%4===0 && d.getFullYear()%100!==0)||d.getFullYear()%400===0) ? "Année bissextile" : "Année non bissextile";
          else if (name === "daysinmonth") out = String(new Date(d.getFullYear(),d.getMonth()+1,0).getDate());
          else if (["weekday","day"].includes(name)) out = d.toLocaleDateString("fr-FR",{weekday:"long"});
          else if (name === "month") out = d.toLocaleDateString("fr-FR",{month:"long"});
          else if (name === "year") out = String(d.getFullYear());
          else if (name === "dayofyear") out = String(Math.floor((d - new Date(d.getFullYear(),0,0))/86400000));
          else if (name === "weeknumber") {
            const t = new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));
            t.setUTCDate(t.getUTCDate()+4-(t.getUTCDay()||7));
            const yearStart = new Date(Date.UTC(t.getUTCFullYear(),0,1));
            out = String(Math.ceil((((t-yearStart)/86400000)+1)/7));
          }
          else if (name === "season") {
            const m = d.getMonth()+1;
            out = m>=3&&m<=5 ? "Printemps" : m>=6&&m<=8 ? "Été" : m>=9&&m<=11 ? "Automne" : "Hiver";
          }
          else if (["greeting","morning","afternoon","evening","night"].includes(name)) {
            const h = d.getHours();
            out = h<12 ? "Bonjour ! ☀️" : h<18 ? "Bon après-midi ! 🌤️" : "Bonsoir ! 🌙";
          }
          else if (name === "calendar") out = `${d.toLocaleDateString("fr-FR",{month:"long",year:"numeric"})}\n${days.join("  ")}\n${Array.from({length:new Date(d.getFullYear(),d.getMonth(),1).getDay()},()=>"  ").join("")}${Array.from({length:new Date(d.getFullYear(),d.getMonth()+1,0).getDate()},(_,i)=>String(i+1).padStart(2," ")).join(" ")}`;
          else out = d.toLocaleString("fr-FR",{dateStyle:"full",timeStyle:"short"});
        }

        else if (cat === "GROUP") {
          if (!chat.endsWith("@g.us") || !metadata) {
            out = "Cette commande fonctionne uniquement dans un groupe WhatsApp.";
          } else {
            const participants = metadata.participants || [];
            const admins = participants.filter(p=>p.admin);
            const ids = participants.map(p=>p.id);
            if (["admins","groupadmins","groupadminslist","adminlist"].includes(name)) {
              out = "👮 ADMINISTRATEURS\n" + admins.map(p=>"• @"+p.id.split("@")[0]).join("\n");
              await sock.sendMessage(chat,{text:out,mentions:admins.map(p=>p.id)});
              return;
            } else if (["members","groupmembers","groupmemberlist"].includes(name)) {
              const list = ids.slice(0,70);
              await sock.sendMessage(chat,{text:`👥 MEMBRES (${ids.length})\n`+list.map(j=>"• @"+j.split("@")[0]).join("\n"),mentions:list});
              return;
            } else if (["membercount","groupmemberscount"].includes(name)) out = `Membres : ${participants.length}`;
            else if (name==="groupname") out = `Nom du groupe : ${metadata.subject}`;
            else if (["groupdesc","groupdescription"].includes(name)) out = `Description : ${metadata.desc || "Aucune description."}`;
            else if (["groupjid","groupjidinfo"].includes(name)) out = `Identifiant du groupe : ${chat}`;
            else if (name==="groupowner") out = `Créateur : ${metadata.owner ? "@"+metadata.owner.split("@")[0] : "Non disponible"}`;
            else if (name==="groupadmincount") out = `Administrateurs : ${admins.length}`;
            else if (["groupinvite","groupinvitecode"].includes(name)) {
              try { out = "Lien du groupe : https://chat.whatsapp.com/"+await sock.groupInviteCode(chat); }
              catch { out = "Le bot doit être administrateur pour obtenir le lien."; }
            }
            else if (["mentionmembers","tagmembers"].includes(name)) {
              await sock.sendMessage(chat,{text:argText || "Bonjour à tous !",mentions:ids});
              return;
            }
            else if (["mentionadmins","tagadmins"].includes(name)) {
              await sock.sendMessage(chat,{text:argText || "Message aux administrateurs.",mentions:admins.map(p=>p.id)});
              return;
            }
            else if (name==="grouptype") out = "Type : groupe WhatsApp";
            else if (name==="groupstatus") out = `État : groupe actif\nMembres : ${participants.length}`;
            else if (name==="groupstats") out = `📊 STATISTIQUES\nNom : ${metadata.subject}\nMembres : ${participants.length}\nAdmins : ${admins.length}`;
            else if (name==="groupactivity") out = `Activité : ${participants.length} membres dans ce groupe.`;
            else if (name==="groupprivacy") out = "Les paramètres de confidentialité sont gérés dans les réglages WhatsApp du groupe.";
            else if (name==="groupcreated") out = "La date de création n'est pas fournie par les métadonnées WhatsApp.";
            else if (name==="groupwelcome") out = "La commande de bienvenue automatique nécessite un système d'événements d'arrivée.";
            else if (name==="groupgoodbye") out = "La commande de départ automatique nécessite un système d'événements de départ.";
            else if (name==="groupemoji") out = "Utilisation : .groupemoji 🎉 (fonction décorative non appliquée automatiquement).";
            else if (name==="groupannounce") out = "Utilise .announce ton message pour envoyer une annonce.";
            else if (name==="grouprules") out = readData("rules.json",{})[chat] || "Aucun règlement enregistré. Un administrateur peut utiliser .setrules.";
            else if (name==="grouphelp" || name==="groupcommands") out = "Commandes groupe : .admins .members .membercount .groupname .groupdesc .groupstats .grouprules .groupinvite";
            else out = `Groupe : ${metadata.subject}\nMembres : ${participants.length}\nAdministrateurs : ${admins.length}`;
          }
        }

        else if (cat === "ADMIN") {
          const target = c.message.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
            || c.message.message?.imageMessage?.contextInfo?.mentionedJid?.[0]
            || c.message.message?.videoMessage?.contextInfo?.mentionedJid?.[0];
          const rules = readData("rules.json",{});
          const notes = readData("notes.json",{});
          const reminders = readData("reminders.json",[]);
          const reports = readData("reports.json",[]);

          if (name==="warn") {
            if (!target) out = "Utilisation : .warn @membre";
            else {
              const warns = readData("warnings.json",{});
              const key = chat+":"+target;
              warns[key] = (warns[key]||0)+1;
              writeData("warnings.json",warns);
              out = `⚠️ Avertissement enregistré.\nTotal : ${warns[key]}`;
            }
          }
          else if (["warnings","warnlist"].includes(name)) {
            const who = target || sender;
            const warns = readData("warnings.json",{});
            out = `Avertissements de @${who.split("@")[0]} : ${warns[chat+":"+who]||0}`;
          }
          else if (name==="resetwarn") {
            if (!target) out = "Utilisation : .resetwarn @membre";
            else {
              const warns = readData("warnings.json",{});
              delete warns[chat+":"+target];
              writeData("warnings.json",warns);
              out = "Compteur d'avertissements réinitialisé.";
            }
          }
          else if (["poll","pollcreate"].includes(name)) {
            const parts = argText.split("|").map(x=>x.trim()).filter(Boolean);
            const question = parts.shift();
            if (!question || parts.length<2 || parts.length>12) out = "Utilisation : .poll Question | Option 1 | Option 2";
            else {
              await sock.sendMessage(chat,{poll:{name:question.slice(0,255),values:parts.map(x=>x.slice(0,100)),selectableCount:1}});
              return;
            }
          }
          else if (["vote","pollresult","pollstatus","pollclose","endpoll"].includes(name)) {
            out = "Les votes et la clôture des sondages natifs sont gérés directement dans WhatsApp. Le bot ne peut pas lire ou modifier leurs résultats avec cette commande.";
          }
          else if (["report","reportuser","reportadmin","bugreport","suggest","suggestion","feedback"].includes(name)) {
            if (!argText) out = `Utilisation : .${name} décris le problème`;
            else {
              reports.push({id:Date.now(),type:name,chat,sender,details:argText.slice(0,3000),createdAt:new Date().toISOString()});
              writeData("reports.json",reports.slice(-1000));
              out = `Ton ${name} a été enregistré localement. Référence : ${Date.now()}`;
            }
          }
          else if (name==="cleantext") out = argText.replace(/https?:\/\/\S+/gi,"[lien]").replace(/\s+/g," ").trim() || "Utilisation : .cleantext ton texte";
          else if (name==="linkcheck") {
            const links = argText.match(/https?:\/\/\S+/gi)||[];
            out = links.length ? "Liens détectés :\n"+links.join("\n")+"\nVérifie-les avant de les ouvrir." : "Aucun lien détecté.";
          }
          else if (name==="setrules") {
            if (!argText) out = "Utilisation : .setrules le règlement du groupe";
            else { rules[chat]=argText.slice(0,3000); writeData("rules.json",rules); out="Règlement enregistré."; }
          }
          else if (name==="getrules") out = rules[chat] || "Aucun règlement enregistré.";
          else if (name==="groupnote") {
            if (!argText) out = notes[chat] || "Aucune note enregistrée.";
            else { notes[chat]=argText.slice(0,3000); writeData("notes.json",notes); out="Note du groupe enregistrée."; }
          }
          else if (name==="announce") {
            if (!argText) out = "Utilisation : .announce ton annonce";
            else { await sock.sendMessage(chat,{text:"📢 ANNONCE\n\n"+argText.slice(0,3000)}); return; }
          }
          else if (name==="reminder") {
            if (!argText) out = reminders.filter(r=>r.chat===chat).map(r=>r.text).join("\n") || "Aucun rappel enregistré. Utilisation : .reminder ton rappel";
            else {
              reminders.push({id:Date.now(),chat,sender,text:argText.slice(0,1000),createdAt:new Date().toISOString()});
              writeData("reminders.json",reminders.slice(-500));
              out = "Rappel enregistré dans la liste. Il ne déclenche pas encore de notification automatique.";
            }
          }
          else if (name==="pininfo") out = "L'état d'épinglage doit être vérifié directement dans les informations du groupe WhatsApp.";
          else if (name==="unbaninfo") out = "La liste des membres bloqués ou retirés doit être consultée dans les paramètres du groupe.";
          else if (["botadmin","checkadmin","checkbotadmin"].includes(name)) {
            const admins = metadata?.participants?.filter(p=>p.admin)||[];
            const bot = metadata?.participants?.find(p=>p.id===sock.user.id || p.id.split(":")[0]===sock.user.id.split(":")[0]);
            out = `Administrateurs du groupe : ${admins.length}\nBot administrateur : ${bot?.admin ? "Oui" : "Non"}`;
          }
          else if (name==="groupaudit") {
            const ps = metadata?.participants||[];
            out = `AUDIT DU GROUPE\nNom : ${metadata?.subject||"Inconnu"}\nMembres : ${ps.length}\nAdministrateurs : ${ps.filter(p=>p.admin).length}`;
          }
          else out = "Commande administrative non disponible.";
        }

        else if (cat === "OWNER") {
          const elapsed = Math.floor((Date.now()-c.startedAt)/1000);
          const uptime = `${Math.floor(elapsed/86400)}j ${Math.floor(elapsed%86400/3600)}h ${Math.floor(elapsed%3600/60)}m`;
          const memory = Math.round(process.memoryUsage().rss/1048576);
          if (["botuptime","botuptimecheck","uptimeinfo"].includes(name)) out = `Temps actif : ${uptime}`;
          else if (["commandcount","commandstats"].includes(name)) out = `Commandes enregistrées : ${c.commandCount}`;
          else if (["botversion","libraryversion"].includes(name)) out = "PAPA NOEL BOT v1.1.0 | Baileys";
          else if (["botname","botidentity"].includes(name)) out = "PAPA NOEL BOT";
          else if (name==="botprefix") out = `Préfixe actuel : ${c.prefix}`;
          else if (["botowner","ownerinfo","botcreator"].includes(name)) out = "Créateur : MADO\nNuméro du propriétaire : Privé";
          else if (name==="botrepo") out = "https://github.com/madotresor587-pixel/PAPA-NO-L-BOT";
          else if (["botnode","nodeversion"].includes(name)) out = `Node.js : ${process.version}`;
          else if (["botplatform","sysinfo"].includes(name)) out = `Plateforme : ${process.platform} / ${process.arch}`;
          else if (["botmemory","botstats"].includes(name)) out = `Mémoire utilisée : ${memory} MB RSS\nTemps actif : ${uptime}\nCommandes : ${c.commandCount}`;
          else if (name==="botname") out = "PAPA NOEL BOT";
          else if (name==="botstatus" || name==="bothealth") out = "État du processus : actif";
          else if (name==="botconfiguration") out = `Préfixe : ${c.prefix}\nNode : ${process.version}\nPlateforme : ${process.platform}`;
          else if (name==="sessionstatus") out = "État de session : informations disponibles dans les journaux de connexion.";
          else if (name==="connectioninfo") out = `Compte connecté : ${sock.user?.id ? "Oui" : "Non"}`;
          else if (name==="dateinfo") out = new Date().toLocaleString("fr-FR");
          else if (name==="botlibrary") out = "Bibliothèque : Baileys";
          else if (name==="botrepo") out = "https://github.com/madotresor587-pixel/PAPA-NO-L-BOT";
          else if (name==="bothelp") out = "Commandes propriétaire : .botstats .botuptime .botnode .botrepo .botconfiguration";
          else if (name==="restartinfo") out = "Pour redémarrer : arrête le processus Node.js puis lance npm start.";
          else if (name==="botlogs") out = "Les journaux sont affichés dans le terminal Termux.";
          else if (["autoread","autotyping","readreceipt","typingstatus","presence","botmode"].includes(name)) out = "Cette option n'est pas configurée dans le système actuel.";
          else out = "Diagnostic PAPA NOEL : .botstats .botuptime .botnode .botrepo";
        }

        if (out) await sock.sendMessage(chat,{text:String(out)});
      };

      register(
        name,
        handler,
        `${cat} command`,
        cat,
        cat==="OWNER",
        cat==="GROUP" || (cat==="ADMIN" && !publicReports.includes(name)),
        cat==="ADMIN" && !publicReports.includes(name)
      );
    }
  }

  const statusCommands = {
    autoview: async c => {
      const value = (c.args?.[0] || "").toLowerCase();

      if (!["on", "off"].includes(value)) {
        await c.sock.sendMessage(c.chat, {
          text: "Utilisation : .autoview on ou .autoview off"
        });
        return;
      }

      updateStatusSettings({ autoview: value === "on" });

      await c.sock.sendMessage(c.chat, {
        text: value === "on"
          ? "✅ Auto View Status activé."
          : "⛔ Auto View Status désactivé."
      });
    },

    autoreact: async c => {
      const value = (c.args?.[0] || "").toLowerCase();

      if (!["on", "off"].includes(value)) {
        await c.sock.sendMessage(c.chat, {
          text: "Utilisation : .autoreact on ou .autoreact off"
        });
        return;
      }

      updateStatusSettings({ autoreact: value === "on" });

      await c.sock.sendMessage(c.chat, {
        text: value === "on"
          ? "❤️ Auto React Status activé. Emoji : ❤️"
          : "⛔ Auto React Status désactivé."
      });
    },

    statussettings: async c => {
      const settings = getStatusSettings();

      await c.sock.sendMessage(c.chat, {
        text:
          "╭┈〔 STATUS SETTINGS 〕\n" +
          "│ Auto View : " + (settings.autoview ? "ON ✅" : "OFF ⛔") + "\n" +
          "│ Auto React : " + (settings.autoreact ? "ON ❤️" : "OFF ⛔") + "\n" +
          "│ Emoji : ❤️\n" +
          "╰━━━━━━━━━━━━━━"
      });
    }
  };

  for (const [name, handler] of Object.entries(statusCommands)) {
    register(
      name,
      handler,
      "STATUS command",
      "OWNER",
      true,
      false,
      false
    );
  }

}
