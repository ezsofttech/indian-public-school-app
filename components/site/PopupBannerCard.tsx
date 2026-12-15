"use client";

import React, { useState, useMemo } from "react";
import { motion } from "motion/react";
import { AdmissionEnquiryForm } from "@/components/site/AdmissionEnquiryForm";
import { PopupBannerPosterStage } from "@/components/site/PopupBannerPosterStage";
import { PopupBannerFlipbook } from "@/components/site/PopupBannerFlipbook";
import type { PopupBannerSetting } from "@/lib/site-data";

export interface PopupBannerCardProps {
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

function parseExplicitAspectRatio(aspectRatio?: string): number | null {
  switch (aspectRatio) {
    case "16/9":
      return 16 / 9;
    case "16/10":
      return 16 / 10;
    case "4/3":
      return 4 / 3;
    case "1/1":
      return 1;
    case "3/2":
      return 3 / 2;
    case "2/1":
      return 2;
    default:
      return null;
  }
}

function getMaxModalWidthPx(config: PopupBannerSetting): number {
  if (config.modalWidth === "custom" && config.imageWidth && config.imageWidth > 0) {
    return Math.min(1200, Math.max(320, config.imageWidth));
  }
  switch (config.modalWidth) {
    case "sm":
      return 480;
    case "md":
      return 640;
    case "lg":
      return 880;
    case "xl":
      return 1040;
    case "full":
      return 1200;
    default:
      return config.imageWidth && config.imageWidth > 0
        ? Math.min(1200, Math.max(360, config.imageWidth))
        : 880;
  }
}

export function PopupBannerCard({
  config,
  images,
  allImagesFailed = false,
  paused = false,
  forceStacked = false,
  animated = true,
  onClose,
  onEnquiry,
  onImageClick,
  onAllImagesFailed,
}: PopupBannerCardProps) {
  const [activeAspectRatio, setActiveAspectRatio] = useState<number | null>(null);

  const bannerStyle = config.bannerStyle || "concept1";
  const borderRadius = Math.min(Number(config.imageBorderRadius) || 24, 36);
  const showZoomHint = config.showImageZoomOnClick !== false && !allImagesFailed;

  const isLandscape = activeAspectRatio !== null && activeAspectRatio >= 1.25;
  const mobilePosterHeightClass = isLandscape
    ? "h-[clamp(185px,33dvh,270px)]"
    : "h-[clamp(235px,44dvh,390px)]";

  const clampedNaturalRatio = useMemo(() => {
    const explicit = parseExplicitAspectRatio(config.aspectRatio);
    if (explicit) return explicit;
    if (activeAspectRatio && Number.isFinite(activeAspectRatio) && activeAspectRatio > 0) {
      return Math.min(2.1, Math.max(0.55, activeAspectRatio));
    }
    return 1.45;
  }, [config.aspectRatio, activeAspectRatio]);

  const maxClassicWidth = getMaxModalWidthPx(config);

  const renderPoster = (
    imgClassName: string,
    extraStyle?: React.CSSProperties,
    accentTheme: "blue" | "gold" | "classic" = "blue",
  ) => (
    <PopupBannerPosterStage
      images={images}
      title={config.title || "Announcement"}
      pageTurnEnabled={config.pageTurnEnabled !== false}
      pageTurnIntervalSeconds={config.pageTurnIntervalSeconds ?? 4}
      pageTurnAnimation={config.pageTurnAnimation !== false}
      showZoomHint={showZoomHint}
      paused={paused}
      imgClassName={imgClassName}
      imgStyle={extraStyle}
      accentTheme={accentTheme}
      onAspectRatioChange={(ratio) => setActiveAspectRatio(ratio)}
      onImageClick={onImageClick}
      onAllImagesFailed={onAllImagesFailed}
    />
  );

  const motionProps = animated
    ? {
        initial: { opacity: 0, scale: 0.94, y: 16 },
        animate: { opacity: 1, scale: 1, y: 0 },
        exit: { opacity: 0, scale: 0.94, y: 16 },
        transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] as const },
      }
    : {};

  const splitRowClass = forceStacked ? "flex-col" : "flex-col md:flex-row";
  const splitHalfColClass = forceStacked ? "w-full" : "w-full md:w-1/2";
  const splitOverflowClass = forceStacked ? "overflow-y-auto" : "overflow-y-auto md:overflow-hidden";

  const getSplitPosterBoxClass = (extraHeightDesktop = "md:h-full") =>
    forceStacked
      ? `w-full ${mobilePosterHeightClass} shrink-0`
      : `w-full md:w-1/2 ${mobilePosterHeightClass} ${extraHeightDesktop} md:min-h-[340px] shrink-0`;

  /* CONCEPT 5: Center-Spine Open Book Flipbook */
  if (bannerStyle === "flipbook") {
    return (
      <PopupBannerFlipbook
        config={config}
        images={images}
        allImagesFailed={allImagesFailed}
        paused={paused}
        forceStacked={forceStacked}
        animated={animated}
        onClose={onClose}
        onEnquiry={onEnquiry}
        onImageClick={onImageClick}
        onAllImagesFailed={onAllImagesFailed}
      />
    );
  }

  /* CONCEPT 1: Neon Glassmorphic Card */
  if (bannerStyle === "concept1") {
    return (
      <motion.div
        {...motionProps}
        className={`relative z-10 w-[min(94vw,1020px)] max-h-[90dvh] ${forceStacked ? "max-w-[420px]" : "md:h-[min(82dvh,640px)]"} bg-[#070e24]/95 text-white p-3.5 sm:p-6 md:p-7 border-2 border-blue-400/80 shadow-[0_0_45px_rgba(59,130,246,0.5),inset_0_0_20px_rgba(59,130,246,0.25)] backdrop-blur-xl my-auto flex ${splitRowClass} items-stretch gap-3.5 sm:gap-6 ${splitOverflowClass} group`}
        style={{ borderRadius: `${borderRadius}px` }}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 sm:top-4 sm:right-4 z-30 size-8 sm:size-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition border border-white/20 cursor-pointer shadow-lg"
          title={config.closeButtonText || "Close"}
        >
          <i className="bi bi-x-lg text-xs" />
        </button>

        {images.length > 0 && (
          <div className={`${getSplitPosterBoxClass()} rounded-xl sm:rounded-2xl overflow-hidden bg-slate-950 border border-blue-400/30 flex items-center justify-center p-1.5 sm:p-2 shadow-inner`}>
            {renderPoster("w-full h-full object-contain", undefined, "blue")}
          </div>
        )}

        <div className={`${splitHalfColClass} flex flex-col justify-center space-y-2.5 sm:space-y-4 px-1 py-1 ${forceStacked ? "" : "md:py-2 md:overflow-y-auto min-h-0"} shrink-0 md:shrink`}>
          <div className="flex items-center gap-2 pr-8">
            <span className="text-[10px] sm:text-xs font-black uppercase tracking-[0.25em] text-blue-400">ENQUIRY</span>
            <span className="h-px bg-blue-500/50 flex-1" />
          </div>

          <h2 className="text-lg sm:text-2xl md:text-3xl font-black text-white leading-tight font-[var(--font-display)]">
            {config.title || "Enquiry"}
          </h2>

          <div className="w-12 sm:w-14 h-1.5 bg-amber-400 rounded-full" />

          <p className="text-xs sm:text-sm text-blue-200/90 font-medium leading-relaxed">
            {config.subtitle || "Indian Public School, Sambalpur — Empowering young minds with academic excellence & holistic growth."}
          </p>

          <div className="pt-1 sm:pt-3">
            <button
              type="button"
              onClick={onEnquiry}
              className="w-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm px-5 py-2.5 sm:py-3 rounded-full flex items-center justify-center gap-2 shadow-xl hover:scale-[1.02] active:scale-95 transition-all cursor-pointer"
            >
              <i className="bi bi-pencil-square text-sm" />
              <span>{config.enquiryButtonText || "Enquire Now"}</span>
              <i className="bi bi-chevron-right text-xs" />
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  /* CONCEPT 2: Dark Navy Side-by-Side */
  if (bannerStyle === "concept2") {
    return (
      <motion.div
        {...motionProps}
        className={`relative z-10 w-[min(94vw,1040px)] max-h-[90dvh] ${forceStacked ? "max-w-[420px]" : "md:h-[min(86dvh,700px)]"} bg-[#051326] text-white border border-blue-400/30 shadow-2xl my-auto flex ${splitRowClass} items-stretch ${splitOverflowClass} group`}
        style={{ borderRadius: `${borderRadius}px` }}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 sm:top-4 sm:right-4 z-30 size-8 sm:size-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition border border-white/20 cursor-pointer shadow-lg"
          title={config.closeButtonText || "Close"}
        >
          <i className="bi bi-x-lg text-xs" />
        </button>

        {images.length > 0 && (
          <div className={`${getSplitPosterBoxClass()} bg-slate-950 flex items-center justify-center p-2 sm:p-3 border-b ${forceStacked ? "" : "md:border-b-0 md:border-r"} border-blue-900/50`}>
            {renderPoster("w-full h-full object-contain", undefined, "blue")}
          </div>
        )}

        <div className={`${splitHalfColClass} p-4 sm:p-6 md:p-7 bg-[#07162c] flex flex-col justify-start ${forceStacked ? "" : "md:justify-center"} items-center text-center space-y-3.5 overflow-y-auto flex-1 min-h-0`}>
          <div className="space-y-1 max-w-sm sm:max-w-md mx-auto pr-4">
            <h2 className="text-lg sm:text-2xl md:text-3xl font-black text-white leading-tight font-[var(--font-display)]">
              {config.title || "Enquiry"}
            </h2>
            <div className="w-12 h-1 bg-blue-500/80 rounded-full mx-auto my-1" />
            {config.subtitle && (
              <p className="text-xs sm:text-sm text-blue-200/90 font-medium">
                {config.subtitle}
              </p>
            )}
          </div>

          <div className="w-full max-w-sm sm:max-w-md mx-auto text-left space-y-2.5 [&_form>div:first-child]:grid-cols-1 [&_form>div:first-child]:gap-3 [&_label]:text-blue-100 [&_label]:font-bold [&_label]:text-xs [&_input]:bg-white [&_input]:border-slate-300 [&_input]:text-slate-900 [&_input]:placeholder:text-slate-400 [&_input]:rounded-lg [&_input]:font-medium [&_input]:h-10 [&_textarea]:bg-white [&_textarea]:border-slate-300 [&_textarea]:text-slate-900 [&_textarea]:rounded-lg [&_button[role=combobox]]:bg-white [&_button[role=combobox]]:text-slate-900 [&_button[role=combobox]]:h-10 [&_button[role=combobox]]:rounded-lg">
            <AdmissionEnquiryForm onClose={onClose} />
            <p className="text-[11px] text-blue-200/70 text-center pt-1 font-medium">
              * Privacy: We respect your details & data privacy.
            </p>
          </div>
        </div>
      </motion.div>
    );
  }

  /* CONCEPT 3: Split Poster + Quick Form Mode */
  if (bannerStyle === "concept3") {
    return (
      <motion.div
        {...motionProps}
        className={`relative z-10 w-[min(94vw,1040px)] max-h-[90dvh] ${forceStacked ? "max-w-[420px]" : "md:h-[min(86dvh,700px)]"} bg-[#06142a] text-white border border-blue-400/40 shadow-2xl ${splitOverflowClass} my-auto flex ${splitRowClass} items-stretch group`}
        style={{ borderRadius: `${borderRadius}px` }}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 sm:top-4 sm:right-4 z-30 size-8 sm:size-9 rounded-full bg-slate-900/90 hover:bg-slate-800 text-white flex items-center justify-center transition border border-white/20 cursor-pointer shadow-xl"
          title="Close Pop-Up"
        >
          <i className="bi bi-x-lg text-xs" />
        </button>

        {images.length > 0 && (
          <div className={`${getSplitPosterBoxClass()} bg-slate-950 flex items-center justify-center p-2 relative overflow-hidden border-b ${forceStacked ? "" : "md:border-b-0 md:border-r"} border-blue-900/50`}>
            {renderPoster("w-full h-full object-contain", undefined, "blue")}
          </div>
        )}

        <div className={`${splitHalfColClass} p-4 sm:p-6 md:p-7 bg-[#091b38] flex flex-col justify-start ${forceStacked ? "" : "md:justify-center"} overflow-y-auto flex-1 min-h-0 pb-6`}>
          <div className="mb-3 space-y-1 pr-8">
            <h2 className="text-lg sm:text-xl md:text-2xl font-black text-white leading-tight font-[var(--font-display)]">
              {config.title || "Enquiry"}
            </h2>
            {config.subtitle && (
              <p className="text-[11px] sm:text-xs text-blue-200/90 font-medium">
                {config.subtitle}
              </p>
            )}
          </div>

          <div className="bg-[#0b1b36] p-3.5 sm:p-5 rounded-2xl border border-blue-400/30 shadow-2xl text-white space-y-2.5 sm:space-y-3 [&_label]:text-amber-300 [&_label]:font-extrabold [&_label]:text-xs [&_label]:tracking-wide [&_input]:bg-[#040b1a] [&_input]:border-blue-400/40 [&_input]:text-white [&_input]:placeholder:text-blue-300/40 [&_input]:rounded-xl [&_input]:focus:border-amber-400 [&_input]:focus:ring-2 [&_input]:focus:ring-amber-400/20 [&_textarea]:bg-[#040b1a] [&_textarea]:border-blue-400/40 [&_textarea]:text-white [&_textarea]:placeholder:text-blue-300/40 [&_textarea]:rounded-xl [&_button[role=combobox]]:bg-[#040b1a] [&_button[role=combobox]]:border-blue-400/40 [&_button[role=combobox]]:text-white [&_button[type=submit]]:bg-gradient-to-r [&_button[type=submit]]:from-amber-400 [&_button[type=submit]]:via-yellow-400 [&_button[type=submit]]:to-amber-500 [&_button[type=submit]]:text-slate-950 [&_button[type=submit]]:font-black [&_button[type=submit]]:shadow-lg [&_button[type=submit]]:shadow-amber-500/25 [&_button[type=submit]]:border-0 [&_button[type=submit]]:rounded-xl">
            <AdmissionEnquiryForm onSuccess={onClose} onClose={onClose} />
          </div>
        </div>
      </motion.div>
    );
  }

  /* CONCEPT 4: Ultra Luxury Golden Showcase */
  if (bannerStyle === "concept4") {
    return (
      <motion.div
        {...motionProps}
        className={`relative z-10 w-[min(94vw,1020px)] max-h-[90dvh] ${forceStacked ? "max-w-[420px]" : "md:h-[min(82dvh,640px)]"} bg-gradient-to-br from-[#060c22] via-[#091536] to-[#040817] text-white p-3.5 sm:p-6 md:p-8 border-2 border-amber-400/80 shadow-[0_0_55px_rgba(251,191,36,0.4)] backdrop-blur-2xl my-auto flex ${splitRowClass} items-stretch gap-3.5 sm:gap-7 ${splitOverflowClass} group`}
        style={{ borderRadius: `${Math.min(Number(config.imageBorderRadius) || 32, 36)}px` }}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 sm:top-4 sm:right-4 z-30 size-8 sm:size-10 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/80 hover:bg-amber-400 hover:text-slate-950 flex items-center justify-center transition-all cursor-pointer shadow-xl"
          title="Close"
        >
          <i className="bi bi-x-lg text-xs sm:text-sm" />
        </button>

        {images.length > 0 && (
          <div className={`${getSplitPosterBoxClass()} rounded-xl sm:rounded-2xl border-2 border-amber-400/40 bg-slate-950 overflow-hidden flex items-center justify-center p-1.5 sm:p-2 shadow-2xl`}>
            {renderPoster("w-full h-full object-contain", undefined, "gold")}
          </div>
        )}

        <div className={`${splitHalfColClass} flex flex-col justify-center space-y-2.5 sm:space-y-4 px-1 py-1 ${forceStacked ? "" : "md:py-2 md:overflow-y-auto min-h-0"} shrink-0 md:shrink`}>
          <div className="flex items-center gap-2 sm:gap-3 pr-8">
            <i className="bi bi-trophy-fill text-amber-400 text-xl sm:text-3xl drop-shadow-[0_0_12px_rgba(251,191,36,0.8)]" />
            <span className="text-[10px] sm:text-xs font-black uppercase tracking-[0.25em] text-amber-300">ENQUIRY</span>
          </div>

          <h2 className="text-lg sm:text-2xl md:text-3xl font-black text-white leading-tight font-[var(--font-display)]">
            {config.title || "Enquiry"}
          </h2>

          <div className="w-14 sm:w-16 h-1.5 bg-gradient-to-r from-amber-400 to-yellow-500 rounded-full" />

          <p className="text-xs sm:text-sm font-semibold text-amber-100/80 leading-relaxed">
            {config.subtitle || "Build Your Child's Brighter Future with Indian Public School's premier academic curriculum."}
          </p>

          <div className="pt-1 sm:pt-3">
            <button
              type="button"
              onClick={onEnquiry}
              className="w-full bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:brightness-110 text-slate-950 font-black text-xs sm:text-sm px-5 py-2.5 sm:py-3 rounded-full shadow-lg shadow-amber-500/30 flex items-center justify-center gap-2 hover:scale-[1.03] transition-all cursor-pointer"
            >
              <span>{config.enquiryButtonText || "Enquire Now"}</span>
              <i className="bi bi-chevron-right text-xs" />
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  /* CLASSIC / STANDARD POSTER CARD (card, full-bleed, side-by-side) */
  const maxPosterHExpr =
    config.imageMaxHeight && config.imageMaxHeight > 0
      ? `min(${config.imageMaxHeight}px, calc(86dvh - 104px))`
      : "calc(86dvh - 104px)";

  const adaptiveModalWidth = forceStacked
    ? "min(94vw, 400px)"
    : `min(94vw, max(${Math.min(340, maxClassicWidth)}px, calc(${maxPosterHExpr} * ${clampedNaturalRatio.toFixed(3)})), ${maxClassicWidth}px)`;

  return (
    <motion.div
      {...motionProps}
      className="relative z-10 overflow-hidden border border-white/20 bg-slate-950 text-white shadow-2xl my-auto flex flex-col justify-between transition-all group"
      style={{
        width: adaptiveModalWidth,
        maxHeight: "90dvh",
        borderRadius: `${borderRadius}px`,
      }}
    >
      {images.length > 0 && (
        <div
          className="relative w-full min-h-[180px] bg-slate-950 flex items-center justify-center p-1.5 sm:p-2.5 overflow-hidden"
          style={{
            aspectRatio: clampedNaturalRatio.toFixed(3),
            maxHeight: maxPosterHExpr,
          }}
        >
          {renderPoster(
            "w-full h-full",
            {
              objectFit: config.imageFit || "contain",
              objectPosition: config.imagePosition || "center",
            },
            "classic",
          )}
        </div>
      )}

      <div className="shrink-0 bg-slate-900/95 backdrop-blur-md border-t border-slate-800/80 px-3.5 py-2.5 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3 relative z-20">
        <div className="min-w-0 flex-1 space-y-0.5">
          {config.title && (
            <h2 className="text-xs sm:text-sm font-extrabold text-white tracking-tight leading-snug line-clamp-2 font-[var(--font-display)]">
              {config.title}
            </h2>
          )}
          {config.subtitle && (
            <p className="text-[10px] sm:text-[11px] font-bold text-[var(--gold)] uppercase tracking-wider line-clamp-1">
              {config.subtitle}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
          <button
            type="button"
            onClick={onEnquiry}
            className="bg-[var(--primary)] hover:bg-[var(--navy)] text-[var(--primary-foreground)] font-extrabold text-xs px-4 py-2 shadow-md border border-white/20 cursor-pointer transform active:scale-95 transition-all flex items-center justify-center gap-1.5 flex-1 sm:flex-none"
            style={{ borderRadius: "var(--btn-radius, 9999px)" }}
          >
            <i className="bi bi-pencil-square text-xs text-[var(--gold)]" />
            <span>{config.enquiryButtonText || "Enquiry Now"}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-extrabold text-xs px-3.5 py-2 border border-slate-700 hover:border-slate-600 cursor-pointer transform active:scale-95 transition-all flex items-center justify-center gap-1.5 shrink-0"
            style={{ borderRadius: "var(--btn-radius, 9999px)" }}
          >
            <i className="bi bi-x-lg text-[10px]" />
            <span>{config.closeButtonText || "Close"}</span>
          </button>
        </div>
      </div>
    </motion.div>
  );
}
