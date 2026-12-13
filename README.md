# MCBOT Community

Minecraft Java bot with a browser generator that creates isolated saved bot profiles and unique Termux activation commands.

## Requirements

- Termux on Android with Node.js and npm installed.
- A Minecraft Java server that permits this type of client and supports offline-mode username authentication.
- A server password only if the server asks the bot to use `/register` or `/login`.

> This project uses Mineflayer with `auth: "offline"`. It does not sign in to Microsoft/Minecraft accounts and cannot join servers that require authenticated online-mode accounts. Follow the server's rules; do not use the bot to bypass anti-bot checks or access restrictions.

## Setup and use

1. Open the MCBOT Community Generator webpage and fill in the bot settings.
2. Press **SAO CHÉP LỆNH CÀI ĐẶT (1 LẦN)** and paste that command into Termux.
3. The installer saves this bot as `$HOME/.mcbot-community/profiles/<activation-code>/bot.js`, installs the shared Mineflayer runtime, checks the source syntax, and creates a launcher command in `$PREFIX/bin/`.
4. Keep the displayed activation code. On later sessions, open Termux and type that code as a command to start the saved bot.
5. Generate another profile to install another bot. Each profile gets a random 64-bit activation code and a separate directory. If a code already exists, the installer refuses to overwrite it.

The setup command is a one-time installer; the activation code is the recurring launch command. The generated bot source embeds the supplied server settings, including the server password when provided. Keep the activation code and generated bot private.

## Owner commands

Send these messages in the server chat from the exact owner name entered in the generator:

- `treo` — ask the bot to send `/tpa <ownerName>` and handle a recognized confirmation GUI.
- `.spawn` — retry opening the lobby selector.
- `.gui` — print the currently open GUI and its slots to the terminal.
- `.status` — print connection-flow status.

The bot does not guess unknown GUI choices. Server menu layouts vary and require server-specific verification.

## Notes and limitations

- The bot currently does not auto-reconnect after disconnecting.
- Auto-spawn recognizes Survival/Sinh ton and may follow another menu only when a supported item is recognized. TPA acceptance currently recognizes a unique green/lime stained-glass item; other server GUI designs need a server-specific mapping.
- Static syntax checks do not guarantee compatibility with a live server or its protocol version.
