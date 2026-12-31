import assert from "node:assert/strict";
import test from "node:test";
import { initialSelection, sidebarState } from "../shared/settings.ts";
import {
  agentIndicator,
  buildTree,
  capGroupRows,
  collapsedProjectStatus,
  dateBucket,
  projectsUnderCollapsedHost,
  effectiveSort,
  inferSystem,
  isCrossHostGrouping,
  memberships,
  membershipsFor,
  moveInOrder,
  offlineHosts,
  renameFallback,
  resolveAppearance,
  tooltipPosition,
  withAlpha,
  workspaceFilter,
  workspaceOrder,
  workspaceTitle,
} from "../client/model.ts";

const hosts = [
  { serverId: "a", label: "Mac", status: "online" },
  { serverId: "b", label: "ThinkPad", status: "error" },
];
const names = new Map(hosts.map(({ serverId, label }) => [serverId, label]));
const projects = hosts.map(({ serverId: hostId }) => ({
  key: hostId + "/repo",
  title: "Repo",
  items: [{ key: hostId + "/repo", id: "repo", hostId }],
}));
const projectNames = new Map(projects.map(({ key, title }) => [key, title]));

function workspace(name, patch = {}) {
  const hostId = patch.hostId ?? "a";
  return {
    name,
    hostId,
    ref: { key: hostId + "/" + name, hostId },
    project: projects.find((p) => p.items[0].hostId === hostId).items[0],
    indicator: "done",
    labels: [],
    ...patch,
  };
}
const items = [
  workspace("first", {
    labels: ["Review"],
    createdAt: "2026-01-01",
    lastPromptAt: "2026-12-01",
    indicator: "attention",
  }),
  workspace("second", { createdAt: "2026-02-01", indicator: "running", branch: "feat/test" }),
  workspace("pin", { pinnedAt: "2026-02-01", labels: ["Review"] }),
  workspace("other", { hostId: "b", labels: ["  ReVIEW "] }),
  workspace("loose", { project: null }),
  workspace("hidden", { background: true }),
];

function projectTree(values, query = "") {
  const options = sidebarState.schema.parse(values);
  const filtered = items.filter(workspaceFilter(options, query, names, projectNames));
  const groups = new Map();
  for (const item of filtered.sort(workspaceOrder(effectiveSort(options)))) {
    for (const key of memberships(item)) {
      if (!groups.has(key)) groups.set(key, { key, items: [] });
      groups.get(key).items.push(item.ref);
    }
  }
  return buildTree(hosts, projects, [...groups.values()], query, options);
}

test("an offline host stays offline across retries and recovers independently", () => {
  let offline = new Set();
  function update(status) {
    offline = offlineHosts([hosts[0], { ...hosts[1], status }], offline);
    return [...offline];
  }
  assert.deepEqual(update("connecting"), []);
  for (const status of ["error", "connecting", "idle", "offline", "connecting"]) {
    assert.deepEqual(update(status), ["b"]);
  }
  assert.deepEqual(update("online"), []);
  assert.deepEqual(update("connecting"), []);
  update("error");
  assert.equal(offlineHosts([hosts[0]], offline).size, 0);
});

test("existing device settings keep folds and icons and acquire view defaults", () => {
  const old = { collapsed: ["host:a"], showBackground: true, hostIcons: { a: "cloud" } };
  const options = sidebarState.schema.parse(old);
  for (const key of Object.keys(old)) assert.deepEqual(options[key], old[key]);
  assert.equal(options.grouping, "project");
  assert.equal(effectiveSort(options), "lastPrompt");
  assert.equal(initialSelection.schema.parse({}).applied, false);
  assert.equal(initialSelection.schema.parse({ applied: true }).applied, true);
});

test("host, status and flat modes organize rows properly and show pins once", () => {
  for (const grouping of ["project", "status", "none"]) {
    const { tree, pinned, lensSections } = projectTree({ grouping });
    assert.deepEqual(
      pinned.map((item) => item.key),
      ["a/pin"],
    );
    if (grouping === "status") {
      assert.deepEqual(tree, []);
      assert.deepEqual(
        lensSections.map((s) => s.indicator),
        ["attention", "running", "done"],
      );
      const rows = lensSections.flatMap((s) => s.children.flatMap((c) => c.items));
      assert.deepEqual(rows.map((item) => item.key).sort(), [
        "a/first",
        "a/loose",
        "a/second",
        "b/other",
      ]);
      // Done status section groups its workspaces into Project → Workspace (including No project).
      const done = lensSections.find((s) => s.indicator === "done");
      assert.deepEqual(
        done.children.map((c) => [c.project?.key ?? "loose", c.items.map((r) => r.key)]),
        [
          ["b/repo", ["b/other"]],
          ["loose", ["a/loose"]],
        ],
      );
    } else {
      const rows = tree.flatMap((node) =>
        grouping === "none" ? node.items : node.children.flatMap((child) => child.items),
      );
      assert.deepEqual(rows.map((item) => item.key).sort(), [
        "a/first",
        "a/loose",
        "a/second",
        "b/other",
      ]);
      const mac = tree.find((node) => node.host.serverId === "a");
      assert.equal(mac.items.length, 3);
      if (grouping === "none") assert.deepEqual(mac.children, []);
    }
  }
});

test("multiple labels match any, combine with host/project/search, and include pinned rows", () => {
  const { tree, pinned } = projectTree(
    { labelFilters: ["review", "other"], projectFilters: ["a/repo"] },
    "mac",
  );
  assert.deepEqual(
    tree.map((n) => n.host.serverId),
    ["a"],
  );
  assert.deepEqual(
    tree[0].items.map((item) => item.key),
    ["a/first"],
  );
  assert.equal(pinned.length, 1);
  assert.equal(
    projectTree({ hostFilters: ["b"], labelFilters: ["review"] }).tree[0].items.length,
    1,
  );
  assert.equal(projectTree({ hostFilters: ["b"] }).pinned.length, 0);
  assert.equal(projectTree({ labelFilters: [""] }).tree[0].items.length, 2);
  assert.equal(
    projectTree({ labelFilters: ["", "review"], showBackground: true }).tree[0].items.length,
    4,
  );
  assert.equal(projectTree({ projectFilters: [""] }).tree[0].items[0].key, "a/loose");
  assert.equal(projectTree({ labelFilters: ["missing"] }).tree.length, 0);
  assert.equal(projectTree({}, "feat/test").tree[0].items[0].key, "a/second");
});

test("each sort uses its own timestamp and branch titles fall back to title or name", () => {
  const order = (sort) => items.slice(0, 2).sort(workspaceOrder(sort))[0].name;
  assert.equal(order("created"), "second");
  assert.equal(order("lastPrompt"), "first");
  assert.equal(order("status"), "first");
  const changed = [items[0], { ...items[1], statusEnteredAt: "2026-01-01" }];
  assert.equal(changed.sort(workspaceOrder("statusChange"))[0].name, "second");
  assert.equal(effectiveSort({ grouping: "project", sort: "statusChange" }), "created");
  assert.equal(effectiveSort({ grouping: "status", sort: "lastPrompt" }), "status");
  assert.equal(workspaceTitle(items[1], "branch"), "feat/test");
  assert.equal(workspaceTitle({ ...items[0], title: "Custom" }, "branch"), "Custom");
  assert.equal(workspaceTitle(items[0], "branch"), "first");
});

test("legacy showHost setting is ignored and tooltip position stays within container bounds", () => {
  const parsed = sidebarState.schema.parse({ showHost: true });
  assert.equal("showHost" in parsed, false);

  assert.deepEqual(
    tooltipPosition({ x: 171, y: 44, width: 24, height: 24 }, { width: 76, height: 28 }, 260),
    { left: 145, top: 76 },
  );
  assert.deepEqual(
    tooltipPosition({ x: 223, y: 44, width: 26, height: 24 }, { width: 76, height: 28 }, 260),
    { left: 176, top: 76 },
  );
  assert.deepEqual(
    tooltipPosition({ x: 4, y: 44, width: 24, height: 24 }, { width: 76, height: 28 }, 260),
    { left: 8, top: 76 },
  );
});

test("host and project pinning, manual order, and hidden projects behave consistently", () => {
  const { tree: pinnedTree } = projectTree({ pinnedHosts: ["b"] });
  assert.deepEqual(
    pinnedTree.map((n) => n.host.serverId),
    ["b", "a"],
  );

  const { tree: orderedTree } = projectTree({ hostOrder: ["b", "a"] });
  assert.deepEqual(
    orderedTree.map((n) => n.host.serverId),
    ["b", "a"],
  );

  assert.deepEqual(moveInOrder(["a", "b", "c"], ["a", "b"], "b", -1), ["b", "a", "c"]);
  assert.deepEqual(moveInOrder([], ["a", "b", "c"], "a", 1), ["b", "a", "c"]);

  const { tree: hiddenTree } = projectTree({ hiddenProjects: ["a/repo"] });
  const mac = hiddenTree.find((n) => n.host.serverId === "a");
  assert.equal(mac.children.some((c) => c.project?.key === "a/repo"), false);
  // Searching still reveals hidden projects.
  const { tree: searchedTree } = projectTree({ hiddenProjects: ["a/repo"] }, "first");
  assert.equal(searchedTree[0].children[0].project?.key, "a/repo");
});

test("status, provider, collapsed selection, row capping, and agent status helpers", () => {
  const options = sidebarState.schema.parse({
    statusFilters: ["running"],
    providerFilters: ["claude"],
  });
  const agentInfo = new Map([
    ["a/first", { providers: ["codex"], titles: ["Refactor API"] }],
    ["a/second", { providers: ["claude"], titles: ["Fix sidebar"] }],
  ]);
  const matched = items.filter(workspaceFilter(options, "", names, projectNames, agentInfo));
  assert.deepEqual(
    matched.map((w) => w.ref.key),
    ["a/second"],
  );

  const searchByChat = items.filter(
    workspaceFilter(sidebarState.schema.parse({}), "refactor api", names, projectNames, agentInfo),
  );
  assert.deepEqual(
    searchByChat.map((w) => w.ref.key),
    ["a/first"],
  );

  const statuses = new Map([
    ["w1", "done"],
    ["w2", "running"],
    ["w3", "needs_input"],
    ["w4", "waiting"],
    ["w5", "done"],
    ["w6", "done"],
    ["w7", "done"],
  ]);
  const refs = ["w1", "w2", "w3", "w4", "w5", "w6", "w7"].map((key) => ({ key, hostId: "a" }));

  const capped = capGroupRows(refs, 2, 0, statuses, "w6");
  assert.deepEqual(
    capped.visible.map((r) => r.key),
    ["w1", "w2", "w3", "w6"],
  );
  assert.equal(capped.hiddenCount, 3);
  // Single extra row is shown directly instead of hiding 1 item.
  const singleExtra = capGroupRows(refs.slice(0, 5), 4, 0, statuses, null);
  assert.equal(singleExtra.hiddenCount, 0);
  assert.equal(singleExtra.visible.length, 5);

  assert.equal(
    agentIndicator({
      status: "idle",
      requiresAttention: true,
      attentionReason: "permission",
      pendingPermissions: [],
      backgroundWork: { count: 0 },
    }),
    "needs_input",
  );
  assert.equal(
    agentIndicator({
      status: "running",
      requiresAttention: false,
      attentionReason: null,
      pendingPermissions: [],
      backgroundWork: { count: 0 },
    }),
    "running",
  );
  assert.equal(
    agentIndicator({
      status: "idle",
      requiresAttention: false,
      attentionReason: null,
      pendingPermissions: [],
      backgroundWork: { count: 2 },
    }),
    "waiting",
  );
  assert.deepEqual(renameFallback("feat/tree", "/repo/app"), { kind: "branch", name: "feat/tree" });
  assert.deepEqual(renameFallback(null, "/repo/app"), { kind: "folder", name: "app" });
});

test("appearance density, font scale, and color alpha helpers scale predictably", () => {
  const defaults = sidebarState.schema.parse({});
  assert.equal(defaults.densityPreset, "standard");
  assert.equal(defaults.fontScale, "standard");
  assert.equal(defaults.rowLayout, "two-line");
  assert.equal(defaults.selectionStyle, "neutral");
  assert.equal(defaults.boldActiveTitle, true);
  assert.equal(defaults.showProjectIcons, true);
  assert.equal(defaults.searchBarShape, "rounded");

  const compactSmall = resolveAppearance("compact", "small");
  const standard = resolveAppearance("standard", "standard");
  const relaxedLarge = resolveAppearance("relaxed", "large");
  assert.ok(compactSmall.base < standard.base);
  assert.ok(standard.base < relaxedLarge.base);
  assert.ok(compactSmall.rowMinHeightSingle < standard.rowMinHeightSingle);
  assert.equal(standard.searchSize, 14);
  assert.equal(standard.headerSize, 15);
  assert.equal(standard.projectSize, 14);
  assert.equal(standard.base, 14);
  assert.equal(standard.groupSize, 13);
  assert.equal(resolveAppearance("relaxed", "standard").headerSize, 15);
  assert.equal(resolveAppearance("relaxed", "standard").searchSize, 14);
  assert.ok(standard.rowMinHeightTwoLine < relaxedLarge.rowMinHeightTwoLine);

  assert.equal(withAlpha("#3b82f6", 0.16), "rgba(59, 130, 246, 0.16)");
  assert.equal(withAlpha("#fff", 0.5), "rgba(255, 255, 255, 0.5)");
  assert.equal(withAlpha("rgb(10, 20, 30)", 0.2), "rgba(10, 20, 30, 0.2)");
});

test("dragging a host moves intervening rows and preserves hidden hosts", () => {
  const visible = ["a", "b", "c", "d"];
  assert.deepEqual(moveInOrder([], visible, "a", 3), ["b", "c", "d", "a"]);
  assert.deepEqual(moveInOrder([...visible, "hidden"], visible, "d", -2),
    ["a", "d", "b", "c", "hidden"]);
  assert.deepEqual(moveInOrder([], visible, "b", 0), []);
  assert.deepEqual(moveInOrder(["pin"], ["pin"], "a", 1), ["pin"]);
});

test("manual ordering is scoped to a project, status, flat host or pinned list", () => {
  const a = { key: "a/1", hostId: "a" };
  const b = { key: "a/2", hostId: "a" };
  const c = { key: "a/3", hostId: "a" };
  const keys = ["host:a", "project:a/repo", "status:done", "pinned"];
  const groups = keys.map(key => ({ key, items: [a, b, c] }));
  const workspaceOrders = {
    "host:a": [c.key, a.key],
    "project:a/repo": [b.key, c.key],
    "status:done::project:a/repo": [b.key, a.key],
    pinned: [c.key, b.key],
  };
  const render = grouping => buildTree(hosts, projects, groups, "",
    sidebarState.schema.parse({ grouping, workspaceOrders }));
  const project = render("project");
  assert.deepEqual(project.tree[0].children[0].items, [b, c, a]);
  assert.deepEqual(project.pinned, [a, c, b]);
  assert.deepEqual(render("none").tree[0].items, [c, a, b]);
  assert.deepEqual(render("status").lensSections[0].children[0].items, [b, a, c]);
  assert.deepEqual(groups[0].items, [a, b, c]);
  assert.deepEqual(moveInOrder(["a", "hidden", "b"], ["a", "b"], "a", 1),
    ["b", "hidden", "a"]);
});

test("OS display is opt-in and uses path hints or an explicit setting", () => {
  assert.equal(sidebarState.schema.parse({}).showOperatingSystem, false);
  assert.equal(sidebarState.schema.parse({ hostSystems: { b: "Linux" } }).hostSystems.b, "Linux");
  assert.equal(inferSystem("/Users/me/project"), "macOS");
  assert.equal(inferSystem("D:\\work\\src"), "Windows");
  assert.equal(inferSystem("/home/me/project"), "Linux");
  assert.equal(inferSystem("/opt/app"), undefined);
});

test("collapsed hosts keep only active project headers", () => {
  const group = (key, ...items) => ({ key, project: { key }, items: items.map((k) => ({ key: k, hostId: "a" })) });
  const children = [group("p1", "w1"), group("p2", "w2"), group("p3", "w3"), { key: "none", items: [{ key: "w4" }] }];
  const statuses = new Map([["w1", "done"], ["w2", "running"], ["w4", "needs_input"]]);
  assert.deepEqual(projectsUnderCollapsedHost(children, statuses).map((c) => c.key), ["p2"]);
});

test("collapsed projects show only the highest-priority status", () => {
  const counts = new Map([["done", 2]]);
  assert.equal(collapsedProjectStatus(counts), undefined);
  for (const status of ["attention", "waiting", "running", "failed", "needs_input"]) {
    counts.set(status, 1);
    assert.equal(collapsedProjectStatus(counts), status);
  }
});

test("newer sort activity rises above manually dragged workspaces", () => {
  const a = { key: "a/1", hostId: "a" };
  const b = { key: "a/2", hostId: "a" };
  const c = { key: "a/3", hostId: "a" };
  // Suppose `useWorkspaces` returns items sorted by lastPrompt descending: c (t=3000), a (t=2000), b (t=1000).
  // Manual drag happened at anchor t=2500 placing [b, a, c].
  // Because c has ts=3000 > 2500, c rises to the top while a and b preserve their dragged order [b, a].
  const groups = [
    { key: "host:a", items: [c, a, b] },
    { key: "project:a/repo", items: [c, a, b] },
    { key: "status:done", items: [c, a, b] },
    { key: "ts:a/3", title: "3000", items: [c] },
    { key: "ts:a/1", title: "2000", items: [a] },
    { key: "ts:a/2", title: "1000", items: [b] },
  ];
  const options = sidebarState.schema.parse({
    grouping: "project",
    sort: "lastPrompt",
    workspaceOrders: { "project:a/repo": [b.key, a.key, c.key] },
    workspaceOrderUpdatedAt: { "project:a/repo": 2500 },
  });
  const { tree } = buildTree(hosts, projects, groups, "", options);
  assert.deepEqual(tree[0].children[0].items, [c, b, a]);
});

test("projects with newer sort activity rise above manually dragged projects", () => {
  const wsA = { key: "a/1", hostId: "a" };
  const wsB = { key: "a/2", hostId: "a" };
  const wsC = { key: "a/3", hostId: "a" };
  const projList = [
    { key: "a/p1", title: "paseo-manager", items: [{ key: "a/p1", hostId: "a", id: "p1" }] },
    { key: "a/p2", title: "atlas-sidebar", items: [{ key: "a/p2", hostId: "a", id: "p2" }] },
    { key: "a/p3", title: "other", items: [{ key: "a/p3", hostId: "a", id: "p3" }] },
  ];
  // User manually dragged p1 (paseo-manager) above p2 and p3 at t=2500.
  // Later at t=3000, wsB inside p2 (atlas-sidebar) gets a new prompt.
  const groups = [
    { key: "host:a", items: [wsB, wsA, wsC] },
    { key: "project:a/p2", items: [wsB] },
    { key: "project:a/p1", items: [wsA] },
    { key: "project:a/p3", items: [wsC] },
    { key: "status:running", items: [wsB] },
    { key: "status:done", items: [wsA, wsC] },
    { key: "ts:a/2", title: "3000", items: [wsB] },
    { key: "ts:a/1", title: "2000", items: [wsA] },
    { key: "ts:a/3", title: "1000", items: [wsC] },
  ];
  const options = sidebarState.schema.parse({
    grouping: "project",
    sort: "lastPrompt",
    projectOrder: { a: ["a/p1", "a/p3", "a/p2"] },
    projectOrderUpdatedAt: { a: 2500 },
  });
  const { tree } = buildTree(hosts, projList, groups, "", options);
  assert.deepEqual(
    tree[0].children.map((c) => c.title),
    ["atlas-sidebar", "paseo-manager", "other"],
  );
});

test("pinned workspaces follow pinnedAt descending and keep manual order across new prompts", () => {
  const a = { key: "a/1", hostId: "a" };
  const b = { key: "a/2", hostId: "a" };
  const c = { key: "a/3", hostId: "a" };
  // Input order in `pinned` reflects lastPrompt desc (a newest prompt), while pinnedAt is c > b > a.
  const groups = [
    { key: "pinned", items: [a, b, c] },
    { key: "status:done", items: [a, b, c] },
    { key: "ts:a/1", title: "9000", items: [a] },
    { key: "ts:a/2", title: "2000", items: [b] },
    { key: "ts:a/3", title: "1000", items: [c] },
    { key: "pin:a/1", title: "2026-01-01T00:00:00.000Z", items: [a] },
    { key: "pin:a/2", title: "2026-02-01T00:00:00.000Z", items: [b] },
    { key: "pin:a/3", title: "2026-03-01T00:00:00.000Z", items: [c] },
  ];
  // Default order: most recently pinned first (c, b, a), unaffected by a's newer prompt.
  const defaultRes = buildTree(hosts, projects, groups, "", sidebarState.schema.parse({}));
  assert.deepEqual(defaultRes.pinned, [c, b, a]);

  // Manual drag order [a, b] stays fixed even though a has ts=9000 > anchor,
  // while newly pinned c (not in saved order, newest pinnedAt) appears at top: [c, a, b].
  const manualRes = buildTree(
    hosts,
    projects,
    groups,
    "",
    sidebarState.schema.parse({
      workspaceOrders: { pinned: [a.key, b.key] },
      workspaceOrderUpdatedAt: { pinned: 1000 },
    }),
  );
  assert.deepEqual(manualRes.pinned, [c, a, b]);
});

test("provider, date, and label cross-host grouping lenses partition workspaces cleanly", () => {
  const now = new Date(2026, 5, 15, 14, 0, 0).getTime(); // June 15, 2026 14:00 local
  const todayIso = new Date(2026, 5, 15, 10, 0, 0).toISOString();
  const yesterdayIso = new Date(2026, 5, 14, 18, 0, 0).toISOString();
  const weekIso = new Date(2026, 5, 10, 12, 0, 0).toISOString();
  const monthIso = new Date(2026, 4, 25, 12, 0, 0).toISOString();
  const olderIso = new Date(2026, 2, 1, 12, 0, 0).toISOString();

  assert.equal(dateBucket(Date.parse(todayIso), now), "today");
  assert.equal(dateBucket(Date.parse(yesterdayIso), now), "yesterday");
  assert.equal(dateBucket(Date.parse(weekIso), now), "thisWeek");
  assert.equal(dateBucket(Date.parse(monthIso), now), "thisMonth");
  assert.equal(dateBucket(Date.parse(olderIso), now), "older");
  assert.equal(dateBucket(null, now), "older");

  assert.equal(isCrossHostGrouping("project"), false);
  assert.equal(isCrossHostGrouping("provider"), true);
  assert.equal(isCrossHostGrouping("date"), true);
  assert.equal(isCrossHostGrouping("label"), true);
  assert.equal(isCrossHostGrouping("status"), true);

  const lensItems = [
    workspace("w1", { hostId: "a", lastPromptAt: todayIso, labels: ["Urgent", "Backend"] }),
    workspace("w2", { hostId: "b", lastPromptAt: yesterdayIso, labels: ["Backend"] }),
    workspace("w3", { hostId: "a", lastPromptAt: weekIso, labels: [] }),
    workspace("w4", { hostId: "b", lastPromptAt: olderIso, labels: ["Urgent"] }),
  ];
  const groupMap = new Map();
  const fn = membershipsFor("lastPrompt");
  for (const item of lensItems) {
    for (const entry of fn(item)) {
      const key = typeof entry === "string" ? entry : entry.key;
      const title = typeof entry === "string" ? undefined : entry.title;
      if (!groupMap.has(key)) groupMap.set(key, { key, title, items: [] });
      groupMap.get(key).items.push(item.ref);
    }
  }
  const allGroups = [...groupMap.values()];
  const agentInfo = new Map([
    ["a/w1", { providers: ["claude"], primaryProvider: "claude", titles: [] }],
    ["b/w2", { providers: ["codex", "claude"], primaryProvider: "claude", titles: [] }],
    ["a/w3", { providers: ["codex"], primaryProvider: "codex", titles: [] }],
  ]);

  const byProvider = buildTree(
    hosts,
    projects,
    allGroups,
    "",
    sidebarState.schema.parse({ grouping: "provider" }),
    { noProvider: "No agent" },
    agentInfo,
    now,
  );
  assert.deepEqual(
    byProvider.lensSections.map((s) => [
      s.title,
      s.children.map((c) => [c.project?.key ?? "loose", c.items.map((r) => r.key)]),
    ]),
    [
      ["Claude", [["a/repo", ["a/w1"]], ["b/repo", ["b/w2"]]]],
      ["Codex", [["a/repo", ["a/w3"]]]],
      ["No agent", [["b/repo", ["b/w4"]]]],
    ],
  );

  const byDate = buildTree(
    hosts,
    projects,
    allGroups,
    "",
    sidebarState.schema.parse({ grouping: "date" }),
    { dateLabel: (b) => b },
    agentInfo,
    now,
  );
  assert.deepEqual(
    byDate.lensSections.map((s) => [
      s.dateBucket,
      s.children.map((c) => [c.project?.key ?? "loose", c.items.map((r) => r.key)]),
    ]),
    [
      ["today", [["a/repo", ["a/w1"]]]],
      ["yesterday", [["b/repo", ["b/w2"]]]],
      ["thisWeek", [["a/repo", ["a/w3"]]]],
      ["older", [["b/repo", ["b/w4"]]]],
    ],
  );

  const byLabel = buildTree(
    hosts,
    projects,
    allGroups,
    "",
    sidebarState.schema.parse({ grouping: "label" }),
    { noLabel: "No label" },
    agentInfo,
    now,
  );
  assert.deepEqual(
    byLabel.lensSections.map((s) => [
      s.title,
      s.children.map((c) => [c.project?.key ?? "loose", c.items.map((r) => r.key)]),
    ]),
    [
      ["Urgent", [["a/repo", ["a/w1"]], ["b/repo", ["b/w4"]]]],
      ["Backend", [["a/repo", ["a/w1"]], ["b/repo", ["b/w2"]]]],
      ["No label", [["a/repo", ["a/w3"]]]],
    ],
  );
});
