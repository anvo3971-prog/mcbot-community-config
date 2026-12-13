# MCBOT Community

Minecraft Java multi-server bot generator. The web page creates a local `config.json`; the bot reads it from the same folder as `bot.js`.

## Requirements

- Node.js 18 or newer.
- A Minecraft Java server that permits this type of client and supports offline-mode username authentication.
- A server account/password only if that server uses `/register` or `/login`.

> This project uses Mineflayer with `auth: "offline"`. It does not sign in to Microsoft/Minecraft accounts and cannot join servers that require authenticated online-mode accounts. Follow the server's rules; do not use the bot to bypass anti-bot checks or access restrictions.

## Setup

1. Download the repository files.
2. Open `index.html` in a browser and create `config.json`.
3. Put `config.json` beside `bot.js`. Keep it private: it contains the server password.
4. In that folder, run:

```sh
npm install
npm start
```

## Owner commands

Send these messages in the server chat from the exact owner name configured in `config.json`:

- `treo` — ask the bot to send `/tpa <ownerName>` and handle a clearly recognized confirmation GUI.
- `.spawn` — retry opening the lobby selector.
- `.gui` — print the currently open GUI and its slots to the terminal.
- `.status` — print connection-flow status.

The bot does not guess GUI buttons. If it cannot identify a unique menu choice, it stops and prints the GUI contents so the flow can be checked safely.

## Notes and limitations

- The bot currently does not auto-reconnect after disconnecting. Check the terminal reason before running `npm start` again.
- Server menus differ. Auto-spawn and TPA confirmation may need adjustment for a specific server's menu items.
- Do not share `config.json`, screenshots containing its contents, or your server password.
- The generator validates inputs in the browser; `bot.js` validates them again before connecting.
