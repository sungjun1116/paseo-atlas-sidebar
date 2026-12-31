Atlas Sidebar replaces Paseo's sidebar list with a multi-host workspace navigator. It groups workspaces by host and project by default, supports cross-host grouping lenses by provider, activity date, and label, and includes a live-preview settings studio.

## How it works

Choose **Atlas Sidebar** under **Settings → Sidebar → Sidebar view**. Installation leaves your current sidebar selection unchanged until you select Atlas Sidebar or run the **Toggle Atlas Sidebar** action from the Command Center.

### Grouping lenses

Open **Display options** inside the right side of the search bar to switch grouping modes:

- **Host (default):** Organizes each connected host with its projects and workspaces, connected by a vertical depth guide line. Collapsing a project hides its workspaces and shows a single highest-priority status badge on the project icon (needs input, failed, running, waiting, attention). When **Show active projects under collapsed hosts** is enabled (on by default), collapsing a host keeps projects that have ongoing work visible; clicking one expands only that project without expanding the entire host.
- **Provider:** Groups workspaces across all connected hosts by their active or primary agent provider (such as Claude, Codex, Antigravity, or No agent), then organizes them into **Project → Workspace**.
- **Date:** Groups workspaces across all hosts by last activity time into **Today**, **Yesterday**, **Past 7 days**, **Past 30 days**, and **Older**, organized into **Project → Workspace**.
- **Label:** Groups workspaces across all hosts by workspace label (with unlabeled workspaces in **No label** at the bottom), organized into **Project → Workspace**.
- **Status:** Groups workspaces across all hosts by live status bucket, organized into **Project → Workspace**.
- **Host (flat):** Lists workspaces directly under each host without project headers.

### Sorting, pins, and manual ordering

- **Pinned workspaces:** Shown once in the **Pinned** section at the top. Pinned items default to most-recently-pinned first (`pinnedAt` descending). Dragging pinned rows on desktop (or using **Move up** / **Move down**) saves a fixed manual order that stays unchanged when new prompts arrive or when you change sort options. Newly pinned workspaces appear at the top.
- **Regular groups:** Default to **Last prompt** (`lastPromptAt`, falling back to `createdAt`), with **Created**, **Status**, and **Status change** also available depending on the grouping mode. You can drag hosts, projects, and workspaces on desktop (press `Escape` to cancel) or use **Move up** and **Move down** from context menus. After a manual drag, any workspace, project, or host that receives newer sort activity than the drag timestamp automatically rises above older dragged items; selecting a sort option in Display options resets non-pinned manual order immediately.

### Search, filters, and inline trees

- Press `Mod+Alt+F` (rebindable in **Settings → Shortcuts**) or click the search bar to search across workspace titles, branches, hosts, projects, labels, chat titles, and agent providers.
- Combine **Status**, **Provider**, **Host**, **Project**, and **Label** filters from Display options. Active filters appear as removable chips below the search bar.
- Click the count badge on a workspace row to expand its non-background chats, terminals, and scripts inline.
- Right-click (or long-press on touch devices) hosts, projects, workspaces, or chats to pin, move, collapse or expand groups, mark unread items as read, copy paths or branch names, rename, hide projects from the sidebar, archive workspaces (with a 10-second undo banner), or remove projects from Paseo.

### Settings studio

Open **Settings → Plugins → Atlas Sidebar** to configure:

- **Style:** Quick presets (Paseo Default, Dense Control, Relaxed), row layout (Quiet with hover detail card, Single line, Two lines), active row highlight (Accent bar, Accent fill, Neutral), density preset, text scale, search bar shape, bold active title, and project icons — all reflected in a live preview canvas.
- **Groups & Tree:** Default grouping lens, nested chats and terminals, active project peeks under collapsed hosts, hover quick actions, per-group row cap (with protected active/selected rows), hidden project restoration, and order resets.
- **Hosts:** Optional host OS icons (auto-inferred from project paths or set manually) and per-host icon overrides.

## Setup

- Requires **Paseo 0.23.2 or later**.
- No external tools, accounts, tokens, or daemon configuration are required.
- Automatically follows Paseo's language in **English**, **Korean**, **Japanese**, and **Simplified Chinese** (other locales fall back to English).

## Data access and limits

Atlas Sidebar is a client-only plugin with no server subprocess. It makes no direct network requests of its own and collects no telemetry.

- **Data read:** Reads connected host summaries, projects, workspaces, non-background agents, and open terminals through the Paseo client plugin API.
- **Actions performed:** On explicit user interaction, calls Paseo client APIs to open items, pin or unpin workspaces, rename projects and workspaces, clear unread attention, archive or unarchive workspaces, remove projects from Paseo, and copy paths or branch names to the device clipboard. Removing a project shows a confirmation dialog with the project's full workspace count and archives its workspaces on the host while keeping local files on disk.
- **Local storage:** Saves sidebar UI state (collapsed sections, grouping, sort, filters, visual preferences, host icons/OS overrides, hidden projects, and manual ordering) in Paseo's device-scoped plugin settings on the local device. Nothing is sent to third-party services.
- **Limitations:** Drag-and-drop row reordering is available on desktop/web; mobile and touch devices use **Move up** and **Move down** in long-press menus. Terminal listing requires connected hosts running Paseo 0.23.2 or later with terminal collection support. Offline hosts display a disconnected indicator beside the host name until reconnected.
