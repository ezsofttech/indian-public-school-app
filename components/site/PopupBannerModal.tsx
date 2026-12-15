"use client";

import React, { useState, useEffect, useMemo } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useSiteData } from "@/components/site/SiteDataProvider";
import { getPopupBannerConfig } from "@/lib/site-data";
import { openAdmissionModal } from "@/components/site/AdmissionApplicationModal";
import { PopupBannerCard } from "@/components/site/PopupBannerCard";
import { getAssetUrl } from "@/lib/utils";

export function PopupBannerModal() {
  const siteData = useSiteData();
  const isBackendConnected = siteData.backendConnected !== false;
  const config = getPopupBannerConfig(siteData);

  const DEFAULT_POPUP_IMAGE = "/assets/Settings/Home/PopUp.jpg";
  const fallbackPopupImage = isBackendConnected ? "" : DEFAULT_POPUP_IMAGE;
  const [isOpen, setIsOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [failedImagesKey, setFailedImagesKey] = useState<string | null>(null);

  const bannerImages = useMemo(() => {
    const rawList =
      Array.isArray(config.imageUrls) && config.imageUrls.length > 0
        ? config.imageUrls
        : config.imageUrl
          ? [config.imageUrl]
          : [];
    const resolved = rawList
      .map((u) => getAssetUrl(u) || u)
      .filter((u): u is string => Boolean(u && u.trim()));
    if (resolved.length > 0) return resolved;
    return fallbackPopupImage ? [fallbackPopupImage] : [];
  }, [config.imageUrls, config.imageUrl, fallbackPopupImage]);

  const bannerImagesKey = bannerImages.join("|");
  const allImagesFailed = failedImagesKey === bannerImagesKey;

  useEffect(() => {
    const hasImages = bannerImages.length > 0;
    if (!config.enabled || (!hasImages && config.bannerStyle !== "concept2" && config.bannerStyle !== "concept3")) return;

    if (config.onlyOncePerSession) {
      const dismissed = sessionStorage.getItem("ips_popup_dismissed");
      if (dismissed === "true") return;
    }

    const timer = setTimeout(() => {
      setIsOpen(true);
    }, Math.max(500, config.delaySeconds * 1000));

    return () => clearTimeout(timer);
  }, [config.enabled, config.bannerStyle, bannerImages.length, config.delaySeconds, config.onlyOncePerSession]);

  const handleClose = () => {
    setIsOpen(false);
    if (config.onlyOncePerSession) {
      sessionStorage.setItem("ips_popup_dismissed", "true");
    }
  };

  const handleEnquiry = () => {
    setIsOpen(false);
    if (config.onlyOncePerSession) {
      sessionStorage.setItem("ips_popup_dismissed", "true");
    }
    openAdmissionModal();
  };

  if (!isOpen || !config.enabled || (bannerImages.length === 0 && config.bannerStyle !== "concept2" && config.bannerStyle !== "concept3")) return null;

  return (
    <>
      <AnimatePresence>
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          {/* Backdrop Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-md transition-opacity"
          />

          <PopupBannerCard
            config={config}
            images={bannerImages}
            allImagesFailed={allImagesFailed}
            paused={lightboxIndex !== null}
            onClose={handleClose}
            onEnquiry={handleEnquiry}
            onImageClick={(_url, idx) => {
              if (config.showImageZoomOnClick && !allImagesFailed) {
                setLightboxIndex(idx);
              }
            }}
            onAllImagesFailed={() => setFailedImagesKey(bannerImagesKey)}
          />
        </div>
      </AnimatePresence>

      <AnimatePresence>
        {lightboxIndex !== null && bannerImages[lightboxIndex] && !allImagesFailed && (
          <div
            onClick={() => setLightboxIndex(null)}
            className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-lg"
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              className="absolute top-5 right-5 z-10 grid size-10 place-items-center rounded-full bg-red-600 text-white hover:bg-red-700 transition cursor-pointer border border-red-400/40 shadow-xl"
              title="Close Full Image"
            >
              <i className="bi bi-x-lg text-base" />
            </button>
            {bannerImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIndex((prev) =>
                      prev === null ? 0 : (prev - 1 + bannerImages.length) % bannerImages.length,
                    );
                  }}
                  className="absolute left-4 sm:left-8 top-1/2 -translate-y-1/2 z-10 grid size-11 place-items-center rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/25 backdrop-blur-md transition cursor-pointer shadow-xl"
                  title="Previous Page"
                >
                  <i className="bi bi-chevron-left text-lg" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIndex((prev) =>
                      prev === null ? 0 : (prev + 1) % bannerImages.length,
                    );
                  }}
                  className="absolute right-4 sm:right-8 top-1/2 -translate-y-1/2 z-10 grid size-11 place-items-center rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/25 backdrop-blur-md transition cursor-pointer shadow-xl"
                  title="Next Page"
                >
                  <i className="bi bi-chevron-right text-lg" />
                </button>
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 rounded-full bg-slate-900/90 border border-white/20 px-4 py-1.5 text-xs font-extrabold text-white shadow-xl">
                  Page {lightboxIndex + 1} of {bannerImages.length}
                </div>
              </>
            )}
            <motion.img
              key={bannerImages[lightboxIndex]}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              onClick={(e) => e.stopPropagation()}
              src={bannerImages[lightboxIndex]}
              alt={`Full Announcement Poster - Page ${lightboxIndex + 1}`}
              className="max-w-full max-h-[88dvh] object-contain rounded-2xl shadow-2xl"
            />
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
