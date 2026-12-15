"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { motion } from "motion/react";

export interface PopupBannerPosterStageProps {
  images: string[];
  title?: string;
  pageTurnEnabled?: boolean;
  pageTurnIntervalSeconds?: number;
  pageTurnAnimation?: boolean;
  showZoomHint?: boolean;
  paused?: boolean;
  imgClassName?: string;
  imgStyle?: React.CSSProperties;
  accentTheme?: "blue" | "gold" | "classic";
  onActiveImageChange?: (url: string, index: number) => void;
  onAspectRatioChange?: (ratio: number, index: number) => void;
  onImageClick?: (url: string, index: number) => void;
  onAllImagesFailed?: () => void;
}

export function PopupBannerPosterStage(props: PopupBannerPosterStageProps) {
  const validImages = React.useMemo(
    () => props.images.filter((u) => typeof u === "string" && u.trim().length > 0),
    [props.images],
  );
  return (
    <PopupBannerPosterStageInner
      key={validImages.join("|")}
      {...props}
      validImages={validImages}
    />
  );
}

function PopupBannerPosterStageInner({
  validImages,
  title = "Announcement",
  pageTurnEnabled = true,
  pageTurnIntervalSeconds = 4,
  pageTurnAnimation = true,
  showZoomHint = false,
  paused = false,
  imgClassName = "w-full h-full object-contain",
  imgStyle,
  accentTheme = "blue",
  onActiveImageChange,
  onAspectRatioChange,
  onImageClick,
  onAllImagesFailed,
}: PopupBannerPosterStageProps & { validImages: string[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [flipState, setFlipState] = useState<{
    fromIndex: number;
    toIndex: number;
    direction: 1 | -1;
    key: number;
  } | null>(null);
  const [failedIndices, setFailedIndices] = useState<Record<number, boolean>>({});
  const [imageRatios, setImageRatios] = useState<Record<number, number>>({});
  const [isHovered, setIsHovered] = useState(false);
  const flipTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  const count = validImages.length;
  const safeIndex = count > 0 ? Math.min(activeIndex, count - 1) : 0;

  const onActiveChangeRef = useRef(onActiveImageChange);
  const onRatioChangeRef = useRef(onAspectRatioChange);
  const onAllFailedRef = useRef(onAllImagesFailed);
  useEffect(() => {
    onActiveChangeRef.current = onActiveImageChange;
  }, [onActiveImageChange]);
  useEffect(() => {
    onRatioChangeRef.current = onAspectRatioChange;
  }, [onAspectRatioChange]);
  useEffect(() => {
    onAllFailedRef.current = onAllImagesFailed;
  }, [onAllImagesFailed]);

  // Notify parent when active image or known ratio changes
  useEffect(() => {
    if (count > 0 && validImages[safeIndex]) {
      onActiveChangeRef.current?.(validImages[safeIndex], safeIndex);
      const ratio = imageRatios[safeIndex];
      if (ratio) {
        onRatioChangeRef.current?.(ratio, safeIndex);
      }
    }
  }, [safeIndex, count, validImages, imageRatios]);

  // Report if every image failed to load
  useEffect(() => {
    if (count > 0 && Object.keys(failedIndices).length >= count) {
      const allFailed = validImages.every((_, idx) => failedIndices[idx]);
      if (allFailed) {
        onAllFailedRef.current?.();
      }
    }
  }, [failedIndices, count, validImages]);

  useEffect(() => {
    return () => {
      if (flipTimeoutRef.current) clearTimeout(flipTimeoutRef.current);
    };
  }, []);

  const triggerTurn = useCallback(
    (targetIndex: number, direction: 1 | -1) => {
      if (count <= 1) return;
      const normalized = ((targetIndex % count) + count) % count;
      if (normalized === safeIndex) return;

      if (flipTimeoutRef.current) {
        clearTimeout(flipTimeoutRef.current);
        flipTimeoutRef.current = null;
      }

      if (pageTurnAnimation) {
        setFlipState({
          fromIndex: safeIndex,
          toIndex: normalized,
          direction,
          key: Date.now() + Math.random(),
        });
        setActiveIndex(normalized);
        flipTimeoutRef.current = setTimeout(() => {
          setFlipState(null);
          flipTimeoutRef.current = null;
        }, 720);
      } else {
        setFlipState(null);
        setActiveIndex(normalized);
      }
    },
    [count, safeIndex, pageTurnAnimation],
  );

  const handleNext = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      triggerTurn(safeIndex + 1, 1);
    },
    [safeIndex, triggerTurn],
  );

  const handlePrev = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      triggerTurn(safeIndex - 1, -1);
    },
    [safeIndex, triggerTurn],
  );

  // Auto page turn timer
  const intervalMs = Math.max(1000, (Number(pageTurnIntervalSeconds) || 4) * 1000);
  const isAutoTurning = count > 1 && pageTurnEnabled && !paused && !isHovered;

  useEffect(() => {
    if (!isAutoTurning) return;
    const timer = setInterval(() => {
      triggerTurn(safeIndex + 1, 1);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [isAutoTurning, intervalMs, safeIndex, triggerTurn]);

  const handleImgError = (idx: number) => {
    setFailedIndices((prev) => ({ ...prev, [idx]: true }));
  };

  const handleImgLoad = (idx: number, imgEl: HTMLImageElement) => {
    if (imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
      const ratio = imgEl.naturalWidth / imgEl.naturalHeight;
      setImageRatios((prev) => {
        if (prev[idx] && Math.abs(prev[idx] - ratio) < 0.01) return prev;
        return { ...prev, [idx]: ratio };
      });
      if (idx === safeIndex) {
        onRatioChangeRef.current?.(ratio, idx);
      }
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (count <= 1) return;
    const touch = e.touches[0];
    if (!touch) return;
    touchStartXRef.current = touch.clientX;
    touchStartYRef.current = touch.clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (count <= 1 || touchStartXRef.current === null || touchStartYRef.current === null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartXRef.current;
    const dy = touch.clientY - touchStartYRef.current;
    touchStartXRef.current = null;
    touchStartYRef.current = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) {
        triggerTurn(safeIndex + 1, 1);
      } else {
        triggerTurn(safeIndex - 1, -1);
      }
    }
  };

  if (count === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 text-center px-4 text-blue-200/70 w-full h-full">
        <i className="bi bi-image text-3xl opacity-60" />
        <span className="text-xs font-medium">{title || "Announcement"}</span>
      </div>
    );
  }

  const isFlipping = Boolean(flipState && pageTurnAnimation);

  // Determine which image is on the base vs the flipping leaf
  const baseIndex =
    isFlipping && flipState
      ? flipState.direction === 1
        ? flipState.toIndex
        : flipState.fromIndex
      : safeIndex;

  const leafIndex =
    isFlipping && flipState
      ? flipState.direction === 1
        ? flipState.fromIndex
        : flipState.toIndex
      : null;

  const accentDotClass =
    accentTheme === "gold"
      ? "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]"
      : "bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.8)]";

  const accentBarClass =
    accentTheme === "gold"
      ? "from-amber-400 via-yellow-300 to-amber-500"
      : "from-blue-400 via-sky-300 to-indigo-400";

  const renderSlideContent = (idx: number, clickable: boolean) => {
    const src = validImages[idx];
    const failed = failedIndices[idx];
    if (!src || failed) {
      return (
        <div className="flex flex-col items-center justify-center gap-2 text-center px-4 text-blue-200/70 w-full h-full">
          <i className="bi bi-image text-3xl opacity-60" />
          <span className="text-xs font-medium">{title || "Announcement"}</span>
        </div>
      );
    }

    return (
      <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
        {/* Soft ambient blurred echo fills mismatched aspect borders cleanly */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-35 saturate-125"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/35 via-slate-950/20 to-slate-950/55"
        />

        {/* Crisp full-visibility foreground image */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={`${title || "Announcement"} - Page ${idx + 1}`}
          onLoad={(e) => handleImgLoad(idx, e.currentTarget)}
          onError={() => handleImgError(idx)}
          className={`relative z-[1] max-w-full max-h-full ${imgClassName} ${clickable && showZoomHint ? "cursor-zoom-in" : ""}`}
          style={imgStyle}
          onClick={
            clickable && onImageClick
              ? () => onImageClick(src, idx)
              : undefined
          }
        />

        {clickable && showZoomHint && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onImageClick?.(src, idx);
            }}
            aria-label="Zoom Poster Image"
            title="View Full Size"
            className="absolute top-2.5 left-2.5 z-20 size-7 sm:size-8 rounded-full bg-slate-950/65 hover:bg-slate-900/90 text-white/90 hover:text-white border border-white/20 backdrop-blur-md flex items-center justify-center transition opacity-75 hover:opacity-100 cursor-pointer shadow-md"
          >
            <i className="bi bi-arrows-fullscreen text-[11px]" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div
      className="relative w-full h-full min-h-0 flex items-center justify-center overflow-hidden select-none"
      style={{ perspective: "1500px" }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Subtle Book Spine Groove when multiple pages & 3D page turn active */}
      {count > 1 && pageTurnAnimation && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-3 z-20 bg-gradient-to-r from-black/45 via-black/15 to-transparent"
        />
      )}

      {/* Base Layer (Incoming page when flipping forward, or current stationary page) */}
      <div className="relative w-full h-full flex items-center justify-center">
        {renderSlideContent(baseIndex, !isFlipping)}

        {/* Reveal shadow on base layer as page lifts away */}
        {isFlipping && flipState && (
          <motion.div
            key={`reveal-shadow-${flipState.key}`}
            initial={{ opacity: flipState.direction === 1 ? 0.55 : 0 }}
            animate={{ opacity: flipState.direction === 1 ? 0 : 0.45 }}
            transition={{ duration: 0.65, ease: [0.645, 0.045, 0.355, 1] }}
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/80 via-slate-950/35 to-transparent"
          />
        )}
      </div>

      {/* 3D Turning Page Leaf */}
      {isFlipping && flipState && leafIndex !== null && (
        <motion.div
          key={`leaf-${flipState.key}`}
          initial={
            flipState.direction === 1
              ? { rotateY: 0, opacity: 1 }
              : { rotateY: -92, opacity: 0.25 }
          }
          animate={
            flipState.direction === 1
              ? { rotateY: -94, opacity: [1, 1, 0.92, 0] }
              : { rotateY: 0, opacity: [0.25, 0.95, 1, 1] }
          }
          transition={{
            duration: 0.68,
            ease: [0.645, 0.045, 0.355, 1],
          }}
          style={{
            transformOrigin: "left center",
            transformStyle: "preserve-3d",
            backfaceVisibility: "hidden",
          }}
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-slate-950 shadow-[12px_0_32px_rgba(0,0,0,0.65)]"
        >
          {renderSlideContent(leafIndex, false)}

          {/* Glossy Paper Highlight & Spine Crease during Page Turn */}
          <motion.div
            initial={{
              opacity: flipState.direction === 1 ? 0.1 : 0.65,
            }}
            animate={{
              opacity: flipState.direction === 1 ? 0.7 : 0.05,
            }}
            transition={{ duration: 0.68, ease: [0.645, 0.045, 0.355, 1] }}
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/55 via-white/15 to-black/30"
          />
        </motion.div>
      )}

      {/* Multi-page Controls & Indicator */}
      {count > 1 && (
        <>
          {/* Left / Right Navigation Arrows */}
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous Banner Page"
            className="absolute left-1.5 sm:left-2.5 top-1/2 -translate-y-1/2 z-30 size-7 sm:size-9 rounded-full bg-slate-950/75 hover:bg-slate-900 text-white border border-white/25 backdrop-blur-md flex items-center justify-center transition-all shadow-lg opacity-85 hover:opacity-100 hover:scale-105 active:scale-95 cursor-pointer"
            title="Previous Page"
          >
            <i className="bi bi-chevron-left text-xs sm:text-sm" />
          </button>

          <button
            type="button"
            onClick={handleNext}
            aria-label="Next Banner Page"
            className="absolute right-1.5 sm:right-2.5 top-1/2 -translate-y-1/2 z-30 size-7 sm:size-9 rounded-full bg-slate-950/75 hover:bg-slate-900 text-white border border-white/25 backdrop-blur-md flex items-center justify-center transition-all shadow-lg opacity-85 hover:opacity-100 hover:scale-105 active:scale-95 cursor-pointer"
            title="Next Page"
          >
            <i className="bi bi-chevron-right text-xs sm:text-sm" />
          </button>

          {/* Bottom Page Pill Bar (Dots + Page Counter) */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-2 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 sm:gap-2 rounded-full bg-slate-950/80 border border-white/20 backdrop-blur-md px-2.5 py-1 sm:px-3 sm:py-1.5 shadow-xl max-w-[90%]"
          >
            <span className="text-[10px] font-extrabold text-white/90 tracking-wide pr-1 border-r border-white/15 tabular-nums">
              {safeIndex + 1} / {count}
            </span>

            <div className="flex items-center gap-1.5">
              {validImages.map((_, idx) => {
                const isActive = idx === safeIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerTurn(idx, idx >= safeIndex ? 1 : -1);
                    }}
                    aria-label={`Go to page ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      isActive
                        ? `w-5 ${accentDotClass}`
                        : "w-1.5 bg-white/35 hover:bg-white/65"
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Subtle Auto-Turn Progress Bar at Very Bottom */}
          {isAutoTurning && (
            <motion.div
              key={`progress-${safeIndex}-${intervalMs}`}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: intervalMs / 1000, ease: "linear" }}
              style={{ transformOrigin: "left center" }}
              className={`pointer-events-none absolute bottom-0 left-0 right-0 h-[3px] z-30 bg-gradient-to-r ${accentBarClass} opacity-90`}
            />
          )}
        </>
      )}
    </div>
  );
}
