"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { motion } from "motion/react";
import type { PopupBannerSetting } from "@/lib/site-data";

export interface PopupBannerFlipbookProps {
  config: PopupBannerSetting;
  images: string[];
  allImagesFailed?: boolean;
  paused?: boolean;
  forceStacked?: boolean;
  animated?: boolean;
  onClose: () => void;
  onEnquiry: () => void;
  onImageClick?: (url: string, index: number) => void;
  onAllImagesFailed?: () => void;
}

export function PopupBannerFlipbook(props: PopupBannerFlipbookProps) {
  const validImages = React.useMemo(
    () => props.images.filter((u) => typeof u === "string" && u.trim().length > 0),
    [props.images],
  );

  return (
    <PopupBannerFlipbookInner
      key={validImages.join("|")}
      {...props}
      validImages={validImages}
    />
  );
}

function PopupBannerFlipbookInner({
  config,
  validImages,
  allImagesFailed = false,
  paused = false,
  forceStacked = false,
  animated = true,
  onClose,
  onEnquiry,
  onImageClick,
  onAllImagesFailed,
}: PopupBannerFlipbookProps & { validImages: string[] }) {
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
  const onAllFailedRef = useRef(onAllImagesFailed);

  useEffect(() => {
    onAllFailedRef.current = onAllImagesFailed;
  }, [onAllImagesFailed]);

  const count = validImages.length;
  const safeIndex = count > 0 ? Math.min(activeIndex, count - 1) : 0;
  const pageTurnAnimation = config.pageTurnAnimation !== false;
  const pageTurnEnabled = config.pageTurnEnabled !== false;
  const intervalMs = Math.max(1000, (Number(config.pageTurnIntervalSeconds) || 4) * 1000);
  const showZoomHint = config.showImageZoomOnClick !== false && !allImagesFailed;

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
    (targetIndex: number, direction?: 1 | -1) => {
      if (count <= 1) return;
      const normalized = ((targetIndex % count) + count) % count;
      if (normalized === safeIndex) return;

      const resolvedDir: 1 | -1 = direction ?? (normalized > safeIndex ? 1 : -1);

      if (flipTimeoutRef.current) {
        clearTimeout(flipTimeoutRef.current);
        flipTimeoutRef.current = null;
      }

      if (pageTurnAnimation) {
        setFlipState({
          fromIndex: safeIndex,
          toIndex: normalized,
          direction: resolvedDir,
          key: Date.now() + Math.random(),
        });
        setActiveIndex(normalized);
        flipTimeoutRef.current = setTimeout(() => {
          setFlipState(null);
          flipTimeoutRef.current = null;
        }, 780);
      } else {
        setFlipState(null);
        setActiveIndex(normalized);
      }
    },
    [count, safeIndex, pageTurnAnimation],
  );

  const isAutoTurning = count > 1 && pageTurnEnabled && !paused && !isHovered;

  useEffect(() => {
    if (!isAutoTurning) return;
    const timer = setInterval(() => {
      triggerTurn(safeIndex + 1, 1);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [isAutoTurning, intervalMs, safeIndex, triggerTurn]);

  const handleImgLoad = (idx: number, imgEl: HTMLImageElement) => {
    if (imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
      const ratio = imgEl.naturalWidth / imgEl.naturalHeight;
      setImageRatios((prev) => {
        if (prev[idx] && Math.abs(prev[idx] - ratio) < 0.01) return prev;
        return { ...prev, [idx]: ratio };
      });
    }
  };

  const handleImgError = (idx: number) => {
    setFailedIndices((prev) => ({ ...prev, [idx]: true }));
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

  const activeRatio = imageRatios[safeIndex] ?? imageRatios[0] ?? 1.55;
  const clampedRatio = Math.min(2.05, Math.max(0.65, activeRatio));

  const isFlipping = Boolean(flipState && pageTurnAnimation);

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

  const renderPageContent = (idx: number) => {
    const src = validImages[idx];
    const failed = failedIndices[idx];

    if (!src || failed) {
      return (
        <div className="relative w-full h-full flex flex-col items-center justify-center gap-2 text-center px-4 text-blue-200/70 bg-slate-950">
          <i className="bi bi-image text-3xl opacity-60" />
          <span className="text-xs font-medium">{config.title || "Announcement"}</span>
        </div>
      );
    }

    return (
      <div className="relative w-full h-full flex items-center justify-center overflow-hidden bg-slate-950">
        {/* Ambient blurred echo fills any aspect padding cleanly */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-30 saturate-125"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/30 via-slate-950/15 to-slate-950/45"
        />

        {/* Crisp full-visibility poster image */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={`${config.title || "Announcement"} - Page ${idx + 1}`}
          onLoad={(e) => handleImgLoad(idx, e.currentTarget)}
          onError={() => handleImgError(idx)}
          className="relative z-[1] w-full h-full object-contain"
        />

        {/* Realistic left-edge spine gutter shading */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-4 sm:w-7 z-10 bg-gradient-to-r from-black/50 via-black/15 to-transparent"
        />
      </div>
    );
  };

  const motionProps = animated
    ? {
        initial: { opacity: 0, scale: 0.96, y: 12 },
        animate: { opacity: 1, scale: 1, y: 0 },
        exit: { opacity: 0, scale: 0.96, y: 12 },
        transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] as const },
      }
    : {};

  const bookWidthStyle = forceStacked
    ? "min(100%, 340px)"
    : `min(100%, max(280px, calc(70dvh * ${clampedRatio.toFixed(3)})), 1040px)`;

  const progressPct = count > 1 ? (safeIndex / (count - 1)) * 100 : 100;

  return (
    <motion.div
      {...motionProps}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`relative z-10 w-full ${forceStacked ? "max-w-[420px]" : "max-w-[1280px]"} max-h-[94dvh] flex flex-col items-center justify-between gap-2.5 sm:gap-3.5 my-auto select-none`}
    >
      {/* Top Action Strip (Centered Title + Enquire, Right Close Symbol) */}
      <div className="w-full grid grid-cols-[2rem_1fr_2rem] sm:grid-cols-[2.25rem_1fr_2.25rem] items-center gap-2 px-1 sm:px-2 shrink-0">
        <div aria-hidden="true" />
        <div className="flex flex-wrap items-center justify-center gap-2 min-w-0">
          {config.title && (
            <span className="hidden sm:inline-flex items-center gap-2 rounded-full bg-slate-900/85 border border-white/15 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-lg truncate max-w-[340px]">
              <i className="bi bi-book-half text-amber-400" />
              <span className="truncate">{config.title}</span>
            </span>
          )}
          <button
            type="button"
            onClick={onEnquiry}
            className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs px-3.5 sm:px-4 py-1.5 sm:py-2 shadow-lg transition active:scale-95 cursor-pointer"
          >
            <i className="bi bi-pencil-square text-xs" />
            <span>{config.enquiryButtonText || "Enquire Now"}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="grid size-8 sm:size-9 place-items-center rounded-full bg-white/95 hover:bg-white text-slate-900 shadow-xl border border-slate-200 transition hover:scale-105 active:scale-95 cursor-pointer shrink-0 justify-self-end"
          title="Close"
        >
          <i className="bi bi-x-lg text-xs sm:text-sm" />
        </button>
      </div>

      {/* Center Row: Pinned Left/Right Controls + White-Framed Book */}
      <div
        className={`relative w-full flex items-center justify-center min-h-0 ${
          count > 1 ? "px-9 sm:px-14" : "px-1 sm:px-4"
        }`}
      >
        {count > 1 && (
          <button
            type="button"
            onClick={() => triggerTurn(safeIndex - 1, -1)}
            aria-label="Previous Page"
            className="absolute left-0 sm:left-1 top-1/2 -translate-y-1/2 z-40 grid size-8 sm:size-10 place-items-center rounded-full bg-slate-900/85 hover:bg-slate-800 text-white border border-white/25 shadow-xl backdrop-blur-md transition hover:scale-105 active:scale-95 cursor-pointer"
            title="Previous Page"
          >
            <i className="bi bi-chevron-left text-xs sm:text-sm" />
          </button>
        )}

        {/* Crisp White Magazine Frame */}
        <div
          className="relative bg-white p-1 sm:p-1.5 rounded-md sm:rounded-lg shadow-[0_25px_70px_rgba(0,0,0,0.8)] border border-white/90 shrink-0"
          style={{ width: bookWidthStyle }}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {/* Book 3D Stage */}
          <div
            className="relative w-full bg-slate-950 rounded-xs overflow-hidden"
            style={{
              aspectRatio: clampedRatio.toFixed(3),
              maxHeight: forceStacked ? "52dvh" : "70dvh",
              perspective: "1800px",
            }}
          >
            {/* Stationary Page Base */}
            <div className="relative w-full h-full">
              {renderPageContent(baseIndex)}

              {isFlipping && flipState && (
                <motion.div
                  key={`flipbook-reveal-${flipState.key}`}
                  initial={{ opacity: flipState.direction === 1 ? 0.55 : 0 }}
                  animate={{ opacity: flipState.direction === 1 ? 0 : 0.45 }}
                  transition={{ duration: 0.68, ease: [0.645, 0.045, 0.355, 1] }}
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/80 via-slate-950/35 to-transparent"
                />
              )}
            </div>

            {/* Simple Left-Spine 3D Turning Page Leaf */}
            {isFlipping && flipState && leafIndex !== null && (
              <motion.div
                key={`flipbook-leaf-${flipState.key}`}
                initial={
                  flipState.direction === 1
                    ? { rotateY: 0, opacity: 1 }
                    : { rotateY: -94, opacity: 0.25 }
                }
                animate={
                  flipState.direction === 1
                    ? { rotateY: -95, opacity: [1, 1, 0.9, 0] }
                    : { rotateY: 0, opacity: [0.25, 0.95, 1, 1] }
                }
                transition={{
                  duration: 0.72,
                  ease: [0.645, 0.045, 0.355, 1],
                }}
                style={{
                  transformOrigin: "left center",
                  transformStyle: "preserve-3d",
                  backfaceVisibility: "hidden",
                }}
                className="pointer-events-none absolute inset-0 z-20 bg-slate-950 shadow-[12px_0_32px_rgba(0,0,0,0.65)]"
              >
                {renderPageContent(leafIndex)}

                <motion.div
                  initial={{ opacity: flipState.direction === 1 ? 0.08 : 0.6 }}
                  animate={{ opacity: flipState.direction === 1 ? 0.65 : 0.04 }}
                  transition={{ duration: 0.72, ease: [0.645, 0.045, 0.355, 1] }}
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/55 via-white/15 to-black/25"
                />
              </motion.div>
            )}

            {/* Left-Edge Turning Spine Line */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-[2px] z-30 bg-white/45 shadow-[0_0_10px_rgba(0,0,0,0.85)]"
            />

            {/* Clickable Zoom Hint Button */}
            {showZoomHint && count > 0 && validImages[safeIndex] && (
              <button
                type="button"
                onClick={() => onImageClick?.(validImages[safeIndex], safeIndex)}
                aria-label="View Full Size Poster"
                title="View Full Size"
                className="absolute top-2.5 left-2.5 z-30 size-7 sm:size-8 rounded-full bg-slate-950/70 hover:bg-slate-900 text-white border border-white/25 backdrop-blur-md flex items-center justify-center transition opacity-75 hover:opacity-100 cursor-pointer shadow-lg"
              >
                <i className="bi bi-arrows-fullscreen text-[11px]" />
              </button>
            )}

          </div>
        </div>

        {count > 1 && (
          <button
            type="button"
            onClick={() => triggerTurn(safeIndex + 1, 1)}
            aria-label="Next Page"
            className="absolute right-0 sm:right-1 top-1/2 -translate-y-1/2 z-40 grid size-8 sm:size-10 place-items-center rounded-full bg-slate-900/85 hover:bg-slate-800 text-white border border-white/25 shadow-xl backdrop-blur-md transition hover:scale-105 active:scale-95 cursor-pointer"
            title="Next Page"
          >
            <i className="bi bi-chevron-right text-xs sm:text-sm" />
          </button>
        )}
      </div>

      {/* Bottom Flipbook Navigation & Golden Scrubber Bar */}
      {count > 1 && (
        <div className="w-full max-w-[1040px] flex items-center gap-2 sm:gap-3 rounded-full bg-slate-900/90 border border-white/15 px-2.5 sm:px-4 py-1.5 sm:py-2 shadow-2xl backdrop-blur-md shrink-0">
          <button
            type="button"
            disabled={safeIndex === 0}
            onClick={() => triggerTurn(0, -1)}
            aria-label="First Page"
            title="First Page"
            className="grid size-7 sm:size-8 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20 text-white disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
          >
            <i className="bi bi-chevron-double-left text-xs" />
          </button>
          <button
            type="button"
            onClick={() => triggerTurn(safeIndex - 1, -1)}
            aria-label="Previous Page"
            title="Previous Page"
            className="grid size-7 sm:size-8 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
          >
            <i className="bi bi-chevron-left text-xs" />
          </button>

          <span className="text-[11px] sm:text-xs font-extrabold text-slate-200 whitespace-nowrap tabular-nums px-1">
            Page <span className="text-white">{safeIndex + 1}</span> / {count}
          </span>

          {/* Golden Scrubber Bar */}
          <div className="relative flex-1 flex items-center h-6">
            <div className="w-full h-1.5 rounded-full bg-slate-700/80 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={count - 1}
              value={safeIndex}
              onChange={(e) => {
                const nextIdx = Number(e.target.value);
                triggerTurn(nextIdx, nextIdx >= safeIndex ? 1 : -1);
              }}
              aria-label="Flipbook Page Scrubber"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 size-3.5 sm:size-4 rounded-full bg-amber-400 border-2 border-white shadow-[0_0_10px_rgba(251,191,36,0.9)] transition-all duration-300"
              style={{ left: `${progressPct}%` }}
            />
          </div>

          <button
            type="button"
            onClick={() => triggerTurn(safeIndex + 1, 1)}
            aria-label="Next Page"
            title="Next Page"
            className="grid size-7 sm:size-8 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
          >
            <i className="bi bi-chevron-right text-xs" />
          </button>
          <button
            type="button"
            disabled={safeIndex === count - 1}
            onClick={() => triggerTurn(count - 1, 1)}
            aria-label="Last Page"
            title="Last Page"
            className="grid size-7 sm:size-8 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20 text-white disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
          >
            <i className="bi bi-chevron-double-right text-xs" />
          </button>
        </div>
      )}
    </motion.div>
  );
}
