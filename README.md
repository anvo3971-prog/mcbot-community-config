# MCBOT Community

Minecraft Java multi-server bot generator. The web page creates a local `config.json`; the bot reads it from the same folder as `bot.js`.

## Requirements

- Node.js 18 or newer.
- A Minecraft Java server that permits this type of client and supports offline-mode username authentication.
- A server password only if that server asks the bot to use `/register` or `/login`; the generator allows this field to be blank.

> This project uses Mineflayer with `auth: "offline"`. It does not sign in to Microsoft/Minecraft accounts and cannot join servers that require authenticated online-mode accounts. Follow the server's rules; do not use the bot to bypass anti-bot checks or access restrictions.

## Setup

1. Download the repository files.
2. Open `index.html` in a browser and create `config.json`.
3. Put `config.json` beside `bot.js`. Keep it private: it contains the server password.
4. In that folder, run:

```sh
npm install
npm run check
npm start
```

The `check` command parses `bot.js` for JavaScript syntax errors. It does not replace testing against your actual server.

## Owner commands

Send these messages in the server chat from the exact owner name configured in `config.json`:

- `treo` — ask the bot to send `/tpa <ownerName>` and handle a clearly recognized confirmation GUI.
- `.spawn` — retry opening the lobby selector.
- `.gui` — print the currently open GUI and its slots to the terminal.
- `.status` — print connection-flow status.

The bot does not guess GUI buttons. If it cannot identify a unique menu choice, it stops and prints the GUI contents so the flow can be checked safely.

## Notes and limitations

- The bot currently does not auto-reconnect after disconnecting. Check the terminal reason before running `npm start` again.
- Server menus differ. Auto-spawn recognizes Survival/Sinh ton and may follow a next menu only when another supported item is recognized. It will not guess unknown world/mode buttons. TPA acceptance currently recognizes a unique green/lime stained-glass item; servers using another icon need a server-specific mapping.
- `.gitignore` excludes `config.json` and `node_modules/`. Keep `config.json` private and do not share screenshots containing its contents or your server password.
- The generator validates inputs in the browser; `bot.js` validates them again before connecting.
