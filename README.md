# Polistar

An app for storyboarding a world. Everything in it, from a galaxy to a bar stool, has a **board** (cards, notes, pictures) and a **page** (a document), and can hold other things inside it.

## Start

Double-click **Start Polistar.cmd**. The first start installs and builds, which needs [Node 24](https://nodejs.org) and a minute. It opens http://localhost:5200 in its own window. Keep the black window open while you work.

## The basics

| To | Do this |
|---|---|
| Add something | Double-click the board, or press `A`. `N` adds a sticky note. **Document** in the same menu puts a page of writing on the board. |
| Use a ready-made planet, empire, ship… | Open **Library** on the left, then click it or drag it in |
| Go inside something | Double-click it. The path at the top leads back out. |
| Write about it | Hover and click the page icon, or switch to **Page**. `@` links something, `/` adds headings and lists. |
| Write a chapter | Open **Documents** on the left. **New book**, then the `+` beside it for sections, chapters and subchapters. Drag to reorder. |
| See where a document is on the map | Right-click it in **Documents**, then **Show on the map** |
| Rename, move, copy or delete something | Right-click it in the sidebar. The empty space there belongs to the folder at the end of the list. |
| Link a word to a place | Highlight it, click **Link**, pick the place. Clicking the link goes there and keeps the document open at the side. |
| Return to where you were | The arrows at the top left, or `Alt+Left` and `Alt+Right`. This never changes your work. |
| Add your own assets | Select something and click **Save to Library**, or open **Library** and click **Add my own pictures**. They work in every world. |
| Bring in an Obsidian vault | **All worlds → Import an Obsidian vault**. You can correct what each note becomes first. The vault is only read, never changed. |
| Mark an era on the timeline | **Timeline → Add era**, or double click the strip along its top. An era has details and a page like anything else: click it, or double click to write. |
| Connect two things | Drag from one of the dots on a card's edge to another card |
| Show the same thing in two places | Drag it from the outline onto the board. It becomes a shortcut. |
| Use your own map | The mountain button, then "Upload a map or picture" |
| Move a group | Put a frame around it and drag the frame's title |
| Select several | On the board: hold Shift and drag, or Ctrl-click. In the sidebar: Ctrl-click to add one, Shift-click for a range. Then drag them, right-click, or press Delete. |
| Find anything | `Ctrl+K` |
| Save | Nothing to do: it saves as you type. `Ctrl+S` saves at once. |
| Undo anything, including what Claude did | `Ctrl+Z`, or the clock button for the history |

**Timeline** shows everything with a year. Set its lanes to **By place** to see the tree of what is inside what down the left side. **Connections** shows who is tied to whom. **Loose ends** lists contradictions and unfinished things.

## Claude

`.claude/skills/polistar` teaches Claude to work on your world through `cli/polistar.ts`. Claude sees what you have open and selected, so "add three moons to this planet" works. Its changes appear live and can be undone.

## Your files

Worlds live in `data/worlds`, with documents as Markdown and hourly backups. Nothing is sent anywhere. **Settings → Export** makes a zip that also contains readable Markdown pages, and each book as one file. Your own assets live in `data/library`. Copy the `data` folder to back everything up. Git ignores it.

## For developers

`npm run build`, `npm start`, `npm run check` (types and tests), `npm run test:e2e` (browser). [docs/DESIGN.md](docs/DESIGN.md) explains how it works, [docs/RESEARCH.md](docs/RESEARCH.md) why it is like this.

## License

[MIT](LICENSE)
