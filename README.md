# Orrery

An app for storyboarding a world. Everything in it, from a galaxy to a bar stool, has a **board** (cards, notes, pictures) and a **page** (a document), and can hold other things inside it.

## Start

Double-click **Start Orrery.cmd**. The first start installs and builds, which needs [Node 24](https://nodejs.org) and a minute. It opens http://localhost:5200 in its own window. Keep the black window open while you work.

## The basics

| To | Do this |
|---|---|
| Add something | Double-click the board, or press `A`. `N` adds a sticky note. |
| Use a ready-made planet, empire, ship… | Open **Library** on the left, then click it or drag it in |
| Go inside something | Double-click it. The path at the top leads back out. |
| Write about it | Hover and click the page icon, or switch to **Page**. `@` links something, `/` adds headings and lists. |
| Connect two things | Drag from one of the dots on a card's edge to another card |
| Show the same thing in two places | Drag it from the outline onto the board. It becomes a shortcut. |
| Use your own map | The mountain button, then "Upload a map or picture" |
| Move a group | Put a frame around it and drag the frame's title |
| Select several | Hold Shift and drag, or Ctrl-click |
| Find anything | `Ctrl+K` |
| Undo anything, including what Claude did | `Ctrl+Z`, or the clock button for the history |

**Timeline** shows everything with a year. **Connections** shows who is tied to whom. **Loose ends** lists contradictions and unfinished things.

## Claude

`.claude/skills/orrery` teaches Claude to work on your world through `cli/orrery.ts`. Claude sees what you have open and selected, so "add three moons to this planet" works. Its changes appear live and can be undone.

## Your files

Worlds live in `data/worlds`, with documents as Markdown and hourly backups. Nothing is sent anywhere. **Settings → Export** makes a zip that also contains readable Markdown pages. Copy the `data` folder to back everything up. Git ignores it.

## For developers

`npm run build`, `npm start`, `npm run check` (types and tests), `npm run test:e2e` (browser). [docs/DESIGN.md](docs/DESIGN.md) explains how it works, [docs/RESEARCH.md](docs/RESEARCH.md) why it is like this.
