import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  getPaseoClient,
  usePaseo,
  useTranslation,
  type AgentRef,
  type PluginSidebarViewProps,
  type ProjectRef,
  type WorkspaceRef,
} from "@getpaseo/plugin/client";
import { Icon, Modal, TextInput, useToast } from "@getpaseo/plugin/client/ui";
import { renameFallback } from "./model";
import { typography } from "./rows";
import { sidebarText } from "./strings";

const MAX_TITLE_LENGTH = 80;

export interface RenameRequest {
  readonly ref: WorkspaceRef;
  readonly currentTitle: string | null;
  readonly branch: string | null;
  readonly directory: string;
}

export function RenameDialog({
  view,
  request,
  onClose,
}: {
  view: PluginSidebarViewProps;
  request: RenameRequest | null;
  onClose: () => void;
}) {
  const { t } = useTranslation(sidebarText);
  const paseo = usePaseo();
  const toast = useToast();
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const { colors } = view.theme;
  const { sm, base, microSize } = typography(view);

  useEffect(() => {
    if (request) {
      setDraft(request.currentTitle ?? "");
      setSaving(false);
    }
  }, [request]);

  if (!request) return null;
  const fallback = renameFallback(request.branch, request.directory);

  async function submit() {
    if (!request || saving) return;
    const next = draft.trim() || null;
    if (next === request.currentTitle) {
      onClose();
      return;
    }
    setSaving(true);
    try {
      await paseo.workspaces.ref(request.ref).setTitle(next);
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("renameFailed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={t("renameTitle")} open onOpenChange={(open) => !open && !saving && onClose()}>
      <Modal.Content contentContainerStyle={{ padding: 20, gap: 14 }}>
        <View style={{ gap: 6 }}>
          <TextInput
            autoFocus
            value={draft}
            onChangeText={(text) => setDraft(text.slice(0, MAX_TITLE_LENGTH))}
            onSubmitEditing={() => void submit()}
            placeholder={fallback.name}
            placeholderTextColor={colors.foregroundMuted}
            accessibilityLabel={t("renameInputAria")}
            editable={!saving}
            style={{
              fontSize: base,
              color: colors.foreground,
              backgroundColor: colors.surface1,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: 8,
              paddingHorizontal: 10,
              paddingVertical: 8,
            }}
          />
          <Text style={{ fontSize: microSize, color: colors.foregroundMuted }}>
            {t("renameHint", { name: fallback.name })}
          </Text>
        </View>
        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={onClose}
            style={({ pressed }) => ({
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 7,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: pressed ? colors.surface2 : colors.surface1,
              opacity: saving ? 0.5 : 1,
            })}
          >
            <Text style={{ fontSize: sm, color: colors.foreground }}>{t("cancel")}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={() => void submit()}
            style={({ pressed }) => ({
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: 7,
              backgroundColor: colors.accent,
              opacity: saving ? 0.6 : pressed ? 0.85 : 1,
            })}
          >
            <Text style={{ fontSize: sm, fontWeight: "500", color: colors.accentForeground }}>
              {saving ? t("saving") : t("save")}
            </Text>
          </Pressable>
        </View>
      </Modal.Content>
    </Modal>
  );
}

export interface RenameProjectRequest {
  readonly ref: ProjectRef;
  readonly currentTitle: string;
  readonly rootPath?: string;
}

export function RenameProjectDialog({
  view,
  request,
  onClose,
}: {
  view: PluginSidebarViewProps;
  request: RenameProjectRequest | null;
  onClose: () => void;
}) {
  const { t } = useTranslation(sidebarText);
  const toast = useToast();
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const { colors } = view.theme;
  const { sm, base, microSize } = typography(view);

  useEffect(() => {
    if (request) {
      setDraft(request.currentTitle);
      setSaving(false);
    }
  }, [request]);

  if (!request) return null;
  const fallback = renameFallback(null, request.rootPath || request.ref.id);

  async function saveName(next: string | null) {
    if (!request || saving) return;
    setSaving(true);
    try {
      const client = getPaseoClient(request.ref.hostId);
      await client.projects.rename(request.ref.id, next);
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("renameProjectFailed"));
    } finally {
      setSaving(false);
    }
  }

  function submit() {
    if (!request || saving) return;
    const trimmed = draft.trim();
    if (trimmed === request.currentTitle && trimmed.length > 0) {
      onClose();
      return;
    }
    void saveName(trimmed || null);
  }

  const showReset = Boolean(request.rootPath && request.currentTitle !== fallback.name);

  return (
    <Modal title={t("renameProjectTitle")} open onOpenChange={(open) => !open && !saving && onClose()}>
      <Modal.Content contentContainerStyle={{ padding: 20, gap: 14 }}>
        <View style={{ gap: 6 }}>
          <TextInput
            autoFocus
            value={draft}
            onChangeText={(text) => setDraft(text.slice(0, MAX_TITLE_LENGTH))}
            onSubmitEditing={submit}
            placeholder={fallback.name}
            placeholderTextColor={colors.foregroundMuted}
            accessibilityLabel={t("renameProjectInputAria")}
            editable={!saving}
            style={{
              fontSize: base,
              color: colors.foreground,
              backgroundColor: colors.surface1,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: 8,
              paddingHorizontal: 10,
              paddingVertical: 8,
            }}
          />
          <Text style={{ fontSize: microSize, color: colors.foregroundMuted }}>
            {t("renameProjectHint", { name: fallback.name })}
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          {showReset ? (
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={() => void saveName(null)}
              style={({ pressed }) => ({
                paddingHorizontal: 10,
                paddingVertical: 7,
                borderRadius: 7,
                backgroundColor: pressed ? colors.surface2 : undefined,
                opacity: saving ? 0.5 : 1,
              })}
            >
              <Text style={{ fontSize: sm, color: colors.foregroundMuted }}>
                {t("renameProjectReset")}
              </Text>
            </Pressable>
          ) : (
            <View />
          )}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={onClose}
              style={({ pressed }) => ({
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: 7,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: pressed ? colors.surface2 : colors.surface1,
                opacity: saving ? 0.5 : 1,
              })}
            >
              <Text style={{ fontSize: sm, color: colors.foreground }}>{t("cancel")}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={submit}
              style={({ pressed }) => ({
                paddingHorizontal: 14,
                paddingVertical: 7,
                borderRadius: 7,
                backgroundColor: colors.accent,
                opacity: saving ? 0.6 : pressed ? 0.85 : 1,
              })}
            >
              <Text style={{ fontSize: sm, fontWeight: "500", color: colors.accentForeground }}>
                {saving ? t("saving") : t("save")}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal.Content>
    </Modal>
  );
}

export type ArchiveRequest =
  | {
      readonly kind: "workspace";
      readonly ref: WorkspaceRef;
      readonly title: string;
      readonly worktree: boolean;
    }
  | {
      readonly kind: "agent";
      readonly ref: AgentRef;
      readonly title: string;
    };

export function ArchiveDialog({
  view,
  request,
  onClose,
  onWorkspaceArchived,
}: {
  view: PluginSidebarViewProps;
  request: ArchiveRequest | null;
  onClose: () => void;
  onWorkspaceArchived: (ref: WorkspaceRef, title: string) => void;
}) {
  const { t } = useTranslation(sidebarText);
  const paseo = usePaseo();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const { colors } = view.theme;
  const { sm, base, microSize } = typography(view);

  useEffect(() => {
    setPending(false);
    setWarnings([]);
  }, [request]);

  if (!request) return null;

  async function runArchive(force: boolean) {
    if (!request || pending) return;
    setPending(true);
    try {
      if (request.kind === "agent") {
        await paseo.agents.ref(request.ref).archive();
        toast.show(t("archiveChatDone"));
        onClose();
        return;
      }
      const result = await paseo.workspaces.ref(request.ref).archive({ force });
      if (result.archivedAt) {
        onWorkspaceArchived(request.ref, request.title);
        onClose();
        return;
      }
      if (result.warnings && result.warnings.length > 0) {
        setWarnings(result.warnings.map((w) => w.message));
        return;
      }
      toast.error(result.error || t("archiveWorkspaceFailed"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("archiveFailed"));
    } finally {
      setPending(false);
    }
  }

  const isForce = warnings.length > 0;
  const title = request.kind === "agent" ? t("archiveChatTitle") : t("archiveWorkspaceTitle");

  return (
    <Modal title={title} open onOpenChange={(open) => !open && !pending && onClose()}>
      <Modal.Content contentContainerStyle={{ padding: 20, gap: 14 }}>
        <Text style={{ fontSize: base, color: colors.foreground, lineHeight: 20 }}>
          {t("archiveConfirm", { title: request.title })}
        </Text>
        {request.kind === "workspace" && request.worktree && !isForce && (
          <Text style={{ fontSize: sm, color: colors.foregroundMuted, lineHeight: 18 }}>
            {t("archiveWorktreeHint")}
          </Text>
        )}
        {isForce && (
          <View
            style={{
              padding: 10,
              borderRadius: 8,
              backgroundColor: colors.surface1,
              borderWidth: 1,
              borderColor: colors.statusWarning,
              gap: 6,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Icon name="TriangleAlert" size={14} color={colors.statusWarning} />
              <Text style={{ fontSize: sm, fontWeight: "500", color: colors.statusWarning }}>
                {t("archiveWarningHeader")}
              </Text>
            </View>
            {warnings.map((msg, idx) => (
              <Text key={idx} style={{ fontSize: microSize, color: colors.foreground, lineHeight: 16 }}>
                • {msg}
              </Text>
            ))}
          </View>
        )}
        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
          <Pressable
            accessibilityRole="button"
            disabled={pending}
            onPress={onClose}
            style={({ pressed }) => ({
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 7,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: pressed ? colors.surface2 : colors.surface1,
              opacity: pending ? 0.5 : 1,
            })}
          >
            <Text style={{ fontSize: sm, color: colors.foreground }}>{t("cancel")}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={pending}
            onPress={() => void runArchive(isForce)}
            style={({ pressed }) => ({
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: 7,
              backgroundColor: colors.statusDanger,
              opacity: pending ? 0.6 : pressed ? 0.85 : 1,
            })}
          >
            <Text style={{ fontSize: sm, fontWeight: "500", color: colors.accentForeground }}>
              {pending ? t("archivePending") : isForce ? t("archiveForce") : t("archive")}
            </Text>
          </Pressable>
        </View>
      </Modal.Content>
    </Modal>
  );
}

export interface ArchivedBanner {
  readonly ref: WorkspaceRef;
  readonly title: string;
}

export function UndoArchiveBar({
  view,
  banner,
  onDismiss,
}: {
  view: PluginSidebarViewProps;
  banner: ArchivedBanner | null;
  onDismiss: () => void;
}) {
  const { t } = useTranslation(sidebarText);
  const paseo = usePaseo();
  const toast = useToast();
  const [restoring, setRestoring] = useState(false);
  const { colors } = view.theme;
  const { sm, microSize } = typography(view);

  useEffect(() => {
    setRestoring(false);
    if (!banner) return;
    const timer = setTimeout(onDismiss, 10_000);
    return () => clearTimeout(timer);
  }, [banner, onDismiss]);

  if (!banner) return null;

  async function undo() {
    if (!banner || restoring) return;
    setRestoring(true);
    try {
      await paseo.workspaces.ref(banner.ref).restore();
      toast.show(t("restoredToast"));
      onDismiss();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("restoreFailed"));
      setRestoring(false);
    }
  }

  return (
    <View
      style={{
        marginHorizontal: 8,
        marginBottom: 8,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 8,
        backgroundColor: colors.surface2,
        borderWidth: 1,
        borderColor: colors.border,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
      }}
    >
      <Text
        numberOfLines={1}
        style={{ flex: 1, minWidth: 0, fontSize: microSize, color: colors.foreground }}
      >
        {t("archivedBannerText", { title: banner.title })}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("undoArchiveAria")}
        disabled={restoring}
        onPress={() => void undo()}
        style={({ pressed }) => ({
          paddingHorizontal: 8,
          paddingVertical: 4,
          borderRadius: 5,
          backgroundColor: pressed ? colors.surface1 : colors.surface0,
          opacity: restoring ? 0.5 : 1,
        })}
      >
        <Text style={{ fontSize: sm, fontWeight: "500", color: colors.accent }}>
          {restoring ? t("restoring") : t("undo")}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("dismissNoticeAria")}
        onPress={onDismiss}
        style={{ padding: 2 }}
      >
        <Icon name="X" size={12} color={colors.foregroundMuted} />
      </Pressable>
    </View>
  );
}

export interface RemoveProjectRequest {
  readonly ref: ProjectRef;
  readonly title: string;
  readonly workspaceCount: number;
}

export function RemoveProjectDialog({
  view,
  request,
  onClose,
  onRemoved,
}: {
  view: PluginSidebarViewProps;
  request: RemoveProjectRequest | null;
  onClose: () => void;
  onRemoved?: (ref: ProjectRef) => void;
}) {
  const { t } = useTranslation(sidebarText);
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const { colors } = view.theme;
  const { sm, base, microSize } = typography(view);

  useEffect(() => {
    setPending(false);
    setWarnings([]);
  }, [request]);

  if (!request) return null;

  async function runRemove(force: boolean) {
    if (!request || pending) return;
    setPending(true);
    try {
      const client = getPaseoClient(request.ref.hostId);
      const result = await client.projects.remove(request.ref.id, { force });
      if (result.status === "removed") {
        toast.show(t("removeProjectRemoved", { title: request.title }));
        onRemoved?.(request.ref);
        onClose();
        return;
      }
      const messages = result.blocked.flatMap((entry) =>
        entry.warnings.map((w) => w.message),
      );
      setWarnings(
        messages.length > 0
          ? messages
          : [t("removeProjectBlockedFallback")],
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("removeProjectFailed"));
    } finally {
      setPending(false);
    }
  }

  const isForce = warnings.length > 0;

  return (
    <Modal title={t("removeProjectTitle")} open onOpenChange={(open) => !open && !pending && onClose()}>
      <Modal.Content contentContainerStyle={{ padding: 20, gap: 14 }}>
        <Text style={{ fontSize: base, color: colors.foreground, lineHeight: 20 }}>
          {t("removeProjectConfirm", { title: request.title })}
        </Text>
        {!isForce && (
          <Text style={{ fontSize: sm, color: colors.foregroundMuted, lineHeight: 18 }}>
            {request.workspaceCount > 0
              ? t("removeProjectWithWorkspaces", { count: request.workspaceCount })
              : t("removeProjectNoWorkspaces")}
          </Text>
        )}
        {isForce && (
          <View
            style={{
              padding: 10,
              borderRadius: 8,
              backgroundColor: colors.surface1,
              borderWidth: 1,
              borderColor: colors.statusWarning,
              gap: 6,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Icon name="TriangleAlert" size={14} color={colors.statusWarning} />
              <Text style={{ fontSize: sm, fontWeight: "500", color: colors.statusWarning }}>
                {t("removeProjectWarningHeader")}
              </Text>
            </View>
            {warnings.map((msg, idx) => (
              <Text key={idx} style={{ fontSize: microSize, color: colors.foreground, lineHeight: 16 }}>
                • {msg}
              </Text>
            ))}
          </View>
        )}
        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
          <Pressable
            accessibilityRole="button"
            disabled={pending}
            onPress={onClose}
            style={({ pressed }) => ({
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 7,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: pressed ? colors.surface2 : colors.surface1,
              opacity: pending ? 0.5 : 1,
            })}
          >
            <Text style={{ fontSize: sm, color: colors.foreground }}>{t("cancel")}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={pending}
            onPress={() => void runRemove(isForce)}
            style={({ pressed }) => ({
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: 7,
              backgroundColor: colors.statusDanger,
              opacity: pending ? 0.6 : pressed ? 0.85 : 1,
            })}
          >
            <Text style={{ fontSize: sm, fontWeight: "500", color: colors.accentForeground }}>
              {pending ? t("removing") : isForce ? t("forceRemove") : t("remove")}
            </Text>
          </Pressable>
        </View>
      </Modal.Content>
    </Modal>
  );
}
