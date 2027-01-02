# Contributing to Atlas Sidebar

Bug reports, reproductions, translations, documentation, and code changes are welcome. If you can reproduce a problem but don't have a fix, sharing the steps is a useful contribution on its own.

## Report a bug

Search [existing issues](https://github.com/sungjun1116/paseo-atlas-sidebar/issues) first. If you find a match, add any new evidence there. Otherwise, [open an issue](https://github.com/sungjun1116/paseo-atlas-sidebar/issues/new) with the following details.

- Your Paseo and Atlas Sidebar versions, platform, and installation method (Marketplace, npm, Git, or local folder).
- The smallest set of steps that reproduces the problem, what you expected, and what happened.
- Relevant settings such as grouping, sort order, active filters, and the number of connected hosts.
- A screenshot, short recording, or log excerpt if it helps explain the problem.

Use sample data or redact private paths, host names, chat content, and credentials before sharing. If the same problem occurs in Paseo's built-in sidebar, mention that too.

## Suggest a feature

For a new feature or a change to default behavior, start with an issue before investing in a large implementation. Describe the task, how you handle it today, and where you get stuck. A small example of the desired result helps.

For example, if you want a new sort option, show the order of three workspaces before and after a new prompt arrives. Explain what should happen to pinned or manually reordered items.

Small corrections and focused fixes for reproducible bugs can go straight to a pull request.

## Work on the plugin

Fork the repository, clone your fork, and create a branch from `main`. We recommend Node.js 24 with npm. Testing in the app requires Paseo 0.23.2 or later. From the repository root, run the checks.

```sh
npm ci
npm run typecheck
npm test
```

To try a code change in Paseo, first run `paseo plugin ls`. If you already have Atlas Sidebar installed, use a separate test host to avoid replacing your existing installation. On a host without Atlas Sidebar, install your trusted checkout by path.

```sh
paseo plugin add "$PWD"
paseo plugin ls
```

Confirm that the listed path points to your checkout and the status is `running`. Select **Settings → Sidebar → Sidebar view → Atlas Sidebar**. After editing the source, run `paseo plugin reload atlas-sidebar`. If you chose a custom ID, use the ID shown by `paseo plugin ls`.

### Where to make changes

- **Grouping, filtering, and ordering** — See [client/model.ts](client/model.ts) and [tests/sidebar.test.mjs](tests/sidebar.test.mjs).
- **Layout and interactions** — Start with [client/sidebar.tsx](client/sidebar.tsx) and [client/rows.tsx](client/rows.tsx). Keep browser-specific behavior in [client/web.ts](client/web.ts). Use the [public Paseo plugin API](https://paseo.sh/docs/reference/plugins) and preserve touch and keyboard access.
- **Preferences** — Check [shared/settings.ts](shared/settings.ts). Verify that existing saved settings still load.
- **Translations** — Update [client/strings.ts](client/strings.ts) for English, Korean, Japanese, and Simplified Chinese when adding UI text. Keep placeholders consistent. [tests/i18n.test.mjs](tests/i18n.test.mjs) checks the translations.
- **Documentation** — Keep installation instructions in the [README](README.md). The Marketplace uses [OVERVIEW.md](OVERVIEW.md) and its translations. Keep affected guides in sync and leave installation commands out of them.

## Verify the change

For a bug fix, reproduce the problem first. Add a regression test that fails before the fix and passes afterward wherever possible. Run the checks above and try the affected workflow in Paseo.

Choose checks that fit the change. For example, after changing drag ordering, move a workspace with the mouse and then use **Move up** or **Move down** from the menu. Reload the plugin and check that the order persists. For a layout change, check wide and narrow windows in light and dark themes.

For documentation-only changes, preview the Markdown and check the links and examples. You can skip the app setup.

## Open a pull request

Keep each PR focused on one user-visible problem or improvement. Target `main` and link any related issue. Separate unrelated cleanup from the change.

- **Problem** — What was difficult or broken for the user?
- **Change** — What does the user experience now? Mention any intentional limits or trade-offs.
- **Verification** — List the commands you ran, the steps you tried, and the results. Include before-and-after screenshots for visual changes or a short recording for interactions.
- **Coverage** — Name the platforms you tested and any affected ones you couldn't check. Identify simulated environments separately from physical devices.

AI-assisted contributions are welcome. Review the diff yourself and verify the behavior you describe. If you couldn't verify something, say so in the PR.
