# Atlas Sidebar for Paseo

[![npm version](https://img.shields.io/npm/v/@sungjun1116/paseo-atlas-sidebar)](https://www.npmjs.com/package/@sungjun1116/paseo-atlas-sidebar)
[![Paseo Marketplace](https://img.shields.io/badge/Paseo-Marketplace-2563eb)](https://paseo.sh/plugins/sungjun1116/atlas-sidebar)
[![License MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Requires Paseo 0.23.2 or later](https://img.shields.io/badge/Paseo-%E2%89%A50.23.2-555)](https://paseo.sh)

Map your pinned workspaces, connected hosts, projects, chats, and terminals across every machine in [Paseo](https://paseo.sh). Atlas Sidebar groups your work by **Host** by default. Switch in one click to **Provider**, **Date**, **Label**, **Status**, or **Host (flat)**. All views keep the **Project → Workspace** hierarchy except **Host (flat)**, which lists workspaces directly.

![Atlas Sidebar showing pinned workspaces, multi-host project hierarchy, OS icons, and expanded chats and terminals](assets/listing-01-atlas.jpg)

[User guide](OVERVIEW.md) · [한국어 안내](OVERVIEW.ko.md) · [日本語ガイド](OVERVIEW.ja.md) · [中文使用说明](OVERVIEW.zh-CN.md)

## Install

Requires **Paseo 0.23.2** or later.

Install [Atlas Sidebar from the Paseo Marketplace](https://paseo.sh/plugins/sungjun1116/atlas-sidebar) or run the following command to install the same reviewed version.

```bash
paseo plugin add sungjun1116/atlas-sidebar
```

Then open **Settings → Sidebar → Sidebar view → Atlas Sidebar**. Switch back to Paseo's built-in sidebar from the same menu or via the **Toggle Atlas Sidebar** Command Center action. The interface automatically follows Paseo's language in English, Korean, Japanese, and Simplified Chinese.

<details>
<summary>Alternative installation methods</summary>

Direct installs may include changes that have not yet been reviewed for the Paseo Marketplace. Choose one source.

**Latest release on [npm](https://www.npmjs.com/package/@sungjun1116/paseo-atlas-sidebar)**

```bash
paseo plugin add npm:@sungjun1116/paseo-atlas-sidebar
```

**Latest code from GitHub**

```bash
paseo plugin add git:https://github.com/sungjun1116/paseo-atlas-sidebar.git
```

</details>

## Update

Check for updates in Paseo's **Plugins** screen or review and apply updates from the command line.

```bash
paseo plugin update atlas-sidebar
```

Marketplace installations follow the version approved by Paseo. Direct npm installations follow npm releases. If you installed Atlas Sidebar under a custom ID, use the ID shown by `paseo plugin ls`.

## Key capabilities

| Area | What you can do |
| --- | --- |
| **Multi-lens grouping** | Defaults to **Host** grouping with subtle vertical guide lines. Switch anytime from Display options to **Provider** (Claude, Codex, Antigravity, and more), **Date** (Today, Yesterday, Past 7 days, Past 30 days, Older), **Label**, **Status**, or **Host (flat)** — all organizing rows into **Project → Workspace** (except Host flat). [See the grouping lenses](assets/listing-02-lenses.jpg). |
| **Collapsed host peeks** | Collapse a host while keeping active projects visible with their highest-priority status dot. Click a peeked project to expand only that project without expanding the entire host. |
| **Hybrid sort & drag order** | Drag hosts, projects, and workspaces on desktop (or use Move up / Move down on any device). Pinned items stay in your manual order (newest pin first by default). In regular groups, workspaces or projects with newer prompt activity automatically rise above older dragged items. |
| **Search & facet filters** | Press `Mod+Alt+F` to focus search across workspace titles, branches, hosts, projects, labels, chat titles, and providers. Combine status, provider, host, project, and label filters with one-click removable chips. |
| **Nested chats & terminals** | Click the count badge on any workspace row to expand its non-background chats, terminals, and scripts inline. |
| **Studio settings** | Customize presets, density, text scale, row layout (Quiet, Single line, Two lines), selection highlight (Accent bar, Accent fill, Neutral), search bar shape, row limits, and host icons/OS badges with a live preview canvas. [Preview the settings studio](assets/listing-03-settings.jpg). |

## Grouping lenses

![Atlas Sidebar grouping lenses showing Host default alongside cross-host Provider and Date views](assets/listing-02-lenses.jpg)

## Settings studio

![Atlas Sidebar Studio Settings with quick presets, row layouts, selection highlights, and live preview](assets/listing-03-settings.jpg)

## Privacy

Atlas Sidebar is a client-only plugin with no daemon subprocess and collects no telemetry. It reads workspace, project, agent, and terminal state solely through Paseo's plugin API and stores UI preferences locally on your device. See [Data access and limits](OVERVIEW.md#data-access-and-limits).

## Contributing

See the [contributing guide](CONTRIBUTING.md) to report a bug, suggest a feature, improve translations, or test a change in Paseo.

## Development

```bash
npm ci
npm run typecheck && npm test
paseo plugin add /absolute/path/to/atlas-sidebar
```

## License

[MIT](LICENSE)
