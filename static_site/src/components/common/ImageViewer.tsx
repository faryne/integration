import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import ArrowBackIosNewIcon from "@mui/icons-material/ArrowBackIosNew";
import ArrowForwardIosIcon from "@mui/icons-material/ArrowForwardIos";
import CloseIcon from "@mui/icons-material/Close";
import ExtensionOutlinedIcon from "@mui/icons-material/ExtensionOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import type { ReactNode, TouchEvent } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ViewerPager } from "@/components/common/ViewerPager.tsx";
import {
  defaultViewerTone,
  type ViewerTone,
} from "@/components/common/viewerTone.ts";
import { ImagePuzzleDialog } from "@/components/common/ImagePuzzleDialog.tsx";
import {
  SLIDE_DURATION,
  slideTransform,
  type SlideTransition,
} from "@/helpers/imageViewerSlide.ts";

export interface ImageViewerPhoto {
  description?: string;
  ext?: string;
  metadataLines?: string[];
  mime?: string;
  thumb?: string;
  thumbnail?: string;
  url: string;
}

// preload="nearby" 時，目前這張前後各預讀幾張（往後多一張：通常是往下一張翻）
const NEARBY_BEFORE = 1;
const NEARBY_AFTER = 2;

export function ImageViewer({
  bare = false,
  children,
  initialIndex = 0,
  onImageError,
  onIndexChange,
  photos,
  preload = "all",
  title,
  tone = defaultViewerTone,
}: {
  /**
   * 由外層提供外框、作品資訊放在看圖區外面時使用：不畫外框、翻頁列改用精簡版，
   * 手機上看圖區的高度跟著圖片走，不留空白
   */
  bare?: boolean;
  children?: ReactNode;
  initialIndex?: number;
  onImageError?: () => void;
  onIndexChange?: (index: number) => void;
  photos: ImageViewerPhoto[];
  // all：一開始就在背景預讀全部大圖（漫畫、圖集一路翻下去用）；
  // nearby：只預讀目前這張附近幾張，翻到哪載到哪（AV 影片頁預設就停在圖片預覽，避免一進頁面就抓二十幾張大圖）
  preload?: "all" | "nearby";
  title: string;
  tone?: ViewerTone;
}) {
  const stageMinHeight = bare
    ? { xs: 0, md: "min(76vh, 860px)" }
    : "min(76vh, 860px)";
  const [currentIndex, setCurrentIndex] = useState(0);
  const [childrenVisible, setChildrenVisible] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [loadedCount, setLoadedCount] = useState(0);
  const [loadedFlags, setLoadedFlags] = useState<boolean[]>([]);
  const [naturalHeights, setNaturalHeights] = useState<number[]>([]);
  const [naturalWidths, setNaturalWidths] = useState<number[]>([]);
  const [puzzleOpen, setPuzzleOpen] = useState(false);
  const [slideEntered, setSlideEntered] = useState(false);
  const [slideTransition, setSlideTransition] =
    useState<SlideTransition | null>(null);
  const [viewportSize, setViewportSize] = useState({ height: 0, width: 0 });
  const imageStageRef = useRef<HTMLDivElement | null>(null);
  const thumbnailRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);
  const renderedErrorNotifiedRef = useRef(false);
  const currentIndexRef = useRef(0);
  // preload="nearby" 用：已經送出請求的張數，與送出某一張的函式（由預讀 effect 設定，換一批圖片時重設）
  const requestedRef = useRef<Set<number>>(new Set());
  const loadPhotoRef = useRef<((index: number) => void) | null>(null);
  // 圖片來源是簽了時效的 url，背景重新整理只是換掉 query string，用不含
  // query 的路徑當作「這批圖片是不是同一份作品」的依據，避免每次換簽名網址
  // 都被誤判成新的作品而把目前看到第幾張的位置歸零。
  const photoIdentityRef = useRef<string>("");
  const isCarousel = photos.length > 1;
  const currentPhoto = photos[currentIndex];
  const currentDescription = currentPhoto?.description?.trim();
  const currentMetadataLines =
    currentPhoto?.metadataLines?.filter(Boolean) ?? [];
  const currentNaturalWidth = naturalWidths[currentIndex] ?? 0;
  const currentNaturalHeight = naturalHeights[currentIndex] ?? 0;
  const thumbnails = photos.map(
    (photo) => photo.thumbnail || photo.thumb || "",
  );
  const hasThumbnails = thumbnails.some(Boolean);
  const canGoPrev = currentIndex > 0;
  const canGoNext = currentIndex < photos.length - 1;
  // 只等目前這張圖準備好就能顯示畫面，不用整批（可能 40 幾張）都載完，
  // 其餘照片繼續在背景預讀。
  const currentPhotoReady =
    photos.length > 0 && (loadedFlags[currentIndex] ?? false);
  const canPlayPuzzle =
    expanded &&
    currentNaturalWidth > 0 &&
    currentNaturalHeight > 0 &&
    viewportSize.width > 0 &&
    viewportSize.height > 0 &&
    currentNaturalWidth <= viewportSize.width &&
    currentNaturalHeight <= viewportSize.height;

  const goTo = (nextIndex: number) => {
    const normalized = Math.min(Math.max(nextIndex, 0), photos.length - 1);
    if (normalized === currentIndex) {
      return;
    }
    // 記錄「正要離開畫面」的那張圖片與換頁方向，讓下面的渲染同時疊出
    // 退場／進場兩張圖片並播放滑動動畫；動畫結束後由下方的 effect 清除。
    const direction: 1 | -1 = normalized > currentIndex ? 1 : -1;
    const stage = imageStageRef.current;
    const stageStyle = stage ? window.getComputedStyle(stage) : null;
    const maxWidth =
      stage && stageStyle
        ? stage.clientWidth -
          parseFloat(stageStyle.paddingLeft) -
          parseFloat(stageStyle.paddingRight)
        : 0;
    setSlideTransition({
      direction,
      index: currentIndex,
      maxWidth,
      photo: currentPhoto,
    });
    setCurrentIndex(normalized);
    setExpanded(false);
    onIndexChange?.(normalized);
  };

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (!isCarousel || !currentPhotoReady || expanded || dialogOpen) {
      return;
    }
    const touch = event.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    suppressClickRef.current = false;
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || !isCarousel || !currentPhotoReady || expanded || dialogOpen) {
      return;
    }

    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    const isHorizontalSwipe =
      Math.abs(deltaX) >= 48 && Math.abs(deltaX) > Math.abs(deltaY) * 1.35;

    if (!isHorizontalSwipe) {
      return;
    }

    suppressClickRef.current = true;
    if (deltaX > 0 && canGoPrev) {
      goTo(currentIndex - 1);
    }
    if (deltaX < 0 && canGoNext) {
      goTo(currentIndex + 1);
    }
  };

  const handleImageClick = () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (expanded) {
      setExpanded(false);
      return;
    }

    const stage = imageStageRef.current;
    const stageWidth = stage?.clientWidth ?? 0;
    if (
      currentNaturalWidth > 0 &&
      stageWidth > 0 &&
      currentNaturalWidth >= stageWidth
    ) {
      setDialogOpen(true);
      return;
    }

    setExpanded(true);
  };

  const handleRenderedImageError = () => {
    if (renderedErrorNotifiedRef.current) {
      return;
    }
    renderedErrorNotifiedRef.current = true;
    onImageError?.();
  };

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    let cancelled = false;
    renderedErrorNotifiedRef.current = false;

    // 路徑相同、只有簽名 query string 不同，代表這只是背景換了一批新的簽名
    // 網址（同一份作品），此時保留使用者目前看到第幾張，不要跳回第一張。
    const identity = photos.map((photo) => photo.url.split("?")[0]).join("|");
    const isSamePhotoSet =
      identity !== "" && identity === photoIdentityRef.current;
    photoIdentityRef.current = identity;
    const priorityIndex = photos.length
      ? Math.min(
          Math.max(isSamePhotoSet ? currentIndexRef.current : initialIndex, 0),
          photos.length - 1,
        )
      : 0;

    setLoadedCount(0);
    setLoadedFlags(Array.from({ length: photos.length }, () => false));
    setDialogOpen(false);
    setPuzzleOpen(false);
    thumbnailRefs.current = thumbnailRefs.current.slice(0, photos.length);
    setNaturalHeights(Array.from({ length: photos.length }, () => 0));
    setNaturalWidths(Array.from({ length: photos.length }, () => 0));
    if (!isSamePhotoSet) {
      setCurrentIndex(
        photos.length > 0
          ? Math.min(Math.max(initialIndex, 0), photos.length - 1)
          : 0,
      );
      setExpanded(false);
    } else {
      setCurrentIndex((index) =>
        photos.length > 0 ? Math.min(index, photos.length - 1) : 0,
      );
    }
    setSlideTransition(null);
    setSlideEntered(false);

    const urls = photos.map((photo) => photo.url).filter(Boolean);
    if (urls.length === 0) {
      return () => {
        cancelled = true;
      };
    }

    // 圖片來源是有時效的 CloudFront signed url，頁面閒置太久後可能已過期（403）。
    // 這裡偵測到 onerror 就通知外部重新取一批新的簽名網址，而不是把錯誤畫面一直卡著。
    let erroredOnce = false;
    // 目前正在看的那張優先送出請求，其餘依原本順序在背景繼續預讀，
    // 這樣長篇漫畫不用等全部載完才看得到畫面。
    const loadOrder = [
      priorityIndex,
      ...photos
        .map((_, index) => index)
        .filter((index) => index !== priorityIndex),
    ];
    requestedRef.current = new Set();
    const loadPhoto = (index: number) => {
      const photo = photos[index];
      const url = photo?.url;
      if (!url || requestedRef.current.has(index)) {
        return;
      }
      requestedRef.current.add(index);
      const markLoaded = () => {
        if (!cancelled) {
          setNaturalWidths((widths) => {
            const nextWidths = [...widths];
            nextWidths[index] = image.naturalWidth;
            return nextWidths;
          });
          setNaturalHeights((heights) => {
            const nextHeights = [...heights];
            nextHeights[index] = image.naturalHeight;
            return nextHeights;
          });
          setLoadedFlags((flags) => {
            const nextFlags = [...flags];
            nextFlags[index] = true;
            return nextFlags;
          });
          setLoadedCount((count) => count + 1);
        }
      };
      const image = new Image();
      image.onload = markLoaded;
      image.onerror = () => {
        if (!erroredOnce) {
          erroredOnce = true;
          onImageError?.();
        }
        markLoaded();
      };
      image.src = url;
    };
    loadPhotoRef.current = loadPhoto;
    // nearby 只先送目前這張附近的，其餘等翻到附近時由下面的 effect 補送
    loadOrder
      .filter(
        (index) =>
          preload === "all" ||
          (index >= priorityIndex - NEARBY_BEFORE &&
            index <= priorityIndex + NEARBY_AFTER),
      )
      .forEach(loadPhoto);

    return () => {
      cancelled = true;
      loadPhotoRef.current = null;
    };
  }, [initialIndex, onImageError, photos, preload]);

  // preload="nearby"：翻到哪，就補送那張前後幾張的請求（已經送過的會略過）
  useEffect(() => {
    if (preload !== "nearby") {
      return;
    }
    for (
      let index = currentIndex - NEARBY_BEFORE;
      index <= currentIndex + NEARBY_AFTER;
      index++
    ) {
      if (index >= 0 && index < photos.length) {
        loadPhotoRef.current?.(index);
      }
    }
  }, [currentIndex, photos.length, preload]);

  useEffect(() => {
    const updateViewportSize = () => {
      setViewportSize({
        height: window.innerHeight,
        width: window.innerWidth,
      });
    };

    updateViewportSize();
    window.addEventListener("resize", updateViewportSize);
    window.addEventListener("orientationchange", updateViewportSize);
    return () => {
      window.removeEventListener("resize", updateViewportSize);
      window.removeEventListener("orientationchange", updateViewportSize);
    };
  }, []);

  // 換頁滑動動畫的生命週期：先讓兩張圖片以「起始位置」掛載一次，
  // 下一個影格再把 slideEntered 打開觸發 CSS transition 滑到定案位置，
  // 動畫時間到了之後清除退場圖片、回到單張圖片的一般版面。
  useEffect(() => {
    if (!slideTransition) {
      return;
    }

    const raf = requestAnimationFrame(() => setSlideEntered(true));
    const timeout = window.setTimeout(() => {
      setSlideTransition(null);
      setSlideEntered(false);
    }, SLIDE_DURATION);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timeout);
    };
  }, [slideTransition]);

  useEffect(() => {
    if (!hasThumbnails) {
      return;
    }

    thumbnailRefs.current[currentIndex]?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "nearest",
    });
  }, [currentIndex, hasThumbnails]);

  useEffect(() => {
    if (!isCarousel || !currentPhotoReady) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (dialogOpen && event.key === "Escape") {
        setDialogOpen(false);
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        if (canGoPrev) {
          goTo(currentIndex - 1);
        }
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        if (canGoNext) {
          goTo(currentIndex + 1);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    currentPhotoReady,
    canGoNext,
    canGoPrev,
    currentIndex,
    dialogOpen,
    isCarousel,
    photos.length,
  ]);

  useLayoutEffect(() => {
    if (!expanded || !currentPhotoReady) {
      return;
    }

    const stage = imageStageRef.current;
    if (!stage) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      stage.scrollLeft = Math.max(
        0,
        (stage.scrollWidth - stage.clientWidth) / 2,
      );
    });

    return () => window.cancelAnimationFrame(frame);
  }, [currentPhotoReady, currentIndex, expanded]);

  if (!currentPhoto) {
    return null;
  }

  return (
    <>
      <Paper
        variant="outlined"
        sx={{
          borderRadius: 2,
          minWidth: 0,
          overflow: "hidden",
          p: { xs: 1.5, md: 2 },
          ...(bare && {
            bgcolor: "transparent",
            border: 0,
            // 選中縮圖的外框光暈會超出一點，不能裁掉
            overflow: "visible",
            p: 0,
          }),
        }}
      >
        <Stack spacing={1.5}>
          {!currentPhotoReady ? (
            <Box
              sx={{
                alignItems: "center",
                bgcolor: tone.stage,
                borderRadius: 1.5,
                display: "flex",
                justifyContent: "center",
                minHeight: "min(76vh, 860px)",
                width: "100%",
              }}
            >
              <Stack
                alignItems="center"
                spacing={1.5}
                sx={{ color: "#e5e7eb", textAlign: "center" }}
              >
                <CircularProgress color="inherit" size={28} thickness={4} />
                <Typography fontWeight={800} variant="body2">
                  圖片載入中（{loadedCount} / {photos.length}）
                </Typography>
                <Typography color="rgba(229,231,235,0.72)" variant="caption">
                  會在全部圖片載入完成後顯示作品。
                </Typography>
              </Stack>
            </Box>
          ) : (
            <Box
              sx={{
                alignItems: "stretch",
                display: "grid",
                gap: 1.5,
                // 欄寬務必用 minmax(0, 1fr) 而非裸的 1fr：
                // 外部作品資訊面板裡的「其他相關作品」是不換行的橫向捲動列表，
                // 若欄位沒有明確的最小寬度上限，會被撐開到內容的完整寬度，
                // 導致整個 grid（連同圖片）被推出手機畫面外（看起來像圖片消失）。
                gridTemplateColumns: {
                  xs: "minmax(0, 1fr)",
                  md: hasThumbnails ? "92px minmax(0, 1fr)" : "minmax(0, 1fr)",
                },
                width: "100%",
              }}
            >
              {hasThumbnails && (
                <Box
                  sx={{
                    display: "flex",
                    flexDirection: { xs: "row", md: "column" },
                    gap: 1,
                    maxHeight: { md: expanded ? "none" : "min(76vh, 860px)" },
                    order: { xs: 2, md: 1 },
                    overflow: "auto",
                    pb: { xs: 0.5, md: 0 },
                    pr: { xs: 0, md: 0.5 },
                  }}
                >
                  {photos.map((_, index) => {
                    const thumbnail = thumbnails[index];
                    if (!thumbnail) {
                      return null;
                    }
                    const selected = index === currentIndex;
                    return (
                      <Box
                        key={`${thumbnail}-${index}`}
                        component="button"
                        type="button"
                        ref={(element: HTMLButtonElement | null) => {
                          thumbnailRefs.current[index] = element;
                        }}
                        aria-label={`切換到第 ${index + 1} 張圖片`}
                        aria-current={selected ? "true" : undefined}
                        onClick={() => goTo(index)}
                        sx={{
                          appearance: "none",
                          bgcolor: selected ? "#f8fafc" : "#111827",
                          border: "2px solid",
                          borderColor: selected ? tone.accent : "transparent",
                          borderRadius: 1.25,
                          boxShadow: selected
                            ? `0 0 0 3px ${alpha(tone.accent, 0.24)}`
                            : "none",
                          cursor: "pointer",
                          flex: "0 0 auto",
                          height: { xs: 58, md: 78 },
                          opacity: selected ? 1 : 0.58,
                          overflow: "hidden",
                          p: 0.25,
                          transition:
                            "border-color 160ms ease, box-shadow 160ms ease, opacity 160ms ease, transform 160ms ease",
                          width: { xs: 78, md: "100%" },
                          "&:hover": {
                            opacity: 1,
                            transform: "translateY(-1px)",
                          },
                          "&:focus-visible": {
                            outline: `3px solid ${alpha(tone.accent, 0.46)}`,
                            outlineOffset: 2,
                          },
                        }}
                      >
                        <Box
                          component="img"
                          src={thumbnail}
                          alt={`${title} thumbnail ${index + 1}`}
                          loading="lazy"
                          sx={{
                            borderRadius: 0.75,
                            display: "block",
                            height: "100%",
                            objectFit: "cover",
                            width: "100%",
                          }}
                        />
                      </Box>
                    );
                  })}
                </Box>
              )}
              <Box
                sx={{
                  borderRadius: 1.5,
                  cursor: expanded ? "zoom-out" : "zoom-in",
                  order: { xs: 1, md: 2 },
                  position: "relative",
                  width: "100%",
                }}
              >
                <Box
                  component="div"
                  role="button"
                  tabIndex={0}
                  onClick={handleImageClick}
                  onTouchStart={handleTouchStart}
                  onTouchEnd={handleTouchEnd}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      handleImageClick();
                    }
                  }}
                  ref={imageStageRef}
                  sx={{
                    appearance: "none",
                    bgcolor: tone.stage,
                    border: 0,
                    borderRadius: 1.5,
                    // 沒有外框幫忙裁切時，內距要算在寬度裡才不會超出去
                    boxSizing: bare ? "border-box" : undefined,
                    cursor: expanded ? "zoom-out" : "zoom-in",
                    display: "block",
                    minHeight: stageMinHeight,
                    // 放大檢視要能捲動所以平常是 auto；換頁動畫時圖片會被 translateX 推出舞台外，
                    // 若仍是 auto 會短暫冒出橫向捲軸（連帶整頁高度跳動），動畫期間改成裁切
                    overflow: slideTransition ? "hidden" : "auto",
                    p: expanded ? 0 : { xs: 1, md: 2 },
                    touchAction: expanded ? "auto" : "pan-y",
                    width: "100%",
                  }}
                >
                  <Box
                    sx={{
                      alignItems: "center",
                      display: "flex",
                      flexDirection: "column",
                      gap: 1,
                      justifyContent: "center",
                      minHeight: stageMinHeight,
                      minWidth: expanded ? "max-content" : 0,
                      mx: expanded ? "auto" : 0,
                      width: expanded ? "max-content" : "100%",
                    }}
                  >
                    {/* 換頁動畫期間兩張圖都維持跟靜止時一樣的顯示尺寸（不放大）：
                        進場圖片照常留在版面中，只多一個 transform；退場圖片絕對定位、
                        以容器中心對齊疊上去。不能讓兩張圖 width/height 100% 撐滿固定高度的框，
                        比框小的圖會先被 object-fit 放大、動畫結束又縮回原尺寸，看起來像放大縮小。 */}
                    <Box sx={{ position: "relative" }}>
                      {slideTransition && (
                        <Box
                          component="img"
                          src={slideTransition.photo.url}
                          alt={`${title} ${slideTransition.index + 1}`}
                          width={
                            naturalWidths[slideTransition.index] || undefined
                          }
                          height={
                            naturalHeights[slideTransition.index] || undefined
                          }
                          onError={handleRenderedImageError}
                          sx={{
                            borderRadius: 1,
                            boxShadow: "0 18px 50px rgba(0, 0, 0, 0.28)",
                            display: "block",
                            height: "auto",
                            left: "50%",
                            maxHeight: "min(72vh, 820px)",
                            maxWidth: slideTransition.maxWidth
                              ? `${slideTransition.maxWidth}px`
                              : "100%",
                            objectFit: "contain",
                            pointerEvents: "none",
                            position: "absolute",
                            top: "50%",
                            transform: `translate(-50%, -50%) ${slideTransform(
                              slideEntered,
                              true,
                              slideTransition.direction,
                              slideTransition.maxWidth,
                            )}`,
                            transition: `transform ${SLIDE_DURATION}ms ease`,
                            width: "auto",
                          }}
                        />
                      )}
                      <Box
                        key={currentPhoto.url}
                        component="img"
                        src={currentPhoto.url}
                        alt={`${title} ${currentIndex + 1}`}
                        // 預載完成後已取得原始尺寸，交給瀏覽器在首次 layout
                        // 就算出 fit 後大小，避免先顯示原圖再縮小。
                        width={currentNaturalWidth || undefined}
                        height={currentNaturalHeight || undefined}
                        onError={handleRenderedImageError}
                        sx={{
                          borderRadius: expanded ? 0 : 1,
                          boxShadow: expanded
                            ? "none"
                            : "0 18px 50px rgba(0, 0, 0, 0.28)",
                          display: "block",
                          height: "auto",
                          maxHeight: expanded ? "none" : "min(72vh, 820px)",
                          maxWidth: expanded ? "none" : "100%",
                          objectFit: "contain",
                          transform: slideTransition
                            ? slideTransform(
                                slideEntered,
                                false,
                                slideTransition.direction,
                                slideTransition.maxWidth,
                              )
                            : "none",
                          transition: slideTransition
                            ? `transform ${SLIDE_DURATION}ms ease`
                            : "none",
                          width: "auto",
                        }}
                      />
                    </Box>

                    {bare && isCarousel && (
                      <ViewerPager
                        count={photos.length}
                        index={currentIndex}
                        onChange={goTo}
                      />
                    )}
                    {!bare &&
                      (isCarousel ||
                        children ||
                        currentMetadataLines.length > 0) && (
                        <Stack
                          alignItems={{ xs: "stretch", sm: "center" }}
                          direction={{ xs: "column", sm: "row" }}
                          justifyContent="space-between"
                          spacing={1}
                          sx={{
                            bgcolor: "rgba(255, 255, 255, 0.06)",
                            border: "1px solid rgba(255, 255, 255, 0.1)",
                            borderRadius: 1,
                            boxSizing: "border-box",
                            color: "#e5e7eb",
                            mt: 1,
                            mx: "auto",
                            px: { xs: 1.25, md: 1.5 },
                            py: 1,
                            width: {
                              xs: "min(100%, 360px)",
                              sm: "min(100%, 460px)",
                              md: "min(100%, 520px)",
                            },
                          }}
                        >
                          <Stack
                            direction="row"
                            spacing={1}
                            flexWrap="wrap"
                            useFlexGap
                            sx={{ minWidth: 0 }}
                          >
                            {isCarousel && (
                              <>
                                <Tooltip title="上一張">
                                  <span>
                                    <IconButton
                                      aria-label="上一張"
                                      disabled={!canGoPrev}
                                      onClick={(event) => {
                                        event.stopPropagation();
                                        goTo(currentIndex - 1);
                                      }}
                                      sx={{
                                        border:
                                          "1px solid rgba(248,250,252,0.42)",
                                        color: "#f8fafc",
                                      }}
                                    >
                                      <ArrowBackIosNewIcon fontSize="small" />
                                    </IconButton>
                                  </span>
                                </Tooltip>
                                <Tooltip title="下一張">
                                  <span>
                                    <IconButton
                                      aria-label="下一張"
                                      disabled={!canGoNext}
                                      onClick={(event) => {
                                        event.stopPropagation();
                                        goTo(currentIndex + 1);
                                      }}
                                      sx={{
                                        border:
                                          "1px solid rgba(248,250,252,0.42)",
                                        color: "#f8fafc",
                                      }}
                                    >
                                      <ArrowForwardIosIcon fontSize="small" />
                                    </IconButton>
                                  </span>
                                </Tooltip>
                              </>
                            )}
                          </Stack>
                          <Stack
                            alignItems={{ xs: "stretch", sm: "center" }}
                            direction={{ xs: "column", sm: "row" }}
                            flexShrink={0}
                            spacing={1}
                          >
                            {currentMetadataLines.length > 0 && (
                              <Stack
                                spacing={0.25}
                                sx={{
                                  color: "rgba(248,250,252,0.78)",
                                  minWidth: { sm: 128 },
                                  textAlign: { xs: "left", sm: "right" },
                                }}
                              >
                                {currentMetadataLines.map((line) => (
                                  <Typography
                                    key={line}
                                    color="inherit"
                                    fontWeight={800}
                                    lineHeight={1.25}
                                    variant="caption"
                                  >
                                    {line}
                                  </Typography>
                                ))}
                              </Stack>
                            )}
                            {children && (
                              <Tooltip
                                title={
                                  childrenVisible
                                    ? "收合作品資訊"
                                    : "點擊展開作品資訊與相關內容"
                                }
                              >
                                <Button
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    setChildrenVisible((visible) => !visible);
                                  }}
                                  startIcon={
                                    childrenVisible ? (
                                      <VisibilityOffOutlinedIcon fontSize="small" />
                                    ) : (
                                      <InfoOutlinedIcon fontSize="small" />
                                    )
                                  }
                                  sx={
                                    childrenVisible
                                      ? {
                                          color: "#f8fafc",
                                          borderColor: "rgba(248,250,252,0.42)",
                                        }
                                      : {
                                          bgcolor: "rgba(245, 158, 11, 0.16)",
                                          borderColor: "#f59e0b",
                                          color: "#fbbf24",
                                          fontWeight: 900,
                                          "&:hover": {
                                            bgcolor: "rgba(245, 158, 11, 0.24)",
                                            borderColor: "#fbbf24",
                                          },
                                        }
                                  }
                                  variant="outlined"
                                >
                                  {childrenVisible ? "隱藏資訊" : "顯示資訊"}
                                </Button>
                              </Tooltip>
                            )}
                            {isCarousel && (
                              <Chip
                                label={`第 ${currentIndex + 1} / ${photos.length} 張`}
                                sx={{
                                  bgcolor: "rgba(255,255,255,0.1)",
                                  color: "#f8fafc",
                                  fontWeight: 800,
                                }}
                              />
                            )}
                          </Stack>
                        </Stack>
                      )}
                  </Box>
                </Box>
                {canPlayPuzzle && (
                  <Tooltip title="用目前圖片玩拼圖">
                    <Button
                      onClick={(event) => {
                        event.stopPropagation();
                        setPuzzleOpen(true);
                      }}
                      startIcon={<ExtensionOutlinedIcon fontSize="small" />}
                      sx={{
                        backdropFilter: "blur(10px)",
                        bgcolor: alpha(tone.accentText, 0.18),
                        border: `1px solid ${alpha(tone.accentText, 0.72)}`,
                        borderRadius: 999,
                        bottom: { xs: 12, md: 18 },
                        boxShadow: "0 14px 36px rgba(0, 0, 0, 0.28)",
                        color: tone.accentText,
                        fontWeight: 900,
                        position: "absolute",
                        right: { xs: 12, md: 18 },
                        zIndex: 4,
                        "&:hover": {
                          bgcolor: alpha(tone.accentText, 0.28),
                          borderColor: tone.accentText,
                        },
                      }}
                      variant="outlined"
                    >
                      玩拼圖
                    </Button>
                  </Tooltip>
                )}
                {children && (
                  <Box
                    sx={{
                      bottom: { lg: 16 },
                      display: {
                        xs: childrenVisible ? "block" : "none",
                        lg: "block",
                      },
                      left: { lg: 16 },
                      mt: { xs: 1, lg: 0 },
                      maxWidth: { xs: "100%", lg: "65%" },
                      opacity: childrenVisible ? 1 : 0,
                      pointerEvents: childrenVisible ? "auto" : "none",
                      position: { xs: "static", lg: "absolute" },
                      transform: childrenVisible
                        ? "translateY(0)"
                        : "translateY(8px)",
                      transition:
                        "opacity 180ms ease, transform 180ms ease, visibility 180ms ease",
                      visibility: childrenVisible ? "visible" : "hidden",
                      zIndex: 2,
                    }}
                  >
                    {children}
                  </Box>
                )}
              </Box>
            </Box>
          )}

          {currentPhotoReady && currentDescription && (
            <Typography
              color="text.primary"
              sx={{
                bgcolor: "rgba(15, 23, 42, 0.04)",
                border: "1px solid rgba(15, 23, 42, 0.08)",
                borderRadius: 1.5,
                px: 1.5,
                py: 1,
                whiteSpace: "pre-wrap",
              }}
              variant="body2"
            >
              {currentDescription}
            </Typography>
          )}

          {currentPhotoReady && (
            <Typography
              color="text.secondary"
              sx={{ display: bare ? { xs: "none", md: "block" } : undefined }}
              textAlign="center"
              variant="body2"
            >
              點擊圖片可{expanded ? "縮回視窗內" : "放大檢視"}。
              {isCarousel && " 可使用鍵盤左右鍵或左右滑動切換圖片。"}
            </Typography>
          )}
        </Stack>
      </Paper>
      <Dialog
        fullScreen
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        PaperProps={{
          sx: {
            bgcolor: "#020617",
            color: "#f8fafc",
          },
        }}
      >
        <Box
          sx={{
            alignItems: "center",
            bgcolor: "rgba(2, 6, 23, 0.92)",
            borderBottom: "1px solid rgba(248,250,252,0.12)",
            display: "flex",
            gap: 1,
            justifyContent: "space-between",
            px: { xs: 1, md: 2 },
            py: 1,
          }}
        >
          <Stack direction="row" spacing={1}>
            {isCarousel && (
              <>
                <Tooltip title="上一張">
                  <span>
                    <IconButton
                      aria-label="上一張"
                      disabled={!canGoPrev}
                      onClick={() => goTo(currentIndex - 1)}
                      sx={{ color: "#f8fafc" }}
                    >
                      <ArrowBackIosNewIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tooltip title="下一張">
                  <span>
                    <IconButton
                      aria-label="下一張"
                      disabled={!canGoNext}
                      onClick={() => goTo(currentIndex + 1)}
                      sx={{ color: "#f8fafc" }}
                    >
                      <ArrowForwardIosIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
              </>
            )}
          </Stack>
          <Typography
            fontWeight={900}
            sx={{
              minWidth: 0,
              overflow: "hidden",
              textAlign: "center",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
            variant="body2"
          >
            {isCarousel
              ? `${title}（第 ${currentIndex + 1} / ${photos.length} 張）`
              : title}
          </Typography>
          <Tooltip title="關閉">
            <IconButton
              aria-label="關閉全圖"
              onClick={() => setDialogOpen(false)}
              sx={{ color: "#f8fafc" }}
            >
              <CloseIcon />
            </IconButton>
          </Tooltip>
        </Box>
        <Box
          sx={{
            height: "calc(100vh - 57px)",
            overflow: "auto",
            width: "100vw",
          }}
        >
          <Box
            component="img"
            src={currentPhoto.url}
            alt={`${title} ${currentIndex + 1}`}
            onError={handleRenderedImageError}
            sx={{
              display: "block",
              height: "auto",
              maxWidth: "none",
              width: "auto",
            }}
          />
        </Box>
      </Dialog>
      <ImagePuzzleDialog
        imageUrl={currentPhoto.url}
        onClose={() => setPuzzleOpen(false)}
        open={puzzleOpen}
        title={
          isCarousel
            ? `${title}（第 ${currentIndex + 1} / ${photos.length} 張）`
            : title
        }
      />
    </>
  );
}
