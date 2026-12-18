import CollectionsIcon from "@mui/icons-material/Collections";
import FolderIcon from "@mui/icons-material/Folder";
import PersonIcon from "@mui/icons-material/Person";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import {
  Alert,
  Box,
  Button,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  usePatchStorytellerStory,
  useSaveStorytellerStory,
  useStorytellerImageStoryPages,
  useStorytellerLores,
  useStorytellerProjects,
  useStorytellerStories,
  useStorytellerUserProfile,
  useStorytellerVolumes,
  useUploadStorytellerAssets,
} from "@/apis/storyteller.ts";
import { useAuth } from "@/components/auth/AuthContext.ts";
import { CustomLoginRequiredState } from "@/components/common/CustomLoginRequiredState.tsx";
import { CustomSnackbar } from "@/components/common/CustomSnackbar.tsx";
import { ShortcutHint } from "@/components/common/ShortcutHint.tsx";
import {
  STORYTELLER_APP_NAME,
  STORYTELLER_IMAGE_PAGE_ALLOWED_MIME_TYPES,
  STORYTELLER_IMAGE_PAGE_MAX_BYTES,
  STORYTELLER_IMAGE_PAGE_MAX_COUNT,
} from "@/data/storyteller.ts";
import { steamloomPath } from "@/helpers/steamloom.ts";
import { usePrimaryShortcut } from "@/helpers/shortcut.ts";
import { useTitle } from "@/helpers/title.tsx";
import { ErrorPage } from "@/pages/ErrorPage.tsx";
import {
  WorkspaceEditableSummary,
  WorkspaceEditableTitle,
  WorkspaceEditorHeaderRow,
  WorkspaceEditorMetaPanel,
  WorkspaceEditorMultiSelectButton,
  WorkspaceEditorSelectButton,
} from "@/pages/storyteller/ProjectWorkspaceEditorControls.tsx";
import {
  selectedOptionLabel,
  selectedOptionsLabel,
} from "@/pages/storyteller/workspaceEditorOptions.ts";
import {
  StorytellerLoading,
  StorytellerShell,
} from "@/pages/storyteller/StorytellerShell.tsx";
import { StorytellerAssetDropzone } from "@/pages/storyteller/StorytellerAssetDropzone.tsx";
import { StorytellerAssetPickerDialog } from "@/pages/storyteller/StorytellerAssetPickerDialog.tsx";
import { registerWorkspaceLeaveGuard } from "@/pages/storyteller/WorkspaceLeaveGuard.ts";
import { ACCOUNT_PROFILE_ID } from "@/helpers/storytellerAuthors.ts";
import type { EditorPickerAsset } from "@/pages/storyteller/StorytellerEditorDataContext.ts";
import { ImageEpisodePageList } from "@/pages/storyteller/ImageEpisodePageList.tsx";
import { withDraftAttributes } from "@/pages/storyteller/editorDraftAttributes.ts";
import { publishLinkWarning } from "@/pages/storyteller/storytellerLinkCheck.ts";

interface PendingPage {
  id: string;
  // 編輯既有話時載入進來的頁面沒有本機 File——已經在 S3 上了，只有使用者新增的
  // 頁面才有；上傳時只挑「有 file 但還沒 uploadedKey」的頁面來傳。
  file?: File;
  previewUrl: string;
  description: string;
  // 新流程以資產 public id 串接圖像頁；舊資料仍可能只有 uploadedKey。
  assetPublicId?: string;
  // 這一頁成功上傳到 S3 後記錄下來的 object key；既有頁面載入當下就有，
  // 重試時也用這個判斷哪些頁不用重新上傳。
  uploadedKey?: string;
}

// 離開頁面前示警用的頁面快照——File 物件本身不能拿去比對（同一個 File 物件
// JSON.stringify 只會得到 {}），改用「檔名+大小」或已經上傳好的 asset id／key
// 當作這一頁的識別依據，加上頁面說明文字，足以判斷「頁面清單有沒有實質變動」。
function pendingPageSignature(page: PendingPage) {
  const source =
    page.assetPublicId ??
    page.uploadedKey ??
    (page.file ? `${page.file.name}:${page.file.size}` : "");
  return `${source}|${page.description}`;
}

function serializeEpisodeDraft(
  title: string,
  summary: string,
  status: "draft" | "completed",
  selectedVolumeId: string,
  pages: PendingPage[],
  profileIds: number[],
) {
  return JSON.stringify({
    title,
    summary,
    status,
    selectedVolumeId,
    pages: pages.map(pendingPageSignature),
    profileIds,
  });
}

// 標題空白又一張圖都沒加，就算跟初始狀態不同也不用示警——沒有東西值得保護。
function isEpisodeDraftEmpty(title: string, pages: PendingPage[]) {
  return title.trim() === "" && pages.length === 0;
}

export interface StorytellerImageEpisodeEditorProps {
  embedded?: boolean;
  projectId?: string;
  episodePublicId?: string;
}

export default function StorytellerImageEpisodeEditor({
  embedded = false,
  projectId,
  episodePublicId,
}: StorytellerImageEpisodeEditorProps = {}) {
  const { t } = useTranslation();
  const params = useParams();
  const id = projectId ?? params.id;
  const episodeId = episodePublicId ?? params.episodeId;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // 從工作台指定冊上傳新話時，工作台會在網址帶上 ?from=<volumePublicId>，
  // 預設把新話放進使用者當下瀏覽的那一冊。
  const defaultVolumeIdFromQuery = searchParams.get("from") ?? "";
  const { session, loading: authLoading, login, submitting } = useAuth();
  const {
    data: projects = [],
    isLoading,
    isFetching,
  } = useStorytellerProjects();
  const project = projects.find((item) => item.public_id === id);
  const isNewEpisode = !episodeId || episodeId === "new";

  const { data: apiStories = [], isLoading: isStoriesLoading } =
    useStorytellerStories(!isNewEpisode ? project?.public_id : undefined);
  const { data: apiVolumes = [], isLoading: isVolumesLoading } =
    useStorytellerVolumes(project?.public_id);
  const { data: apiLores = [] } = useStorytellerLores(project?.public_id);
  const existingStory = !isNewEpisode
    ? apiStories.find((story) => story.public_id === episodeId)
    : undefined;
  const {
    data: existingPages = [],
    isLoading: isPagesLoading,
    isSuccess: isPagesLoaded,
  } = useStorytellerImageStoryPages(
    !isNewEpisode ? project?.public_id : undefined,
    !isNewEpisode ? episodeId : undefined,
  );

  const saveStory = useSaveStorytellerStory(project?.public_id);
  const patchStory = usePatchStorytellerStory(project?.public_id);
  const uploadAssets = useUploadStorytellerAssets(project?.public_id);
  const { data: userProfile } = useStorytellerUserProfile();

  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [status, setStatus] = useState<"draft" | "completed">("completed");
  const [selectedVolumeId, setSelectedVolumeId] = useState("");
  const [selectedProfileIds, setSelectedProfileIds] = useState<number[]>([
    ACCOUNT_PROFILE_ID,
  ]);
  const [pages, setPages] = useState<PendingPage[]>([]);
  const [assetPickerOpen, setAssetPickerOpen] = useState(false);
  const [progress, setProgress] = useState<
    Record<string, { loaded: number; total: number }>
  >({});
  const [phase, setPhase] = useState<"idle" | "uploading" | "error">("idle");
  const [saveSnackOpen, setSaveSnackOpen] = useState(false);
  const [saveErrorSnackOpen, setSaveErrorSnackOpen] = useState(false);
  // 公開時的提醒：頁面說明連到還沒公開或已刪除的設定（不擋存檔）
  const [publishWarning, setPublishWarning] = useState<string | null>(null);
  const [saveSuccessTarget, setSaveSuccessTarget] = useState<string | null>(
    null,
  );
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [fileWarning, setFileWarning] = useState<string | null>(null);
  // 編輯既有話時，existingStory／existingPages 都載入完成才把資料灌進表單一次；
  // 之後使用者自己編輯的內容不能被這個 effect 再蓋回去，所以只做一次。
  const [initialized, setInitialized] = useState(false);
  // 離開頁面前示警用的「已存檔」快照——新建話時維持初始空白值即可；編輯既有話
  // 時等下面的 hydration effect 把資料灌進表單後，一併把這個 ref 設成同一份資料，
  // 不能靠讀 title／pages 這些 state，同一個 effect 內看不到自己剛 setState 的結果。
  const lastSavedDraftRef = useRef(
    serializeEpisodeDraft("", "", "completed", "", [], [ACCOUNT_PROFILE_ID]),
  );

  useEffect(() => {
    if (isNewEpisode || initialized || !existingStory || !isPagesLoaded) {
      return;
    }
    const parentVolume = apiVolumes.find(
      (volume) => volume.id === existingStory.parent_id,
    );
    if (existingStory.parent_id !== null && !parentVolume && isVolumesLoading) {
      return;
    }
    const hydratedPages = existingPages.map((page) => ({
      id: page.id,
      previewUrl: page.image_url,
      description: page.description,
      assetPublicId: page.asset_public_id,
      uploadedKey: page.key,
    }));
    setTitle(existingStory.title);
    setSummary(existingStory.summary);
    setStatus(existingStory.status);
    setSelectedVolumeId(parentVolume?.public_id ?? "");
    setSelectedProfileIds(existingStory.profile_ids ?? [ACCOUNT_PROFILE_ID]);
    setPages(hydratedPages);
    lastSavedDraftRef.current = serializeEpisodeDraft(
      existingStory.title,
      existingStory.summary,
      existingStory.status,
      parentVolume?.public_id ?? "",
      hydratedPages,
      existingStory.profile_ids ?? [ACCOUNT_PROFILE_ID],
    );
    setInitialized(true);
  }, [
    apiVolumes,
    isNewEpisode,
    initialized,
    existingStory,
    existingPages,
    isPagesLoaded,
    isVolumesLoading,
  ]);

  useEffect(() => {
    if (!isNewEpisode || !defaultVolumeIdFromQuery) {
      return;
    }
    const defaultVolume = apiVolumes.find(
      (volume) => volume.public_id === defaultVolumeIdFromQuery,
    );
    if (defaultVolume) {
      setSelectedVolumeId(defaultVolume.public_id);
    }
  }, [isNewEpisode, defaultVolumeIdFromQuery, apiVolumes]);

  // 只在卸載時清理，不隨 pages 變動重跑（否則每次新增頁面都會把舊的 URL 一併撤銷）。
  // 既有頁面的 previewUrl 是遠端網址不是 blob URL，revokeObjectURL 對它是安全的
  // no-op，不用特別排除。
  useEffect(() => {
    return () => {
      pages.forEach((page) => URL.revokeObjectURL(page.previewUrl));
    };
  }, []);

  // 判斷「有沒有值得保護的未存檔變更」——上傳中一定算（半途離開會弄丟已經在傳的
  // 檔案）；沒在上傳時，只在「跟上次存檔的版本不同」且「標題跟頁面不是兩個都
  // 空白」才算。beforeunload（瀏覽器層級離開）跟工作台的 leave guard（App 內
  // 「回列表」／側邊欄切換）共用同一份邏輯，不要各自重算一次。
  function hasUnsavedEpisodeChanges() {
    if (phase === "uploading") {
      return true;
    }
    const currentDraft = serializeEpisodeDraft(
      title,
      summary,
      status,
      selectedVolumeId,
      pages,
      selectedProfileIds,
    );
    const isDirty = currentDraft !== lastSavedDraftRef.current;
    const isEmpty = isEpisodeDraftEmpty(title, pages);
    return isDirty && !isEmpty;
  }

  // 重新整理或關閉分頁前示警。只擋瀏覽器層級的離開，App 內路由切換交給下面的
  // workspace leave guard 處理。
  useEffect(() => {
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (!hasUnsavedEpisodeChanges()) {
        return;
      }
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [
    phase,
    title,
    summary,
    status,
    selectedVolumeId,
    selectedProfileIds,
    pages,
  ]);

  // embedded 模式下才需要讓工作台知道「離開前要不要確認」——非 embedded 的獨立頁面
  // 沒有工作台側邊欄／回列表按鈕可以攔。這裡不能像 Story/LoreEditor 一樣只註冊
  // 一次：hasUnsavedEpisodeChanges 讀的 phase／title／pages 都是一般 state 不是
  // ref，閉包會固定在註冊當下那次 render，所以要隨這些值變動重新註冊一次。
  useEffect(() => {
    if (!embedded) {
      return;
    }
    return registerWorkspaceLeaveGuard(hasUnsavedEpisodeChanges, handleSubmit);
  }, [
    embedded,
    phase,
    title,
    summary,
    status,
    selectedVolumeId,
    selectedProfileIds,
    pages,
  ]);

  // ⌘S／Ctrl+S 存檔，跟 Story/LoreEditor 一致；handleSubmit 本身已擋掉上傳中／
  // 缺標題或頁面等不能送出的狀態。必須在下面的 early return 之前呼叫（Rules of Hooks）。
  usePrimaryShortcut("s", () => void handleSubmit());

  const pageTitle = isNewEpisode
    ? t("web.imageEpisode.uploadTitle")
    : t("web.imageEpisode.editTitle");

  useTitle(`${pageTitle} | ${STORYTELLER_APP_NAME}`, {
    path:
      id && episodeId
        ? steamloomPath(`my/project/${id}/image/${episodeId}`)
        : undefined,
    robots: "noindex, nofollow",
  });

  const shellBreadcrumbs = [
    { label: STORYTELLER_APP_NAME, to: steamloomPath() },
    { label: t("web.home.workspace"), to: steamloomPath("my") },
    {
      label: t("web.projectWorkspace.projects"),
      to: steamloomPath("my/projects"),
    },
    ...(project
      ? [
          {
            label: project.name,
            to: steamloomPath(`my/project/${project.public_id}/images`),
          },
        ]
      : []),
    { label: pageTitle },
  ];

  if (authLoading) {
    return (
      <StorytellerShell
        title={pageTitle}
        breadcrumbs={embedded ? [] : shellBreadcrumbs}
      >
        <Stack alignItems="center" sx={{ py: 8 }}>
          <Typography color="text.secondary">
            {t("web.home.checkingLogin")}
          </Typography>
        </Stack>
      </StorytellerShell>
    );
  }

  if (!session) {
    return (
      <StorytellerShell
        title={pageTitle}
        breadcrumbs={embedded ? [] : shellBreadcrumbs}
      >
        <CustomLoginRequiredState
          description={t("web.imageEpisode.loginDescription")}
          onLogin={() => void login()}
          submitting={submitting}
        />
      </StorytellerShell>
    );
  }

  if (!project && (isLoading || isFetching)) {
    return (
      <StorytellerShell
        title={pageTitle}
        breadcrumbs={embedded ? [] : shellBreadcrumbs}
      >
        <StorytellerLoading label={t("web.projectWorkspace.loadingProject")} />
      </StorytellerShell>
    );
  }

  if (!project) {
    return (
      <ErrorPage
        code={404}
        compact={embedded}
        backUrl={
          embedded
            ? steamloomPath(
                defaultVolumeIdFromQuery
                  ? `my/workspace/${id}/stories/${defaultVolumeIdFromQuery}`
                  : `my/workspace/${id}`,
              )
            : undefined
        }
      />
    );
  }

  if (!isNewEpisode && !initialized) {
    if (
      isStoriesLoading ||
      isPagesLoading ||
      (existingStory?.parent_id !== null && isVolumesLoading)
    ) {
      return (
        <StorytellerShell
          title={pageTitle}
          breadcrumbs={embedded ? [] : shellBreadcrumbs}
        >
          <StorytellerLoading label={t("web.imageEpisode.loadingEpisode")} />
        </StorytellerShell>
      );
    }
    if (!existingStory || existingStory.content_type !== "image") {
      return (
        <ErrorPage
          code={404}
          compact={embedded}
          backUrl={
            embedded
              ? steamloomPath(
                  defaultVolumeIdFromQuery
                    ? `my/workspace/${id}/stories/${defaultVolumeIdFromQuery}`
                    : `my/workspace/${id}`,
                )
              : undefined
          }
        />
      );
    }
  }

  function addFiles(fileList: FileList | File[] | null) {
    if (!fileList) {
      return;
    }
    const files = Array.from(fileList);
    const rejectedType = files.some(
      (file) => !STORYTELLER_IMAGE_PAGE_ALLOWED_MIME_TYPES.includes(file.type),
    );
    const rejectedSize = files.some(
      (file) => file.size > STORYTELLER_IMAGE_PAGE_MAX_BYTES,
    );
    const accepted = files.filter(
      (file) =>
        STORYTELLER_IMAGE_PAGE_ALLOWED_MIME_TYPES.includes(file.type) &&
        file.size <= STORYTELLER_IMAGE_PAGE_MAX_BYTES,
    );
    const overCount =
      pages.length + accepted.length - STORYTELLER_IMAGE_PAGE_MAX_COUNT;
    const withinLimit =
      overCount > 0 ? accepted.slice(0, -overCount) : accepted;

    if (rejectedType || rejectedSize || overCount > 0) {
      const maxMB = Math.floor(STORYTELLER_IMAGE_PAGE_MAX_BYTES / 1024 / 1024);
      const reasons = [
        rejectedType && t("web.assetUpload.reasons.type"),
        rejectedSize && t("web.assetUpload.reasons.size", { maxMB }),
        overCount > 0 &&
          t("web.imageEpisode.maxPages", {
            max: STORYTELLER_IMAGE_PAGE_MAX_COUNT,
          }),
      ].filter(Boolean);
      setFileWarning(
        t("web.imageEpisode.partialRejected", {
          reasons: reasons.join(t("web.assetUpload.reasonSeparator")),
        }),
      );
    } else {
      setFileWarning(null);
    }

    const nextPages = withinLimit.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      description: "",
    }));
    setPages((current) => [...current, ...nextPages]);
  }

  function addAssetPage(asset: EditorPickerAsset) {
    if (pages.length >= STORYTELLER_IMAGE_PAGE_MAX_COUNT) {
      setFileWarning(
        t("web.imageEpisode.maxPages", {
          max: STORYTELLER_IMAGE_PAGE_MAX_COUNT,
        }),
      );
      setAssetPickerOpen(false);
      return;
    }
    setPages((current) => [
      ...current,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        previewUrl: asset.preview_url,
        description: "",
        assetPublicId: asset.public_id,
      },
    ]);
    setFileWarning(null);
    setAssetPickerOpen(false);
  }

  function removePage(pageId: string) {
    setPages((current) => {
      const target = current.find((page) => page.id === pageId);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return current.filter((page) => page.id !== pageId);
    });
  }

  function movePage(fromIndex: number, toIndex: number) {
    setPages((current) => {
      const next = [...current];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }

  // 狀態／冊／署名一變更就走 PATCH 即時存（不寫版本、不進編輯歷史，跟 StoryEditor 一致）；
  // 新建的話還沒有 public_id，先留在草稿裡等上傳時一起送。失敗就還原並提示。
  function changeEpisodeAttributes(patch: {
    status?: "draft" | "completed";
    selectedVolumeId?: string;
    profileIds?: number[];
  }) {
    const previous = {
      status,
      selectedVolumeId,
      profileIds: selectedProfileIds,
    };
    const apply = (next: typeof previous) => {
      setStatus(next.status);
      setSelectedVolumeId(next.selectedVolumeId);
      setSelectedProfileIds(next.profileIds);
    };
    apply({ ...previous, ...patch });
    if (isNewEpisode || !existingStory?.public_id) {
      return;
    }
    patchStory.mutate(
      {
        storyPublicId: existingStory.public_id,
        input: {
          status: patch.status,
          parent_id: patch.selectedVolumeId,
          profile_ids: patch.profileIds,
        },
      },
      {
        onSuccess: () => {
          lastSavedDraftRef.current = withDraftAttributes(
            lastSavedDraftRef.current,
            patch,
          );
        },
        onError: (error) => {
          apply(previous);
          setUploadError(
            error instanceof Error
              ? error.message
              : t("web.documentEditor.messages.attributeFailed"),
          );
          setSaveErrorSnackOpen(true);
        },
      },
    );
  }

  // 切換公開狀態；改成公開時檢查頁面說明裡的設定／故事連結，連到未公開或已刪除的目標就提醒。
  // 新的一話還沒撈故事清單（apiStories 的查詢沒開），那時只檢查設定連結。
  function changeStatus(next: "draft" | "completed") {
    changeEpisodeAttributes({ status: next });
    if (next === "completed") {
      setPublishWarning(
        publishLinkWarning(
          pages.map((page) => page.description).join("\n"),
          apiLores,
          isNewEpisode ? undefined : apiStories.filter((story) => !story.is_volume),
        ) ?? null,
      );
    }
  }

  function updatePageDescription(pageId: string, description: string) {
    setPages((current) =>
      current.map((page) =>
        page.id === pageId ? { ...page, description } : page,
      ),
    );
  }

  // 回傳是否存檔成功：未存檔確認的「存檔並繼續」要據此決定能不能離開
  async function handleSubmit(): Promise<boolean> {
    if (
      !project ||
      !title.trim() ||
      pages.length === 0 ||
      phase === "uploading" ||
      saveSuccessTarget
    ) {
      return false;
    }
    setPhase("uploading");
    setUploadError(null);
    setSaveErrorSnackOpen(false);
    try {
      // 只上傳還沒建立資產的本機頁面——重試時已經拿到 asset_public_id/key 的頁面不用重來。
      const pendingIndexes = pages
        .map((page, index) =>
          page.assetPublicId || page.uploadedKey ? null : index,
        )
        .filter((index): index is number => index !== null);

      // resolvedAssetIds/resolvedKeys 是函式內的本地變數，不能靠讀 pages state 組最後的 content——
      // 同一次函式執行內看不到自己剛 setPages 寫回去的結果，會讀到舊的快照。
      const resolvedAssetIds = pages.map((page) => page.assetPublicId);
      const resolvedKeys = pages.map((page) => page.uploadedKey);

      if (pendingIndexes.length > 0) {
        const uploadedAssets = await uploadAssets.mutateAsync({
          files: pendingIndexes.map((pageIndex) => pages[pageIndex].file!),
          onProgress: (uploadIndex, loaded, total) => {
            const page = pages[pendingIndexes[uploadIndex]];
            setProgress((current) => ({
              ...current,
              [page.id]: { loaded, total },
            }));
          },
        });
        uploadedAssets.forEach((asset, uploadIndex) => {
          const pageIndex = pendingIndexes[uploadIndex];
          resolvedAssetIds[pageIndex] = asset.public_id;
          setPages((current) =>
            current.map((item, index) =>
              index === pageIndex
                ? { ...item, assetPublicId: asset.public_id }
                : item,
            ),
          );
        });
        if (uploadedAssets.length !== pendingIndexes.length) {
          throw new Error(t("web.imageEpisode.errors.assetIncomplete"));
        }
      }

      const content = JSON.stringify({
        pages: pages.map((page, index) => ({
          id: page.id,
          key: resolvedKeys[index] || undefined,
          asset_public_id: resolvedAssetIds[index] || undefined,
          description: page.description,
          sort: index,
        })),
      });

      const savedStory = await saveStory.mutateAsync({
        storyPublicId: existingStory?.public_id,
        input: {
          title: title.trim(),
          summary: summary.trim(),
          status,
          sort: existingStory?.sort ?? 0,
          content,
          content_type: "image",
          parent_id: selectedVolumeId,
          profile_ids: selectedProfileIds,
        },
      });

      setPhase("idle");
      setSaveSuccessTarget(
        !embedded
          ? steamloomPath(`my/project/${project.public_id}/images`)
          : isNewEpisode && savedStory?.public_id
            ? steamloomPath(
                `my/workspace/${project.public_id}/image/${savedStory.public_id}`,
              )
            : null,
      );
      setSaveSnackOpen(true);
      // 存檔成功後要把「離開頁面示警」的基準往前推，不然嵌入模式下沒有整頁跳轉的
      // 既有話存完檔，畫面還在同一頁，卻繼續被判定成「有未存檔變更」。跟上面組
      // content 用的邏輯一樣，直接用 resolvedAssetIds/resolvedKeys 這兩個本地變數，
      // 不能等 pages state 事後才追上來。
      lastSavedDraftRef.current = serializeEpisodeDraft(
        title,
        summary,
        status,
        selectedVolumeId,
        pages.map((page, index) => ({
          ...page,
          assetPublicId: resolvedAssetIds[index] || page.assetPublicId,
          uploadedKey: resolvedKeys[index] || page.uploadedKey,
        })),
        selectedProfileIds,
      );
      // 要先讓成功訊息真的顯示，再跳轉；新建話仍會換成正式 public_id，避免重複建立。
      return true;
    } catch (error) {
      setPhase("error");
      setUploadError(
        error instanceof Error
          ? error.message
          : t("web.imageEpisode.errors.upload"),
      );
      setSaveErrorSnackOpen(true);
      return false;
    }
  }

  // 既有頁面（沒有本機 file）不需要上傳，size 算 0，不會被計進總體進度裡。
  const totalBytes = pages.reduce(
    (sum, page) => sum + (page.file?.size ?? 0),
    0,
  );
  const uploadedBytes = pages.reduce((sum, page) => {
    if (page.assetPublicId || page.uploadedKey) {
      return sum + (page.file?.size ?? 0);
    }
    const pageProgress = progress[page.id];
    return sum + (pageProgress?.loaded ?? 0);
  }, 0);
  const overallPercent =
    totalBytes > 0 ? Math.round((uploadedBytes / totalBytes) * 100) : 0;
  const isSubmitting = phase === "uploading" || saveSuccessTarget !== null;
  const statusOptions = [
    {
      value: "draft",
      label: t("web.projectWorkspace.status.unpublished"),
      icon: <VisibilityOffIcon fontSize="small" />,
    },
    {
      value: "completed",
      label: t("web.projectWorkspace.status.published"),
      icon: <VisibilityIcon fontSize="small" />,
    },
  ];
  const profileOptions = [
    {
      value: String(ACCOUNT_PROFILE_ID),
      label: userProfile?.pen_name
        ? t("web.documentEditor.self", { penName: userProfile.pen_name })
        : t("web.documentEditor.selfOnly"),
      icon: <PersonIcon fontSize="small" />,
    },
    ...(userProfile?.profiles ?? []).map((profile) => ({
      value: String(profile.id),
      label: profile.pen_name,
      icon: <PersonIcon fontSize="small" />,
    })),
  ];
  const volumeOptions = [
    {
      value: "",
      label: t("web.documentEditor.ungrouped.story"),
      icon: <FolderIcon fontSize="small" />,
    },
    ...apiVolumes.map((volume) => ({
      value: volume.public_id,
      label: volume.title,
      icon: <FolderIcon fontSize="small" />,
    })),
  ];
  // 存檔按鈕只在 embedded 模式下顯示，且要跟標題排在同一列（見下面
  // WorkspaceEditorHeaderRow），非 embedded 模式沒有對應的 action 內容。
  const imageEditorActionContent = embedded ? (
    <Button
      size="small"
      variant="contained"
      startIcon={<CollectionsIcon />}
      disabled={!title.trim() || pages.length === 0 || isSubmitting}
      onClick={() => void handleSubmit()}
    >
      {isSubmitting
        ? t("web.imageEpisode.processing")
        : phase === "error"
          ? t("web.common.retry")
          : t("web.common.save")}
      <ShortcutHint shortcutKey="S" />
    </Button>
  ) : undefined;
  const embeddedHeaderContent = embedded ? (
    <Stack
      spacing={2.25}
      sx={{
        // 跟 StoryEditor.tsx／LoreEditor.tsx 同一套理由／同一套做法：sticky
        // 釘在工作台右欄面板頂部，捲動編輯器內文時標題／存檔按鈕維持在畫面上。
        position: "sticky",
        top: 0,
        zIndex: 2,
        pb: 1.5,
        bgcolor: "background.default",
      }}
    >
      <WorkspaceEditorHeaderRow
        title={
          <WorkspaceEditableTitle
            value={title}
            disabled={isSubmitting}
            placeholder={t("web.documentEditor.titlePlaceholder.image")}
            onChange={setTitle}
          />
        }
        actions={imageEditorActionContent}
      />
      <WorkspaceEditorMetaPanel
        items={[
          {
            icon:
              status === "completed" ? (
                <VisibilityIcon />
              ) : (
                <VisibilityOffIcon />
              ),
            text: selectedOptionLabel(statusOptions, status),
          },
          {
            icon: <FolderIcon />,
            text: selectedOptionLabel(volumeOptions, selectedVolumeId),
          },
          {
            icon: <PersonIcon />,
            text: selectedOptionsLabel(
              profileOptions,
              selectedProfileIds.map(String),
            ),
          },
        ]}
      >
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <WorkspaceEditorSelectButton
            icon={
              status === "completed" ? (
                <VisibilityIcon fontSize="small" />
              ) : (
                <VisibilityOffIcon fontSize="small" />
              )
            }
            label={t("web.documentEditor.status")}
            value={status}
            options={statusOptions}
            disabled={isSubmitting}
            onChange={(value) => changeStatus(value as "draft" | "completed")}
          />
          <WorkspaceEditorSelectButton
            icon={<FolderIcon fontSize="small" />}
            label={t("web.documentEditor.group.story")}
            value={selectedVolumeId}
            options={volumeOptions}
            // 沒有冊（只剩不分冊）、沒有其他筆名時沒得選，停用
            disabled={isSubmitting || volumeOptions.length <= 1}
            onChange={(value) =>
              changeEpisodeAttributes({ selectedVolumeId: value })
            }
          />
          <WorkspaceEditorMultiSelectButton
            icon={<PersonIcon fontSize="small" />}
            label={t("web.documentEditor.authors")}
            values={selectedProfileIds.map(String)}
            options={profileOptions}
            disabled={isSubmitting || profileOptions.length <= 1}
            onChange={(values) =>
              changeEpisodeAttributes({
                profileIds: values.map((value) => Number(value)),
              })
            }
          />
        </Stack>
        <WorkspaceEditableSummary
          value={summary}
          disabled={isSubmitting}
          placeholder={t("web.documentEditor.summaryPlaceholder.image")}
          onChange={setSummary}
        />
      </WorkspaceEditorMetaPanel>
    </Stack>
  ) : undefined;

  return (
    <StorytellerShell
      title={pageTitle}
      breadcrumbs={embedded ? [] : shellBreadcrumbs}
      hideHeading={embedded}
      plain={embedded}
      headerContent={embeddedHeaderContent}
    >
      <Stack spacing={2}>
        <CustomSnackbar
          open={saveSnackOpen}
          message={t("web.imageEpisode.saved")}
          autoHideDuration={saveSuccessTarget ? 1200 : 2500}
          onClose={() => {
            setSaveSnackOpen(false);
            if (saveSuccessTarget) navigate(saveSuccessTarget);
            setSaveSuccessTarget(null);
          }}
        />
        <CustomSnackbar
          open={Boolean(publishWarning)}
          message={publishWarning ?? ""}
          severity="warning"
          autoHideDuration={8000}
          onClose={() => setPublishWarning(null)}
        />
        <CustomSnackbar
          open={saveErrorSnackOpen}
          message={uploadError ?? t("web.imageEpisode.errors.save")}
          severity="error"
          onClose={() => setSaveErrorSnackOpen(false)}
        />
        {phase === "error" && uploadError && (
          <Alert severity="error" variant="outlined">
            {uploadError}
          </Alert>
        )}
        {fileWarning && (
          <Alert
            severity="warning"
            variant="outlined"
            onClose={() => setFileWarning(null)}
          >
            {fileWarning}
          </Alert>
        )}
        <Paper
          variant={embedded ? "elevation" : "outlined"}
          elevation={0}
          sx={{
            p: embedded ? 0 : { xs: 2, md: 3 },
            borderRadius: 1,
            bgcolor: "transparent",
          }}
        >
          <Stack spacing={3}>
            {!embedded && (
              <>
                <TextField
                  required
                  fullWidth
                  label={t("web.imageEpisode.fields.title")}
                  placeholder={t("web.imageEpisode.fields.titlePlaceholder")}
                  value={title}
                  disabled={isSubmitting}
                  onChange={(event) => setTitle(event.target.value)}
                />
                <TextField
                  fullWidth
                  multiline
                  minRows={2}
                  maxRows={12}
                  label={t("web.imageEpisode.fields.summary")}
                  placeholder={t("web.imageEpisode.fields.summaryPlaceholder")}
                  value={summary}
                  disabled={isSubmitting}
                  onChange={(event) => setSummary(event.target.value)}
                />
                <TextField
                  fullWidth
                  select
                  label={t("web.imageEpisode.fields.status")}
                  value={status}
                  disabled={isSubmitting}
                  onChange={(event) =>
                    changeStatus(event.target.value as "draft" | "completed")
                  }
                  helperText={t("web.imageEpisode.fields.statusHelp")}
                >
                  <MenuItem value="draft">
                    {t("web.projectWorkspace.status.unpublished")}
                  </MenuItem>
                  <MenuItem value="completed">
                    {t("web.projectWorkspace.status.published")}
                  </MenuItem>
                </TextField>
                <TextField
                  fullWidth
                  select
                  label={t("web.documentEditor.group.story")}
                  value={selectedVolumeId}
                  disabled={isSubmitting || apiVolumes.length === 0}
                  onChange={(event) =>
                    changeEpisodeAttributes({
                      selectedVolumeId: event.target.value,
                    })
                  }
                  helperText={t("web.imageEpisode.fields.volumeHelp")}
                >
                  <MenuItem value="">
                    {t("web.documentEditor.ungrouped.story")}
                  </MenuItem>
                  {apiVolumes.map((volume) => (
                    <MenuItem key={volume.public_id} value={volume.public_id}>
                      {volume.title}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  fullWidth
                  select
                  label={t("web.documentEditor.authors")}
                  value={selectedProfileIds.map(String)}
                  disabled={isSubmitting || profileOptions.length <= 1}
                  slotProps={{
                    select: { multiple: true },
                  }}
                  onChange={(event) => {
                    const value = event.target.value;
                    const next =
                      typeof value === "string" ? value.split(",") : value;
                    changeEpisodeAttributes({
                      profileIds: next
                        .map((item) => Number(item))
                        .filter((id) => !Number.isNaN(id)),
                    });
                  }}
                  helperText={t("web.imageEpisode.fields.authorsHelp")}
                >
                  {profileOptions.map((option) => (
                    <MenuItem key={option.value} value={option.value}>
                      {option.label}
                    </MenuItem>
                  ))}
                </TextField>
              </>
            )}
            <ImageEpisodePageList
              pages={pages}
              disabled={isSubmitting}
              addControl={
                <StorytellerAssetDropzone
                  accept={STORYTELLER_IMAGE_PAGE_ALLOWED_MIME_TYPES}
                  hint={t("web.assetUpload.hint.select")}
                  onFilesSelected={addFiles}
                />
              }
              onPickAsset={() => setAssetPickerOpen(true)}
              onMove={movePage}
              onRemove={removePage}
              onDescriptionChange={updatePageDescription}
            />
            {phase !== "idle" && pages.length > 0 && (
              <Box>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  sx={{ mb: 0.5 }}
                >
                  <Typography variant="subtitle2">
                    {t("web.imageEpisode.overallProgress")}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {overallPercent}%
                  </Typography>
                </Stack>
                <LinearProgress
                  variant="determinate"
                  value={overallPercent}
                  sx={{ mb: 2 }}
                />
                <Stack spacing={1}>
                  {pages.map((page, index) => {
                    const pageProgress = progress[page.id];
                    const percent =
                      page.assetPublicId || page.uploadedKey
                        ? 100
                        : pageProgress
                          ? Math.round(
                              (pageProgress.loaded / pageProgress.total) * 100,
                            )
                          : 0;
                    return (
                      <Box key={page.id}>
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          sx={{ mb: 0.25 }}
                        >
                          <Typography variant="caption" color="text.secondary">
                            {t("web.imageEpisode.pageNumber", {
                              page: index + 1,
                            })}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {percent}%
                          </Typography>
                        </Stack>
                        <LinearProgress variant="determinate" value={percent} />
                      </Box>
                    );
                  })}
                </Stack>
              </Box>
            )}
            {!embedded && (
              <Stack direction="row" spacing={1} justifyContent="flex-end">
                <Button
                  href={steamloomPath(`my/project/${project.public_id}/images`)}
                  variant="text"
                  disabled={isSubmitting}
                >
                  {t("web.documentEditor.backToList")}
                </Button>
                <Button
                  variant="contained"
                  startIcon={<CollectionsIcon />}
                  disabled={!title.trim() || pages.length === 0 || isSubmitting}
                  onClick={() => void handleSubmit()}
                >
                  {isSubmitting
                    ? t("web.imageEpisode.processing")
                    : phase === "error"
                      ? t("web.common.retry")
                      : isNewEpisode
                        ? t("web.common.upload")
                        : t("web.common.save")}
                </Button>
              </Stack>
            )}
          </Stack>
        </Paper>
      </Stack>

      <StorytellerAssetPickerDialog
        open={assetPickerOpen}
        projectPublicId={project.public_id}
        title={t("web.imageEpisode.addFromAssets")}
        onClose={() => setAssetPickerOpen(false)}
        onSelect={addAssetPage}
      />
    </StorytellerShell>
  );
}
