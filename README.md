# MCBOT Community

Minecraft Java multi-server bot with a browser generator that outputs a complete, configured `bot.js` file.

## Requirements

- Node.js 18 or newer.
- A Minecraft Java server that permits this type of client and supports offline-mode username authentication.
- A server password only if that server asks the bot to use `/register` or `/login`.

> This project uses Mineflayer with `auth: "offline"`. It does not sign in to Microsoft/Minecraft accounts and cannot join servers that require authenticated online-mode accounts. Follow the server's rules; do not use the bot to bypass anti-bot checks or access restrictions.

## Setup

1. Download the repository ZIP and extract it.
2. Open the GitHub Pages generator (`index.html`) in a browser.
3. Enter the server and player details, then press **HOÀN TẤT · TẠO CODE**.
4. Copy or download the complete generated `bot.js` from the code panel.
5. Replace the repository's `bot.js` with the generated one.
6. In the project folder, run:

```sh
npm install
npm run check
npm start
```

The generator inserts the configuration directly into the JavaScript source. It does not create a separate `config.json`. The generated source contains the server password when one was entered; keep it private and do not post it publicly.

The `check` command parses `bot.js` for JavaScript syntax errors. It does not replace testing against your actual server.

## Owner commands

Send these messages in the server chat from the exact owner name entered in the generator:

- `treo` — ask the bot to send `/tpa <ownerName>` and handle a clearly recognized confirmation GUI.
- `.spawn` — retry opening the lobby selector.
- `.gui` — print the currently open GUI and its slots to the terminal.
- `.status` — print connection-flow status.

The bot does not guess GUI buttons. If it cannot identify a unique menu choice, it stops and prints the GUI contents so the flow can be checked safely.

## Notes and limitations

- The bot currently does not auto-reconnect after disconnecting. Check the terminal reason before running `npm start` again.
- Server menus differ. Auto-spawn recognizes Survival/Sinh ton and may follow a next menu only when another supported item is recognized. It will not guess unknown world/mode buttons. TPA acceptance currently recognizes a unique green/lime stained-glass item; servers using another icon need a server-specific mapping.
- `.gitignore` excludes `node_modules/`.
- The generator validates inputs in the browser; `bot.js` validates them again before connecting.
