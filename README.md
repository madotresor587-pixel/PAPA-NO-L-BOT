# 🎅 PAPA NOEL BOT

An English-language WhatsApp command bot built with Baileys.

## Requirements
- Node.js 20 or newer
- A WhatsApp account for pairing

## Setup
```bash
git clone https://github.com/madotresor587-pixel/PAPA-NO-L-BOT.git
cd PAPA-NO-L-BOT
npm install
cp .env.example .env
```

Edit `.env` and set your WhatsApp owner number with country code, without the plus sign.

Start the bot:
```bash
npm start
```

Scan the QR code from WhatsApp > Linked devices. Keep the `session/` folder private and never upload it.

## Commands
Prefix: `.`

### General
`.menu`, `.help`, `.ping`, `.alive`, `.runtime`, `.uptime`, `.owner`, `.info`, `.jid`

### Group
`.groupinfo`, `.tagall`, `.hidetag`, `.link`, `.grouplink`, `.revoke`, `.promote`, `.demote`, `.kick`, `.remove`, `.add`, `.open`, `.close`, `.setname`, `.setdesc`, `.delete`, `.del`

### Text & Fun
`.say`, `.echo`, `.reverse`, `.count`, `.choose`, `.coinflip`, `.dice`

Group moderation commands require the sender to be a group admin and the bot to have group-admin permissions where WhatsApp requires them.

## Creator
MADO
