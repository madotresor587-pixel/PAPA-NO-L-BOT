# 🎅 PAPA NOEL BOT

English-language WhatsApp command bot built with Baileys.

## Requirements
- Node.js 20 or newer
- WhatsApp account for pairing

## Install
```bash
git clone https://github.com/madotresor587-pixel/PAPA-NO-L-BOT.git
cd PAPA-NO-L-BOT
npm install
cp .env.example .env
nano .env
npm start
```

Set `OWNER_NUMBER` and `PAIRING_NUMBER` in `.env` to your WhatsApp number with country code and digits only. On first connection, the bot prints a pairing code; enter it in WhatsApp > Linked devices > Link with phone number. The bot does not print a QR code. Keep `session/`, `.env`, and `bot-mode.json` private; never commit them.

## Access modes
- `.mode` shows the current mode.
- `.mode public` lets everyone use available commands.
- `.mode self` accepts commands only from the WhatsApp account linked to the bot. Other command attempts receive an English notice.

Only the configured owner can change the mode. The selected mode is saved locally in `bot-mode.json` and is not committed to GitHub.

## Commands
Default prefix: `.`

The bot registers 300 additional commands across:
- TEXT: formatting, counts, encoders and text tools
- FUN: jokes, riddles, trivia and friendly entertainment
- MATH: arithmetic, averages, powers and calculations
- RANDOM: random values, choices, dice and generators
- DATE: date, time, calendar and timestamp tools
- CONVERT: common length, mass, temperature, time and data conversions
- GROUP: group information, member lists and mentions
- ADMIN: group-admin helpers, warnings and reports
- OWNER: bot diagnostics and owner information

The original commands remain available too, including `.menu`, `.ping`, `.alive`, `.tagall`, `.promote`, `.demote`, `.kick`, `.add`, `.open`, `.close`, `.setname`, `.setdesc`, `.say`, `.reverse`, `.count`, `.choose`, `.coinflip` and `.dice`.

Use `.menu` to display the command catalogue. Some commands are local/offline tools; media downloading, AI, and external search require separate API integrations and are not claimed as active here.

Group admin helpers require the sender to be a group admin. Owner diagnostics require the configured owner number.

## Creator
MADO
