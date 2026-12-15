"use client";

import React, { useState, useMemo } from "react";
import http from "@/lib/http";
import {
  LayoutDashboard,
  X,
  Plus,
  ArrowUp,
  ArrowDown,
  Trash2,
  UploadCloud,
  ImageIcon,
  Loader2,
  Target,
  Compass,
  Link as LinkIcon,
  Lock,
  ChevronDown,
  BookOpen,
  Clock,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Monitor,
  Smartphone,
  GripVertical,
} from "lucide-react";
import { RecordItem } from "../types/admin.types";
import { API_URL } from "../config/admin.config";
import { useAuth } from "@/contexts/auth-context";
import { HomeHeroTab } from "./home-layout/HomeHeroTab";
import { HomeQuickCardsTab, CardIconPreview } from "./home-layout/HomeQuickCardsTab";
import { AnimatePresence } from "motion/react";
import { CloudinaryGalleryModal, getFileType } from "@/components/admin/CloudinaryGalleryModal";
import { PopupBannerCard } from "@/components/site/PopupBannerCard";
import { FileUploadProgressLoader, FileUploadStatus } from "@/components/ui/FileUploadProgressLoader";
import { getAssetUrl, ensureExternalUrl, formatHref, isExternalUrl, toCleanRelativeAssetPath, validateMultiImageSelection } from "@/lib/utils";
import { FIXED_SITE_PAGES, HOME_SECTION_PAGES, normalizePageUrl } from "@/lib/site-pages";

const DEFAULT_POPUP_IMAGE = "/assets/Settings/Home/PopUp.jpg";

const EDITOR_TABS = [
  { id: "header", label: "Header Config", icon: "bi-card-heading" },
  { id: "footer", label: "Footer Config", icon: "bi-layout-text-window" },
  { id: "whatsapp", label: "WhatsApp Widget", icon: "bi-whatsapp" },
  { id: "popupBanner", label: "Pop-Up Banner", icon: "bi-window-stack" },
  { id: "hero", label: "Hero Poster", icon: "bi-person-standing" },
  { id: "quickCards", label: "Quick Cards", icon: "bi-grid-3x3-gap" },
  { id: "video", label: "Intro Video Setup", icon: "bi-camera-video-fill" },
  { id: "sec1", label: "Sec 1: About", icon: "bi-building" },
  { id: "sec2", label: "Sec 2: Key Stats", icon: "bi-bar-chart-fill" },
  { id: "sec3", label: "Sec 3: Why Choose", icon: "bi-star-fill" },
  { id: "sec4", label: "Sec 4: Academics", icon: "bi-book-fill" },
  { id: "sec6", label: "Sec 5: Campus", icon: "bi-building-fill" },
  { id: "sec7", label: "Sec 6: Student Life", icon: "bi-people-fill" },
  { id: "sec8", label: "Sec 7: Courses", icon: "bi-mortarboard-fill" },
  { id: "sec9", label: "Sec 8: Director Message", icon: "bi-person-badge-fill" },
];

export function HomeLayoutEditorModal({
  token,
  record,
  saving,
  allMenuItems = [],
  allSectionPages = [],
  onClose,
  onSave,
  onSectionSaved,
}: {
  token: string;
  record: RecordItem | null;
  saving: boolean;
  allMenuItems?: RecordItem[];
  allSectionPages?: RecordItem[];
  onClose: () => void;
  onSave: (value: Record<string, unknown>, options?: { keepOpen?: boolean }) => void | Promise<void>;
  onSectionSaved?: () => void | Promise<void>;
}) {
  const { token: contextToken } = useAuth();
  const activeToken = token || contextToken;
  const [activeTab, setActiveTab] = useState<
    | "header"
    | "footer"
    | "whatsapp"
    | "popupBanner"
    | "hero"
    | "quickCards"
    | "video"
    | "sec1"
    | "sec2"
    | "sec3"
    | "sec4"
    | "sec6"
    | "sec7"
    | "sec8"
    | "sec9"
  >("header");
  const [, startTabTransition] = React.useTransition();
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadingCard, setUploadingCard] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string>("");
  const [uploadStatus, setUploadStatus] = useState<FileUploadStatus>({
    isUploading: false,
    progress: 0,
    step: "preparing",
  });
  const [isPopupGalleryOpen, setIsPopupGalleryOpen] = useState<boolean>(false);
  const [isSec7GalleryOpen, setIsSec7GalleryOpen] = useState<boolean>(false);
  const [sec7ReplaceIdx, setSec7ReplaceIdx] = useState<number | null>(null);
  const [popupDraggedIdx, setPopupDraggedIdx] = useState<number | null>(null);
  const [popupDragOverIdx, setPopupDragOverIdx] = useState<number | null>(null);
  const [sec7DraggedIdx, setSec7DraggedIdx] = useState<number | null>(null);
  const [sec7DragOverIdx, setSec7DragOverIdx] = useState<number | null>(null);
  const [sec7InputActiveIdx, setSec7InputActiveIdx] = useState<number | null>(null);
  const [galleryPickerTarget, setGalleryPickerTarget] = useState<"popupBanner" | "introVideo" | "videoPoster" | null>(null);
  const [galleryPickerCallback, setGalleryPickerCallback] = useState<((url: string) => void) | null>(null);
  const [galleryTitle, setGalleryTitle] = useState<string>("Cloudinary Media Gallery");

  const openGalleryPicker = (onSelect: (url: string) => void, customTitle?: string) => {
    setGalleryPickerCallback(() => onSelect);
    setGalleryTitle(customTitle || "Choose Media Asset from Gallery");
  };
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showLivePopUpPreview, setShowLivePopUpPreview] = useState<boolean>(false);
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "mobile">("desktop");
  const [saveSuccess, setSaveSuccess] = useState<string>("");
  const [isSavingLocal, setIsSavingLocal] = useState<boolean>(false);
  const [isSavingSection, setIsSavingSection] = useState<boolean>(false);
  const [sectionSaveSuccess, setSectionSaveSuccess] = useState<string>("");
  const [autoSaveEnabled, setAutoSaveEnabled] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("ips_admin_autosave_enabled");
      return stored === "true";
    }
    return false;
  });
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [isRefreshingSection, setIsRefreshingSection] = useState<boolean>(false);

  React.useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => { });
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => { });
      }
      setIsFullscreen(false);
    }
  };

  const handleCloseModal = async () => {
    if (isDirty && !isSavingSection) {
      const shouldSave = window.confirm(
        `You have unsaved changes in "${EDITOR_TABS.find((t) => t.id === activeTab)?.label || activeTab}". Save before closing?`
      );
      if (shouldSave) {
        const saved = await handleSaveActiveSection(activeTab);
        if (!saved) return;
      }
    }
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => { });
    }
    onClose();
  };

  const initialValue = useMemo(() => {
    let val = record?.value;
    if (typeof val === "string") {
      try {
        val = JSON.parse(val);
      } catch {
        val = null;
      }
    }
    if (val && typeof val === "object" && "home" in val && Array.isArray((val as any).home)) {
      return val as any;
    }
    return { home: [] } as any;
  }, [record]);

  const [datasource, setDatasource] = useState<any>(initialValue);
  const [jsonText, setJsonText] = useState<string>(JSON.stringify(initialValue, null, 2));

  React.useEffect(() => {
    setDatasource(initialValue);
    setJsonText(JSON.stringify(initialValue, null, 2));

    let isMounted = true;
    const fetchLiveBackendDatasource = async () => {
      try {
        const res = await http.get(`${API_URL}/school-settings/datasource?t=${Date.now()}`);
        const data = res.data?.data ?? res.data;
        const cleanData = data?.value ?? data;
        if (isMounted && cleanData && typeof cleanData === "object" && "home" in cleanData && Array.isArray(cleanData.home)) {
          setDatasource(cleanData);
          setJsonText(JSON.stringify(cleanData, null, 2));
        }
      } catch (err) {
        console.warn("Unable to fetch live backend datasource in HomeLayoutEditorModal:", err);
      }
    };

    fetchLiveBackendDatasource();
    return () => {
      isMounted = false;
    };
  }, [initialValue, record]);

  const [dbMenuItems, setDbMenuItems] = useState<RecordItem[]>(allMenuItems);
  const [dbSectionPages, setDbSectionPages] = useState<RecordItem[]>(allSectionPages);

  React.useEffect(() => {
    if (allMenuItems && allMenuItems.length > 0) {
      setDbMenuItems(allMenuItems);
    }
    if (allSectionPages && allSectionPages.length > 0) {
      setDbSectionPages(allSectionPages);
    }
  }, [allMenuItems, allSectionPages]);

  React.useEffect(() => {
    let isMounted = true;
    const fetchExtraData = async () => {
      try {
        if (dbMenuItems.length === 0) {
          const res = await http.get(`${API_URL}/menu-items?publishedOnly=true`);
          const items = res.data?.data ?? res.data ?? [];
          if (isMounted && Array.isArray(items) && items.length > 0) {
            setDbMenuItems(items);
          }
        }
        if (dbSectionPages.length === 0) {
          const res = await http.get(`${API_URL}/pages/published`);
          const pages = res.data?.data ?? res.data ?? [];
          if (isMounted && Array.isArray(pages) && pages.length > 0) {
            setDbSectionPages(pages);
          }
        }
      } catch (err) {
        // quiet catch
      }
    };
    fetchExtraData();
    return () => {
      isMounted = false;
    };
  }, []);

  const { defaultSitePages, menuOptions, webMenuGroups, allMenuUrls } = useMemo(() => {
    const defaults = [
      ...FIXED_SITE_PAGES.map((p) => ({ title: p.title, url: p.url })),
      ...HOME_SECTION_PAGES.map((p) => ({ title: p.title, url: p.url })),
    ];

    const rawMenu = (dbMenuItems && dbMenuItems.length > 0 ? dbMenuItems : []) as RecordItem[];

    // Map items by id to build full hierarchical paths
    const itemMap = new Map<string, RecordItem>();
    rawMenu.forEach((item) => {
      if (item._id) itemMap.set(String(item._id), item);
      if (item.menuId) itemMap.set(String(item.menuId), item);
    });

    const getFullPath = (item: RecordItem): string => {
      const parts = [String(item.title || item.heading || item.name || "").trim()];
      let curr = item;
      let depth = 0;
      while (curr.parentId && itemMap.has(String(curr.parentId)) && depth < 5) {
        curr = itemMap.get(String(curr.parentId))!;
        const parentTitle = String(curr.title || curr.heading || curr.name || "").trim();
        if (parentTitle) parts.unshift(parentTitle);
        depth++;
      }
      return parts.join(" → ");
    };

    const getRootGroupName = (item: RecordItem): string => {
      let curr = item;
      let depth = 0;
      while (curr.parentId && itemMap.has(String(curr.parentId)) && depth < 5) {
        curr = itemMap.get(String(curr.parentId))!;
        depth++;
      }
      return String(curr.title || curr.category || "Main Navigation").trim();
    };

    const groups: Record<string, { title: string; url: string; fullPath: string }[]> = {};
    const flatOptions: { title: string; url: string }[] = [];
    const urlSet = new Set<string>();

    rawMenu.forEach((item) => {
      const isPublished = item.isPublished !== false && String(item.isPublished) !== "false";
      if (!isPublished) return;
      const rawUrl = String(item.targetUrl || item.linkUrl || item.redirectUrl || item.href || (item.slug ? `/${item.slug}` : "")).trim();
      if (!rawUrl) return;
      const url = formatHref(rawUrl);
      const fullPath = getFullPath(item);
      const rootGroup = getRootGroupName(item);
      const title = String(item.title || "").trim() || fullPath;

      if (!groups[rootGroup]) groups[rootGroup] = [];
      groups[rootGroup].push({ title, url, fullPath });
      if (!urlSet.has(url)) {
        urlSet.add(url);
        flatOptions.push({ title: fullPath, url });
      }
    });

    // Add Section Pages
    if (dbSectionPages && dbSectionPages.length > 0) {
      const secPageList: { title: string; url: string; fullPath: string }[] = [];
      dbSectionPages.forEach((p) => {
        const isPublished = p.isPublished !== false && String(p.isPublished) !== "false";
        if (!isPublished) return;
        const rawUrl = String(p.targetUrl || (p.slug ? `/pages/${p.slug}` : "")).trim();
        if (!rawUrl) return;
        const url = normalizePageUrl(rawUrl);
        const title = String(p.title || p.heading || "Page").trim();
        const fullPath = `Page: ${title}`;
        secPageList.push({ title, url, fullPath });
        if (!urlSet.has(url)) {
          urlSet.add(url);
          flatOptions.push({ title: fullPath, url });
        }
      });
      if (secPageList.length > 0) {
        groups["Section Pages & Content"] = secPageList;
      }
    }

    // Add Direct Website In-Page Sections
    const inPageSections = [
      { title: "Home Page (Top)", url: "/", fullPath: "Home Page (/)" },
      { title: "About Us (Section)", url: "/#about", fullPath: "Section: About Us (/#about)" },
      { title: "Academics (Section)", url: "/#academics", fullPath: "Section: Academics (/#academics)" },
      { title: "Admissions (Section)", url: "/#admissions", fullPath: "Section: Admissions (/#admissions)" },
      { title: "Campus Life (Section)", url: "/#campus-life", fullPath: "Section: Campus Life (/#campus-life)" },
      { title: "Infrastructure (Section)", url: "/#infrastructure", fullPath: "Section: Infrastructure (/#infrastructure)" },
      { title: "Gallery (Section)", url: "/#gallery", fullPath: "Section: Gallery (/#gallery)" },
      { title: "Student Life (Section)", url: "/#student-life", fullPath: "Section: Student Life (/#student-life)" },
      { title: "Enquiry (Section)", url: "/#enquiry", fullPath: "Section: Admission Enquiry (/#enquiry)" },
      { title: "Contact Us (Section)", url: "/#contact", fullPath: "Section: Contact Us (/#contact)" },
    ];
    groups["Website Sections & In-Page Anchors"] = inPageSections;

    inPageSections.forEach((s) => {
      if (!urlSet.has(s.url)) {
        urlSet.add(s.url);
        flatOptions.push({ title: s.fullPath, url: s.url });
      }
    });

    defaults.forEach((d) => {
      if (!urlSet.has(d.url)) {
        urlSet.add(d.url);
        flatOptions.push(d);
      }
    });

    return { defaultSitePages: defaults, menuOptions: flatOptions, webMenuGroups: groups, allMenuUrls: urlSet };
  }, [dbMenuItems, dbSectionPages]);

  const currentPopupBanner = useMemo(() => {
    return {
      ...(datasource?.popupBanner || {}),
      ...(datasource?.home?.[0]?.identity?.popupBanner || {}),
    };
  }, [datasource]);

  const popupBannerImages: string[] = useMemo(() => {
    const rawList = Array.isArray(currentPopupBanner.imageUrls)
      ? currentPopupBanner.imageUrls
          .filter((u: unknown): u is string => typeof u === "string" && u.trim().length > 0)
          .map((u: string) => u.trim())
      : [];
    if (rawList.length > 0) return rawList;
    const single = typeof currentPopupBanner.imageUrl === "string" ? currentPopupBanner.imageUrl.trim() : "";
    return single ? [single] : [];
  }, [currentPopupBanner.imageUrls, currentPopupBanner.imageUrl]);

  const popupResolvedImages: string[] = useMemo(
    () => popupBannerImages.map((u) => getAssetUrl(u) || u).filter(Boolean),
    [popupBannerImages],
  );

  const popupImage = popupResolvedImages[0] || "";

  const homeObj = useMemo(() => {
    return datasource?.home?.[0] || {};
  }, [datasource]);

  const sec7Images: string[] = useMemo(() => {
    const cards = homeObj?.["section-7"]?.[0]?.cardItem;
    return Array.isArray(cards)
      ? cards
          .map((c: any) => (typeof c?.fileUrl === "string" ? c.fileUrl.trim() : ""))
          .filter(Boolean)
      : [];
  }, [homeObj]);

  const updateHome = (updater: (prevHomeObj: any) => any) => {
    setIsDirty(true);
    setDatasource((prev: any) => {
      const prevHomeList = Array.isArray(prev?.home) ? [...prev.home] : [{}];
      const currentHomeObj = prevHomeList[0] || {};
      const updatedHomeObj = updater({ ...currentHomeObj });
      prevHomeList[0] = updatedHomeObj;
      const updatedDs = { ...prev, home: prevHomeList };
      setJsonText(JSON.stringify(updatedDs, null, 2));
      return updatedDs;
    });
  };

  const uploadImage = async (file: File, eventType = "Others", folder?: string): Promise<string> => {
    setUploading(true);
    setUploadError("");

    const previewUrl = file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined;
    const formattedSize = `${(file.size / (1024 * 1024)).toFixed(2)} MB`;

    setUploadStatus({
      isUploading: true,
      fileName: file.name,
      fileSize: formattedSize,
      fileType: file.type,
      previewUrl,
      progress: 5,
      step: "preparing",
      stageMessage: "Preparing upload…",
    });

    try {
      const isImageFile =
        file.type.startsWith("image/") ||
        /\.(jpg|jpeg|png|webp|gif|svg|bmp|ico|avif|tiff?|heic|heif)$/i.test(file.name);
      const isVideoFile =
        file.type.startsWith("video/") ||
        /\.(mp4|webm|mov|avi|mkv|m4v|wmv|flv|3gp|ogv|mpeg|mpg)$/i.test(file.name);
      const resolvedEventType = isImageFile
        ? "Others"
        : isVideoFile && (!eventType || eventType === "Others")
          ? "Videos"
          : eventType;

      const formData = new FormData();
      formData.append("file", file);
      formData.append("eventType", resolvedEventType);
      formData.append("storeInGallery", "true");
      if (folder) {
        formData.append("folder", folder);
      }

      setUploadStatus((prev) => ({
        ...prev,
        progress: 15,
        step: "uploading",
        stageMessage: "Uploading file…",
      }));

      const res = await http.post(`${API_URL}/uploads`, formData, {
        headers: {
          Authorization: activeToken ? `Bearer ${activeToken}` : "",
          "Content-Type": "multipart/form-data",
        },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const pct = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setUploadStatus((prev) => ({
              ...prev,
              progress: Math.min(pct, 95),
              step: pct >= 95 ? "processing" : "uploading",
              stageMessage: pct >= 95 ? "Processing file…" : `Uploading file (${pct}%)…`,
            }));
          }
        },
      });

      setUploadStatus((prev) => ({
        ...prev,
        progress: 98,
        step: "processing",
        stageMessage: "Processing file…",
      }));

      const data = res.data?.data ?? res.data;
      const url = data?.url || data?.secure_url || (Array.isArray(data?.fileUrl) ? data.fileUrl[0] : data?.fileUrl) || data?.relativeUrl;
      if (!url) throw new Error("No URL returned from upload");

      setUploadStatus((prev) => ({
        ...prev,
        progress: 100,
        step: "done",
        stageMessage: "Upload complete!",
      }));

      await new Promise((resolve) => setTimeout(resolve, 800));
      return url;
    } catch (err) {
      const errMsg = http.isAxiosError(err) ? String(err.response?.data?.message || err.message) : "Upload failed.";
      setUploadError(errMsg);
      setUploadStatus((prev) => ({
        ...prev,
        step: "error",
        errorMessage: errMsg,
        stageMessage: "Upload failed.",
      }));
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return "";
    } finally {
      setUploading(false);
      setUploadStatus({ isUploading: false, progress: 0, step: "preparing" });
    }
  };

  const handleSave = async () => {
    setIsSavingLocal(true);
    setSaveSuccess("");
    setUploadError("");

    let finalVal = datasource;

    const homeList = Array.isArray(finalVal.home) ? [...finalVal.home] : [{}];
    const firstHome = { ...(homeList[0] || {}) };
    const currentIdentity = { ...(firstHome.identity || {}) };

    const logoObj = { ...(finalVal.site_logo || {}) };
    const headerObj = { ...(finalVal.header || currentIdentity.header || {}) };
    const footerObj = { ...(finalVal.footer || currentIdentity.footer || {}) };
    if (logoObj.logoUrl) {
      headerObj.logoUrl = logoObj.logoUrl;
      footerObj.logoUrl = logoObj.logoUrl;
    }
    if (logoObj.logoText) {
      headerObj.logoText = logoObj.logoText;
      footerObj.logoText = logoObj.logoText;
    }
    if (logoObj.logoSubText) {
      headerObj.logoSubText = logoObj.logoSubText;
      footerObj.logoSubText = logoObj.logoSubText;
    }
    const waObj = { ...(finalVal.whatsapp || currentIdentity.whatsapp || {}) };
    const popupObj = { ...(currentIdentity.popupBanner || {}), ...(finalVal.popupBanner || {}) };
    const certObj = { ...(finalVal.certified_board || {}) };
    const trustObj = { ...(finalVal.trust_board || {}) };

    firstHome.identity = {
      ...currentIdentity,
      header: headerObj,
      footer: footerObj,
      whatsapp: waObj,
      popupBanner: popupObj,
    };
    delete firstHome.identity.site_logo;
    delete firstHome.identity.certified_board;
    delete firstHome.identity.trust_board;
    delete firstHome.identity.academic_partner;
    delete (firstHome as any).site_logo;

    const sec1 = firstHome["section-1"];
    if (Array.isArray(sec1) && sec1[0]) {
      sec1[0] = {
        ...sec1[0],
        btnLinkText: {
          show: sec1[0].btnLinkText?.show !== false,
          text: sec1[0].btnLinkText?.text ?? "Discover Our Story",
          url: sec1[0].btnLinkText?.url ?? "/about/school-establishment",
        },
      };
      firstHome["section-1"] = sec1;
    }

    if (firstHome.hero) {
      const hero = { ...firstHome.hero };
      if (Array.isArray(hero.slides) && hero.slides.length > 0) {
        hero.slides = hero.slides.map((s: any) => ({
          ...s,
          bannerUrl: s.bannerUrl?.trim() || "",
          ...(s.mobileBannerUrl ? { mobileBannerUrl: s.mobileBannerUrl.trim() } : {}),
        }));
        // When slides carry bannerUrl, fileUrls is redundant and not required at hero in settings
        delete (hero as any).fileUrls;
      } else if (Array.isArray(hero.fileUrls)) {
        hero.fileUrls = hero.fileUrls.map((u: any) => (typeof u === "string" ? u.trim() : u));
      }
      if (hero.bannerUrl) {
        hero.bannerUrl = hero.bannerUrl.trim();
      }
      firstHome.hero = hero;
    }

    homeList[0] = firstHome;

    finalVal = {
      ...finalVal,
      header: headerObj,
      footer: footerObj,
      whatsapp: waObj,
      popupBanner: popupObj,
      site_logo: logoObj,
      certified_board: certObj,
      trust_board: trustObj,
      home: homeList,
    };
    delete (finalVal as any).academic_partner;

    try {
      await onSave(
        {
          key: record?.key || "site_datasource",
          category: record?.category || "Content",
          description: record?.description || "Home - Full home page layout configuration",
          status: "Active",
          value: finalVal,
        },
        { keepOpen: true }
      );
      setSaveSuccess("Layout saved & published successfully!");
      setTimeout(() => {
        setSaveSuccess("");
      }, 5000);
    } catch (err: any) {
      console.error("Error saving home layout:", err);
      setUploadError(err?.message || "Failed to save & publish layout. Please try again.");
    } finally {
      setIsSavingLocal(false);
    }
  };

  const getActiveSectionPayload = (tab: typeof activeTab) => {
    switch (tab) {
      case "header": {
        const headerObj = { ...(datasource?.header || homeObj?.identity?.header || {}) };
        if (datasource?.site_logo?.logoUrl) headerObj.logoUrl = datasource.site_logo.logoUrl;
        if (datasource?.site_logo?.logoText) headerObj.logoText = datasource.site_logo.logoText;
        if (datasource?.site_logo?.logoSubText) headerObj.logoSubText = datasource.site_logo.logoSubText;
        return headerObj;
      }
      case "footer": {
        const footerObj = { ...(datasource?.footer || homeObj?.identity?.footer || {}) };
        if (datasource?.site_logo?.logoUrl) footerObj.logoUrl = datasource.site_logo.logoUrl;
        if (datasource?.site_logo?.logoText) footerObj.logoText = datasource.site_logo.logoText;
        if (datasource?.site_logo?.logoSubText) footerObj.logoSubText = datasource.site_logo.logoSubText;
        return footerObj;
      }
      case "whatsapp":
        return datasource?.whatsapp || homeObj?.identity?.whatsapp || {};
      case "popupBanner": {
        const pb = { ...(homeObj?.identity?.popupBanner || {}), ...(datasource?.popupBanner || {}) };
        if (Array.isArray(pb.imageUrls)) {
          pb.imageUrls = pb.imageUrls
            .filter((u: unknown): u is string => typeof u === "string" && u.trim().length > 0)
            .map((u: string) => toCleanRelativeAssetPath(u) || u.trim());
          pb.imageUrl = pb.imageUrls[0] || "";
        } else if (pb.imageUrl) {
          pb.imageUrl = toCleanRelativeAssetPath(pb.imageUrl) || pb.imageUrl;
        }
        return pb;
      }
      case "hero": {
        const hero = { ...(homeObj?.hero || {}) };
        if (Array.isArray(hero.slides) && hero.slides.length > 0) {
          hero.slides = hero.slides.map((s: any) => ({
            ...s,
            bannerUrl: toCleanRelativeAssetPath(s.bannerUrl) || s.bannerUrl,
            ...(s.mobileBannerUrl ? { mobileBannerUrl: toCleanRelativeAssetPath(s.mobileBannerUrl) || s.mobileBannerUrl } : {}),
          }));
          delete (hero as any).fileUrls;
        } else if (Array.isArray(hero.fileUrls)) {
          hero.fileUrls = hero.fileUrls.map((u: any) => toCleanRelativeAssetPath(u) || u);
        }
        if (hero.bannerUrl) {
          hero.bannerUrl = toCleanRelativeAssetPath(hero.bannerUrl) || hero.bannerUrl;
        }
        return hero;
      }
      case "quickCards":
        return homeObj?.menuCard || [];
      case "video":
        return homeObj?.["section-video"] || [];
      case "sec1": {
        const sec1 = Array.isArray(homeObj?.["section-1"]) ? [...homeObj["section-1"]] : [];
        if (sec1[0]) {
          sec1[0] = {
            ...sec1[0],
            btnLinkText: {
              show: sec1[0].btnLinkText?.show !== false,
              text: sec1[0].btnLinkText?.text ?? "Discover Our Story",
              url: sec1[0].btnLinkText?.url ?? "/about/school-establishment",
            },
          };
        }
        return sec1;
      }
      case "sec2":
        return homeObj?.["section-2"] || [];
      case "sec3":
        return homeObj?.["section-3"] || [];
      case "sec4":
        return homeObj?.["section-4"] || [];
      case "sec6":
        return homeObj?.["section-6"] || [];
      case "sec7":
        return homeObj?.["section-7"] || [];
      case "sec8":
        return homeObj?.["section-8"] || [];
      case "sec9":
        return homeObj?.["section-9"] || [];
      default:
        return null;
    }
  };

  const handleSaveActiveSection = async (targetTab = activeTab): Promise<boolean> => {
    if (isSavingSection) return false;
    const payload = getActiveSectionPayload(targetTab);
    if (payload === null || payload === undefined) return false;
    setIsSavingSection(true);
    setSectionSaveSuccess("");
    setUploadError("");

    try {
      if (targetTab === "footer" && datasource?.["contact-us"]) {
        await http.patch(
          `${API_URL}/school-settings/partial`,
          {
            updates: {
              footer: payload,
              "contact-us": datasource["contact-us"],
            },
          },
          {
            headers: {
              Authorization: activeToken ? `Bearer ${activeToken}` : "",
              "Content-Type": "application/json",
            },
          }
        );
      } else if (targetTab === "video") {
        await http.patch(
          `${API_URL}/school-settings/partial`,
          {
            updates: {
              video: payload,
              ...(homeObj?.["section-8"] ? { sec8: homeObj["section-8"] } : {}),
            },
          },
          {
            headers: {
              Authorization: activeToken ? `Bearer ${activeToken}` : "",
              "Content-Type": "application/json",
            },
          }
        );
      } else {
        await http.patch(
          `${API_URL}/school-settings/section/${targetTab}`,
          { value: payload },
          {
            headers: {
              Authorization: activeToken ? `Bearer ${activeToken}` : "",
              "Content-Type": "application/json",
            },
          }
        );
      }
      const tabLabel = EDITOR_TABS.find((t) => t.id === targetTab)?.label || targetTab;
      setSectionSaveSuccess(`${tabLabel} updated!`);
      setIsDirty(false);
      void onSectionSaved?.();
      setTimeout(() => setSectionSaveSuccess(""), 4000);
      return true;
    } catch (err: any) {
      console.error("Error saving active section:", err);
      const errMsg = err?.response?.data?.message || err?.message || "Failed to save section.";
      setUploadError(`Section save error: ${Array.isArray(errMsg) ? errMsg.join(", ") : errMsg}`);
      return false;
    } finally {
      setIsSavingSection(false);
    }
  };

  const handleRefreshActiveSection = async () => {
    setIsRefreshingSection(true);
    try {
      const res = await http.get(`${API_URL}/school-settings/section/${activeTab}?t=${Date.now()}`);
      const secData = res.data?.data?.data ?? res.data?.data ?? res.data;
      if (secData !== undefined && secData !== null) {
        if (["header", "footer", "whatsapp", "popupBanner"].includes(activeTab)) {
          setDatasource((prev: any) => ({ ...prev, [activeTab]: secData }));
        } else {
          updateHome((prevHome: any) => {
            const canonicalKey = activeTab === "quickCards"
              ? "menuCard"
              : activeTab === "video"
              ? "section-video"
              : activeTab === "sec1" ? "section-1"
              : activeTab === "sec2" ? "section-2"
              : activeTab === "sec3" ? "section-3"
              : activeTab === "sec4" ? "section-4"
              : activeTab === "sec6" ? "section-6"
              : activeTab === "sec7" ? "section-7"
              : activeTab === "sec8" ? "section-8"
              : activeTab === "sec9" ? "section-9"
              : activeTab;
            return { ...prevHome, [canonicalKey]: secData };
          });
        }
        setSectionSaveSuccess("Section refreshed!");
        setIsDirty(false);
        setTimeout(() => setSectionSaveSuccess(""), 3000);
      }
    } catch (err: any) {
      console.warn("Failed to refresh section:", err);
    } finally {
      setIsRefreshingSection(false);
    }
  };

  const handleTabSwitch = async (nextTab: typeof activeTab) => {
    if (nextTab === activeTab) return;
    if (isDirty) {
      await handleSaveActiveSection(activeTab);
    }
    startTabTransition(() => {
      setActiveTab(nextTab);
    });
  };

  React.useEffect(() => {
    if (!autoSaveEnabled || !isDirty) return;
    const timer = setTimeout(() => {
      handleSaveActiveSection(activeTab);
    }, 2000);
    return () => clearTimeout(timer);
  }, [datasource, autoSaveEnabled, isDirty, activeTab]);

  const updateHeaderField = (field: string, val: string) => {
    setIsDirty(true);
    setDatasource((prev: any) => {
      const homeList = Array.isArray(prev?.home) ? [...prev.home] : [{}];
      const firstHome = { ...(homeList[0] || {}) };
      const identityObj = { ...(firstHome.identity || {}) };
      const headerObj = { ...(identityObj.header || prev?.header || {}), [field]: val };

      identityObj.header = headerObj;
      firstHome.identity = identityObj;
      homeList[0] = firstHome;

      const next = {
        ...prev,
        header: headerObj,
        home: homeList,
      };
      setJsonText(JSON.stringify(next, null, 2));
      return next;
    });
  };

  const updateFooterField = (field: string, val: string) => {
    setIsDirty(true);
    setDatasource((prev: any) => {
      const homeList = Array.isArray(prev?.home) ? [...prev.home] : [{}];
      const firstHome = { ...(homeList[0] || {}) };
      const identityObj = { ...(firstHome.identity || {}) };
      const footerObj = { ...(identityObj.footer || prev?.footer || {}), [field]: val };

      identityObj.footer = footerObj;
      firstHome.identity = identityObj;
      homeList[0] = firstHome;

      const next = {
        ...prev,
        footer: footerObj,
        home: homeList,
      };
      setJsonText(JSON.stringify(next, null, 2));
      return next;
    });
  };

  const updateFooterColumns = (updater: (cols: any[]) => any[]) => {
    setIsDirty(true);
    setDatasource((prev: any) => {
      const homeList = Array.isArray(prev?.home) ? [...prev.home] : [{}];
      const firstHome = { ...(homeList[0] || {}) };
      const identityObj = { ...(firstHome.identity || {}) };
      const currentFooter = identityObj.footer || prev?.footer || {};
      const currentCols = Array.isArray(currentFooter.columns) && currentFooter.columns.length > 0
        ? currentFooter.columns
        : [
          {
            title: "Quick Links",
            links: [
              { title: "Home", href: "/" },
              { title: "About Us", href: "/#about" },
              { title: "Academics", href: "/#academics" },
              { title: "Admissions", href: "/admission" },
              { title: "Contact Us", href: "/#contact" },
            ],
          },
          {
            title: "Key Pages",
            links: [
              { title: "Chairman's Message", href: "/about/chairman-message" },
              { title: "Principal's Desk", href: "/about/principal-message" },
              { title: "Campus Life", href: "/#campus-life" },
              { title: "Gallery", href: "/#gallery" },
            ],
          },
          {
            title: "Important Links",
            links: [
              { title: "Enquiry", href: "/#enquiry" },
              { title: "Mandatory Disclosure", href: "/mandatory-disclosure" },
              { title: "Parent Portal", href: "/connectivity/parent-teacher-meeting" },
            ],
          },
        ];

      const newCols = updater(JSON.parse(JSON.stringify(currentCols)));
      const footerObj = { ...currentFooter, columns: newCols };

      identityObj.footer = footerObj;
      firstHome.identity = identityObj;
      homeList[0] = firstHome;

      const next = {
        ...prev,
        footer: footerObj,
        home: homeList,
      };
      setJsonText(JSON.stringify(next, null, 2));
      return next;
    });
  };

  const updateWhatsAppField = (field: string, val: any) => {
    setIsDirty(true);
    setDatasource((prev: any) => {
      const homeList = Array.isArray(prev?.home) ? [...prev.home] : [{}];
      const firstHome = { ...(homeList[0] || {}) };
      const identityObj = { ...(firstHome.identity || {}) };
      const waObj = { ...(identityObj.whatsapp || prev?.whatsapp || {}), [field]: val };

      identityObj.whatsapp = waObj;
      firstHome.identity = identityObj;
      homeList[0] = firstHome;

      const next = {
        ...prev,
        whatsapp: waObj,
        home: homeList,
      };
      setJsonText(JSON.stringify(next, null, 2));
      return next;
    });
  };

  const updatePopupBannerFields = (patch: Record<string, any>) => {
    setIsDirty(true);
    setDatasource((prev: any) => {
      const homeList = Array.isArray(prev?.home) ? [...prev.home] : [{}];
      const firstHome = { ...(homeList[0] || {}) };
      const identityObj = { ...(firstHome.identity || {}) };
      const pbObj = {
        ...(prev?.popupBanner || {}),
        ...(identityObj.popupBanner || {}),
        ...patch,
      };

      identityObj.popupBanner = pbObj;
      firstHome.identity = identityObj;
      homeList[0] = firstHome;

      const next = {
        ...prev,
        popupBanner: pbObj,
        home: homeList,
      };
      setJsonText(JSON.stringify(next, null, 2));
      return next;
    });
  };

  const updatePopupBannerField = (field: string, val: any) => {
    updatePopupBannerFields({ [field]: val });
  };

  const updatePopupBannerImages = (nextUrls: string[]) => {
    const cleaned = nextUrls
      .filter((u): u is string => typeof u === "string" && u.trim().length > 0)
      .map((u) => u.trim());
    updatePopupBannerFields({
      imageUrls: cleaned,
      imageUrl: cleaned[0] || "",
    });
  };

  const appendPopupBannerImages = (urlsToAdd: string[]) => {
    const existingSet = new Set(popupBannerImages);
    const merged = [...popupBannerImages];
    urlsToAdd.forEach((raw) => {
      const clean = typeof raw === "string" ? raw.trim() : "";
      if (clean && !existingSet.has(clean)) {
        existingSet.add(clean);
        merged.push(clean);
      }
    });
    updatePopupBannerImages(merged);
  };

  const movePopupBannerImage = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= popupBannerImages.length || fromIdx === toIdx) return;
    const next = [...popupBannerImages];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    updatePopupBannerImages(next);
  };

  const removePopupBannerImage = (indexToRemove: number) => {
    updatePopupBannerImages(popupBannerImages.filter((_, idx) => idx !== indexToRemove));
  };

  const appendSec7Images = (urlsToAdd: string[], titlesByUrl?: Record<string, string>) => {
    const currentCards = Array.isArray(homeObj?.["section-7"]?.[0]?.cardItem)
      ? [...homeObj["section-7"][0].cardItem]
      : [];
    const existingSet = new Set(
      currentCards
        .map((c: any) => (typeof c?.fileUrl === "string" ? c.fileUrl.trim() : ""))
        .filter(Boolean),
    );
    let changed = false;
    urlsToAdd.forEach((raw) => {
      const clean = typeof raw === "string" ? raw.trim() : "";
      if (clean && !existingSet.has(clean)) {
        existingSet.add(clean);
        currentCards.push({
          title: titlesByUrl?.[clean] || "Gallery Photo",
          fileUrl: clean,
        });
        changed = true;
      }
    });
    if (!changed) return;
    const sec7 = [...(homeObj["section-7"] || [{}])];
    sec7[0] = { ...sec7[0], cardItem: currentCards };
    updateHome((prev) => ({ ...prev, "section-7": sec7 }));
  };

  const moveSec7Card = (fromIdx: number, toIdx: number) => {
    const currentCards = Array.isArray(homeObj?.["section-7"]?.[0]?.cardItem)
      ? [...homeObj["section-7"][0].cardItem]
      : [];
    if (toIdx < 0 || toIdx >= currentCards.length || fromIdx === toIdx) return;
    const [moved] = currentCards.splice(fromIdx, 1);
    currentCards.splice(toIdx, 0, moved);
    const sec7 = [...(homeObj["section-7"] || [{}])];
    sec7[0] = { ...sec7[0], cardItem: currentCards };
    updateHome((prev) => ({ ...prev, "section-7": sec7 }));
  };

  const removeSec7Card = (indexToRemove: number) => {
    const currentCards = Array.isArray(homeObj?.["section-7"]?.[0]?.cardItem)
      ? homeObj["section-7"][0].cardItem
      : [];
    const sec7 = [...(homeObj["section-7"] || [{}])];
    sec7[0] = {
      ...sec7[0],
      cardItem: currentCards.filter((_: any, idx: number) => idx !== indexToRemove),
    };
    updateHome((prev) => ({ ...prev, "section-7": sec7 }));
  };

  const replaceSec7CardImage = (idx: number, url: string) => {
    const clean = url?.trim() || "";
    if (!clean) return;
    const sec7 = [...(homeObj["section-7"] || [{}])];
    const cards = [...(sec7[0].cardItem || [])];
    if (!cards[idx]) return;
    cards[idx] = { ...cards[idx], fileUrl: clean };
    sec7[0] = { ...sec7[0], cardItem: cards };
    updateHome((prev) => ({ ...prev, "section-7": sec7 }));
  };

  const clearSec7Images = () => {
    const sec7 = [...(homeObj["section-7"] || [{}])];
    sec7[0] = { ...sec7[0], cardItem: [] };
    updateHome((prev) => ({ ...prev, "section-7": sec7 }));
  };

  /** Shared drag-and-drop handlers matching Hero Poster card reordering. */
  const createCardDragHandlers = (
    draggedIdx: number | null,
    setDraggedIdx: React.Dispatch<React.SetStateAction<number | null>>,
    dragOverIdx: number | null,
    setDragOverIdx: React.Dispatch<React.SetStateAction<number | null>>,
    onMove: (fromIdx: number, toIdx: number) => void,
    blockedIdx: number | null = null,
  ) => ({
    onDragStart: (e: React.DragEvent, index: number) => {
      if (blockedIdx === index) {
        e.preventDefault();
        return;
      }
      setDraggedIdx(index);
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", String(index));
    },
    onDragOver: (e: React.DragEvent, index: number) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      if (dragOverIdx !== index) {
        setDragOverIdx(index);
      }
    },
    onDragLeave: (e: React.DragEvent, index: number) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node) && dragOverIdx === index) {
        setDragOverIdx(null);
      }
    },
    onDrop: (e: React.DragEvent, targetIndex: number) => {
      e.preventDefault();
      if (draggedIdx !== null && draggedIdx !== targetIndex) {
        onMove(draggedIdx, targetIndex);
      }
      setDraggedIdx(null);
      setDragOverIdx(null);
    },
    onDragEnd: () => {
      setDraggedIdx(null);
      setDragOverIdx(null);
    },
  });

  const popupDragHandlers = createCardDragHandlers(
    popupDraggedIdx,
    setPopupDraggedIdx,
    popupDragOverIdx,
    setPopupDragOverIdx,
    movePopupBannerImage,
  );

  const sec7DragHandlers = createCardDragHandlers(
    sec7DraggedIdx,
    setSec7DraggedIdx,
    sec7DragOverIdx,
    setSec7DragOverIdx,
    moveSec7Card,
    sec7InputActiveIdx,
  );

  const addItemToSection = (secKey: string, defaultObj: any) => {
    updateHome((prev) => {
      const secList = [...(prev[secKey] || [{}])];
      const listKey = secList[0]?.list ? "list" : "cardItem";
      const items = [...(secList[0]?.[listKey] || [])];
      items.push(defaultObj);
      secList[0] = { ...secList[0], [listKey]: items };
      return { ...prev, [secKey]: secList };
    });
  };

  const deleteItemFromSection = (secKey: string, index: number) => {
    updateHome((prev) => {
      const secList = [...(prev[secKey] || [{}])];
      const listKey = secList[0]?.list ? "list" : "cardItem";
      const items = (secList[0]?.[listKey] || []).filter((_: any, i: number) => i !== index);
      secList[0] = { ...secList[0], [listKey]: items };
      return { ...prev, [secKey]: secList };
    });
  };

  const moveItemInSection = (secKey: string, index: number, dir: "up" | "down") => {
    updateHome((prev) => {
      const secList = [...(prev[secKey] || [{}])];
      const listKey = secList[0]?.list ? "list" : "cardItem";
      const items = [...(secList[0]?.[listKey] || [])];
      const targetIdx = dir === "up" ? index - 1 : index + 1;
      if (targetIdx < 0 || targetIdx >= items.length) return prev;
      const temp = items[index];
      items[index] = items[targetIdx];
      items[targetIdx] = temp;
      secList[0] = { ...secList[0], [listKey]: items };
      return { ...prev, [secKey]: secList };
    });
  };

  const addTopArrayItem = (key: string, defaultObj: any) => {
    updateHome((prev) => {
      const list = [...(prev[key] || [])];
      list.push(defaultObj);
      return { ...prev, [key]: list };
    });
  };

  const deleteTopArrayItem = (key: string, index: number) => {
    updateHome((prev) => {
      const list = (prev[key] || []).filter((_: any, i: number) => i !== index);
      return { ...prev, [key]: list };
    });
  };

  const moveTopArrayItem = (key: string, index: number, dir: "up" | "down") => {
    updateHome((prev) => {
      const list = [...(prev[key] || [])];
      const targetIdx = dir === "up" ? index - 1 : index + 1;
      if (targetIdx < 0 || targetIdx >= list.length) return prev;
      const temp = list[index];
      list[index] = list[targetIdx];
      list[targetIdx] = temp;
      return { ...prev, [key]: list };
    });
  };

  const sec1Cards = useMemo(() => {
    const sec = homeObj["section-1"];
    const raw = Array.isArray(sec) && Array.isArray(sec[0]?.cardItem) ? sec[0].cardItem : [];
    return [
      {
        heading: raw[0]?.heading ?? "Our Mission",
        description: raw[0]?.description ?? "",
        icoUrl: raw[0]?.icoUrl ?? "",
        redirectUrl: raw[0]?.redirectUrl ?? "",
      },
      {
        heading: raw[1]?.heading ?? "Our Vision",
        description: raw[1]?.description ?? "",
        icoUrl: raw[1]?.icoUrl ?? "",
        redirectUrl: raw[1]?.redirectUrl ?? "",
      },
    ];
  }, [homeObj]);

  const updateSec1Card = (idx: number, patch: Record<string, any>) => {
    const sec = [...(homeObj["section-1"] || [{}])];
    const raw = Array.isArray(sec[0]?.cardItem) ? sec[0].cardItem : [];
    const currentCards = [
      {
        heading: raw[0]?.heading ?? "Our Mission",
        description: raw[0]?.description ?? "",
        icoUrl: raw[0]?.icoUrl ?? "",
        redirectUrl: raw[0]?.redirectUrl ?? "",
      },
      {
        heading: raw[1]?.heading ?? "Our Vision",
        description: raw[1]?.description ?? "",
        icoUrl: raw[1]?.icoUrl ?? "",
        redirectUrl: raw[1]?.redirectUrl ?? "",
      },
    ];
    currentCards[idx] = { ...currentCards[idx], ...patch };
    sec[0] = { ...sec[0], cardItem: currentCards };
    updateHome((prev) => ({ ...prev, "section-1": sec }));
  };

  return (
    <div className={`fixed inset-0 z-50 grid place-items-center bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200 ${isFullscreen ? "p-0" : "p-4"}`}>
      <div className={`w-full overflow-hidden bg-white flex flex-col transition-all duration-300 ${isFullscreen
        ? "h-screen w-screen max-w-none max-h-none rounded-none shadow-none border-0"
        : "max-h-[92vh] max-w-5xl rounded-3xl shadow-2xl border border-slate-100"
        }`}>
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-white px-6 py-4 shrink-0 rounded-t-3xl">
          <div>
            <h2 className="font-display text-xl font-bold text-[#102a4c] flex items-center gap-2">
              <LayoutDashboard className="text-[#1a5d9c]" size={20} />
              Home Page Complete Layout & Content Manager
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Dynamically add, remove, reorder, edit cards and upload images for any section.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.open(window.location.origin, "_blank")}
              title="Open site preview in new tab"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-[#1a5d9c] hover:text-white hover:border-[#1a5d9c] transition-all cursor-pointer shadow-2xs"
            >
              <i className="bi bi-box-arrow-up-right text-xs" />
              <span className="hidden sm:inline">Open in New Tab</span>
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? "Exit Device Full Screen Mode" : "Enter Device Full Screen Mode"}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-[#1a5d9c] hover:text-white hover:border-[#1a5d9c] transition-all cursor-pointer shadow-2xs"
            >
              <i className={`bi ${isFullscreen ? "bi-fullscreen-exit" : "bi-arrows-fullscreen"} text-xs`} />
              <span className="hidden sm:inline">{isFullscreen ? "Exit Full Screen" : "Full Screen"}</span>
            </button>
            <button
              type="button"
              onClick={handleCloseModal}
              title="Close Editor Modal"
              className="rounded-xl p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 transition cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 border-b border-slate-200 bg-slate-50/90 p-3 overflow-x-auto scrollbar-thin shrink-0 whitespace-nowrap">
          {EDITOR_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                handleTabSwitch(tab.id as any);
              }}
              className={`flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl transition border whitespace-nowrap cursor-pointer ${activeTab === tab.id
                ? "border-[#1a5d9c] bg-[#1a5d9c] text-white shadow-xs"
                : "border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 hover:border-slate-300"
                }`}
            >
              <i className={`bi ${tab.icon}`} />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {(uploadStatus.isUploading || uploadStatus.step === "done" || uploadStatus.step === "error") && (
          <div className="shrink-0 border-b border-blue-200 bg-blue-50/90 px-6 py-3 shadow-xs animate-in fade-in duration-200">
            <FileUploadProgressLoader status={uploadStatus} />
          </div>
        )}

        {/* Modal Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {uploadError && (
            <div className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700 flex items-center justify-between">
              <span>{uploadError}</span>
              <button type="button" onClick={() => setUploadError("")} className="text-red-500 hover:text-red-700">
                <X size={14} />
              </button>
            </div>
          )}

          {/* TAB: Header */}
          {activeTab === "header" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 space-y-4">
                <h3 className="text-sm font-bold text-[#102a4c] flex items-center gap-2">
                  <i className="bi bi-card-heading text-[#1a5d9c]" /> Website Header & Navigation Top Bar Configuration
                </h3>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-bold text-slate-500">Top Announcement / Notice Bar Text</label>
                    <input
                      type="text"
                      placeholder="e.g. Admissions Open for Session 2026-27 | Apply Online Today"
                      value={datasource?.home?.[0]?.identity?.header?.noticeText || datasource?.header?.noticeText || ""}
                      onChange={(e) => updateHeaderField("noticeText", e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#1a5d9c]"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: Footer */}
          {activeTab === "footer" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 space-y-4">
                <h3 className="text-sm font-bold text-[#102a4c] flex items-center gap-2">
                  <i className="bi bi-layout-text-window text-[#1a5d9c]" /> Website Footer & Contact Info Configuration
                </h3>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-bold text-slate-500">Footer About Snippet</label>
                    <textarea
                      rows={2}
                      placeholder="Brief introduction displayed in website footer"
                      value={datasource?.home?.[0]?.identity?.footer?.aboutText || datasource?.footer?.aboutText || ""}
                      onChange={(e) => updateFooterField("aboutText", e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none resize-y"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-bold text-slate-500">Campus Address</label>
                    <input
                      type="text"
                      placeholder="e.g. IPS Main Campus, School Road, City Center"
                      value={datasource?.home?.[0]?.identity?.footer?.address || datasource?.footer?.address || ""}
                      onChange={(e) => updateFooterField("address", e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Footer Phone</label>
                    <input
                      type="text"
                      placeholder="e.g. +91-9876543210"
                      value={datasource?.home?.[0]?.identity?.footer?.phone || datasource?.footer?.phone || ""}
                      onChange={(e) => updateFooterField("phone", e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Footer Email</label>
                    <input
                      type="text"
                      placeholder="e.g. contact@indianpublicschool.in"
                      value={datasource?.home?.[0]?.identity?.footer?.email || datasource?.footer?.email || ""}
                      onChange={(e) => updateFooterField("email", e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-bold text-slate-500">Google Map Directions Link</label>
                    <input
                      type="text"
                      placeholder="e.g. https://maps.google.com/?cid=..."
                      value={datasource?.["contact-us"]?.["google-map-link"] || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        setIsDirty(true);
                        setDatasource((prev: any) => {
                          const next = { ...prev };
                          const cUs = { ...(next["contact-us"] || {}) };
                          cUs["google-map-link"] = val;
                          next["contact-us"] = cUs;
                          setJsonText(JSON.stringify(next, null, 2));
                          return next;
                        });
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-bold text-slate-500">Google Map Embed Code (iframe or URL)</label>
                    <textarea
                      rows={2}
                      placeholder="Paste <iframe ...></iframe> or embed URL"
                      value={datasource?.["contact-us"]?.["google-map-embed-link"] || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        setIsDirty(true);
                        setDatasource((prev: any) => {
                          const next = { ...prev };
                          const cUs = { ...(next["contact-us"] || {}) };
                          cUs["google-map-embed-link"] = val;
                          next["contact-us"] = cUs;
                          setJsonText(JSON.stringify(next, null, 2));
                          return next;
                        });
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none resize-y font-mono"
                    />
                  </div>

                  <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <div>
                        <label className="text-xs font-bold text-[#102a4c] flex items-center gap-1.5">
                          <i className="bi bi-clock-history text-[#1a5d9c]"></i> School Office Timings Schedule
                        </label>
                        <p className="text-[11px] text-slate-500">Configure day-wise working hours for admissions and administration office</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setIsDirty(true);
                          setDatasource((prev: any) => {
                            const next = { ...prev };
                            const contactUs = { ...(next["contact-us"] || {}) };
                            const timings = { ...(contactUs["office-timings"] || {}) };
                            let newKey = "Sunday";
                            let counter = 1;
                            while (newKey in timings) {
                              newKey = `New Day ${counter++}`;
                            }
                            timings[newKey] = "8:00 AM - 2:00 PM";
                            contactUs["office-timings"] = timings;
                            next["contact-us"] = contactUs;
                            const summaryText = Object.entries(timings).map(([k, v]) => `${k}: ${v}`).join(" | ");
                            next.footer = { ...(next.footer || {}), officeHours: summaryText };
                            setJsonText(JSON.stringify(next, null, 2));
                            return next;
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-[#1a5d9c] hover:bg-blue-100 transition cursor-pointer"
                      >
                        <Plus size={14} /> Add Timing Slot
                      </button>
                    </div>

                    <div className="space-y-2">
                      {(() => {
                        const contactUs = datasource?.["contact-us"] as Record<string, any> | undefined;
                        const officeTimings = (contactUs?.["office-timings"] as Record<string, string>) || {
                          "Monday-Friday": "7:30 AM - 5:00 PM",
                          "Saturday": "9:00 AM - 1:00 PM",
                          "Sunday": "8:00 AM - 2:00 PM",
                        };
                        const entries = Object.entries(officeTimings);

                        if (entries.length === 0) {
                          return <p className="text-xs text-slate-400 italic">No office timing slots added yet. Click &quot;Add Timing Slot&quot; above.</p>;
                        }

                        return entries.map(([dayKey, timeVal], idx) => (
                          <div key={idx} className="flex flex-col sm:flex-row items-center gap-2 rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
                            <div className="w-full sm:w-1/3">
                              <label className="text-[10px] font-bold text-slate-400 block mb-0.5">Days Range</label>
                              <input
                                type="text"
                                placeholder="e.g. Monday-Friday"
                                value={dayKey}
                                onChange={(e) => {
                                  const newDayKey = e.target.value;
                                  setIsDirty(true);
                                  setDatasource((prev: any) => {
                                    const next = { ...prev };
                                    const cUs = { ...(next["contact-us"] || {}) };
                                    const oldTimings = { ...(cUs["office-timings"] || {}) };
                                    const newTimings: Record<string, string> = {};
                                    Object.entries(oldTimings).forEach(([k, v]) => {
                                      if (k === dayKey) {
                                        newTimings[newDayKey] = v as string;
                                      } else {
                                        newTimings[k] = v as string;
                                      }
                                    });
                                    cUs["office-timings"] = newTimings;
                                    next["contact-us"] = cUs;
                                    const summaryText = Object.entries(newTimings).map(([k, v]) => `${k}: ${v}`).join(" | ");
                                    next.footer = { ...(next.footer || {}), officeHours: summaryText };
                                    setJsonText(JSON.stringify(next, null, 2));
                                    return next;
                                  });
                                }}
                                className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold outline-none focus:border-[#1a5d9c]"
                              />
                            </div>
                            <div className="w-full sm:flex-1">
                              <label className="text-[10px] font-bold text-slate-400 block mb-0.5">Operating Hours</label>
                              <input
                                type="text"
                                placeholder="e.g. 7:30 AM - 5:00 PM"
                                value={timeVal}
                                onChange={(e) => {
                                  const newTimeVal = e.target.value;
                                  setIsDirty(true);
                                  setDatasource((prev: any) => {
                                    const next = { ...prev };
                                    const cUs = { ...(next["contact-us"] || {}) };
                                    const timings = { ...(cUs["office-timings"] || {}) };
                                    timings[dayKey] = newTimeVal;
                                    cUs["office-timings"] = timings;
                                    next["contact-us"] = cUs;
                                    const summaryText = Object.entries(timings).map(([k, v]) => `${k}: ${v}`).join(" | ");
                                    next.footer = { ...(next.footer || {}), officeHours: summaryText };
                                    setJsonText(JSON.stringify(next, null, 2));
                                    return next;
                                  });
                                }}
                                className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold outline-none focus:border-[#1a5d9c]"
                              />
                            </div>
                            <button
                              type="button"
                              title="Delete Timing Slot"
                              onClick={() => {
                                setIsDirty(true);
                                setDatasource((prev: any) => {
                                  const next = { ...prev };
                                  const cUs = { ...(next["contact-us"] || {}) };
                                  const timings = { ...(cUs["office-timings"] || {}) };
                                  delete timings[dayKey];
                                  cUs["office-timings"] = timings;
                                  next["contact-us"] = cUs;
                                  const summaryText = Object.entries(timings).map(([k, v]) => `${k}: ${v}`).join(" | ");
                                  next.footer = { ...(next.footer || {}), officeHours: summaryText };
                                  setJsonText(JSON.stringify(next, null, 2));
                                  return next;
                                });
                              }}
                              className="self-end sm:self-center p-1.5 text-slate-400 hover:text-red-600 transition cursor-pointer"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        ));
                      })()}
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Copyright Notice</label>
                    <input
                      type="text"
                      placeholder="e.g. © 2026 Indian Public School. All Rights Reserved."
                      value={datasource?.home?.[0]?.identity?.footer?.copyright ?? datasource?.footer?.copyright ?? ""}
                      onChange={(e) => updateFooterField("copyright", e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Affiliation / Board Registration Text</label>
                    <input
                      type="text"
                      placeholder="e.g. Affiliated to CBSE, New Delhi"
                      value={datasource?.home?.[0]?.identity?.footer?.affiliation ?? datasource?.footer?.affiliation ?? ""}
                      onChange={(e) => updateFooterField("affiliation", e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Facebook URL</label>
                    <input
                      type="text"
                      placeholder="https://facebook.com/..."
                      value={datasource?.home?.[0]?.identity?.footer?.facebook ?? datasource?.footer?.facebook ?? datasource?.["contact-us"]?.["social-media"]?.facebook ?? ""}
                      onChange={(e) => updateFooterField("facebook", e.target.value)}
                      onBlur={(e) => {
                        const val = e.target.value.trim();
                        if (val && !/^https?:\/\//i.test(val)) {
                          updateFooterField("facebook", ensureExternalUrl(val));
                        }
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Instagram URL</label>
                    <input
                      type="text"
                      placeholder="https://instagram.com/..."
                      value={datasource?.home?.[0]?.identity?.footer?.instagram ?? datasource?.footer?.instagram ?? datasource?.["contact-us"]?.["social-media"]?.instagram ?? ""}
                      onChange={(e) => updateFooterField("instagram", e.target.value)}
                      onBlur={(e) => {
                        const val = e.target.value.trim();
                        if (val && !/^https?:\/\//i.test(val)) {
                          updateFooterField("instagram", ensureExternalUrl(val));
                        }
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-500">YouTube Channel URL</label>
                    <input
                      type="text"
                      placeholder="https://youtube.com/..."
                      value={datasource?.home?.[0]?.identity?.footer?.youtube ?? datasource?.footer?.youtube ?? datasource?.["contact-us"]?.["social-media"]?.youtube ?? ""}
                      onChange={(e) => updateFooterField("youtube", e.target.value)}
                      onBlur={(e) => {
                        const val = e.target.value.trim();
                        if (val && !/^https?:\/\//i.test(val)) {
                          updateFooterField("youtube", ensureExternalUrl(val));
                        }
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-500">LinkedIn URL</label>
                    <input
                      type="text"
                      placeholder="https://linkedin.com/..."
                      value={datasource?.home?.[0]?.identity?.footer?.linkedin ?? datasource?.footer?.linkedin ?? datasource?.["contact-us"]?.["social-media"]?.linkedin ?? datasource?.["contact-us"]?.["social-media"]?.linkdin ?? ""}
                      onChange={(e) => updateFooterField("linkedin", e.target.value)}
                      onBlur={(e) => {
                        const val = e.target.value.trim();
                        if (val && !/^https?:\/\//i.test(val)) {
                          updateFooterField("linkedin", ensureExternalUrl(val));
                        }
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Footer Links Manager */}
              {(() => {
                const footerObj = datasource?.home?.[0]?.identity?.footer || datasource?.footer || {};
                const currentCols = Array.isArray(footerObj.columns) && footerObj.columns.length > 0
                  ? footerObj.columns
                  : [
                    {
                      title: "Quick Links",
                      links: [
                        { title: "Home", href: "/" },
                        { title: "About Us", href: "/#about" },
                        { title: "Academics", href: "/#academics" },
                        { title: "Admissions", href: "/admission" },
                        { title: "Contact Us", href: "/#contact" },
                      ],
                    },
                    {
                      title: "Key Pages",
                      links: [
                        { title: "Chairman's Message", href: "/about/chairman-message" },
                        { title: "Principal's Desk", href: "/about/principal-message" },
                        { title: "Campus Life", href: "/#campus-life" },
                        { title: "Gallery", href: "/#gallery" },
                      ],
                    },
                    {
                      title: "Important Links",
                      links: [
                        { title: "Enquiry", href: "/#enquiry" },
                        { title: "Mandatory Disclosure", href: "/mandatory-disclosure" },
                        { title: "Parent Portal", href: "/connectivity/parent-teacher-meeting" },
                      ],
                    },
                  ];

                return (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
                      <div>
                        <h3 className="text-sm font-bold text-[#102a4c] flex items-center gap-2">
                          <i className="bi bi-link-45deg text-[#1a5d9c] text-lg" /> Footer Link Columns (Quick Links Manager)
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">Customize the columns and links displayed in the website footer.</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            updateFooterColumns(() => [
                              {
                                title: "Quick Links",
                                links: [
                                  { title: "Home", href: "/" },
                                  { title: "About Us", href: "/#about" },
                                  { title: "Academics", href: "/#academics" },
                                  { title: "Admissions", href: "/admission" },
                                  { title: "Contact Us", href: "/#contact" },
                                ],
                              },
                              {
                                title: "Key Pages",
                                links: [
                                  { title: "Chairman's Message", href: "/about/chairman-message" },
                                  { title: "Principal's Desk", href: "/about/principal-message" },
                                  { title: "Campus Life", href: "/#campus-life" },
                                  { title: "Gallery", href: "/#gallery" },
                                ],
                              },
                              {
                                title: "Important Links",
                                links: [
                                  { title: "Enquiry", href: "/#enquiry" },
                                  { title: "Mandatory Disclosure", href: "/mandatory-disclosure" },
                                  { title: "Parent Portal", href: "/connectivity/parent-teacher-meeting" },
                                ],
                              },
                            ]);
                          }}
                          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          <i className="bi bi-arrow-counterclockwise mr-1" /> Reset Defaults
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            updateFooterColumns((cols) => [
                              ...cols,
                              { title: "New Column", links: [{ title: "New Link", href: "/" }] }
                            ]);
                          }}
                          className="rounded-xl bg-[#1a5d9c] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#102a4c] transition-colors cursor-pointer"
                        >
                          <i className="bi bi-plus-lg mr-1" /> Add Column
                        </button>
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-1 md:grid-cols-3">
                      {currentCols.map((col: any, colIdx: number) => (
                        <div key={colIdx} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
                          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                            <input
                              type="text"
                              value={col.title || ""}
                              placeholder="Column Title (e.g. Quick Links)"
                              onChange={(e) => {
                                const val = e.target.value;
                                updateFooterColumns((cols) => {
                                  cols[colIdx].title = val;
                                  return cols;
                                });
                              }}
                              className="w-full text-xs font-bold text-[#102a4c] border-b border-transparent hover:border-slate-300 focus:border-[#1a5d9c] outline-none px-1 py-0.5"
                            />
                            <button
                              type="button"
                              title="Delete Column"
                              onClick={() => {
                                updateFooterColumns((cols) => cols.filter((_, idx) => idx !== colIdx));
                              }}
                              className="text-slate-400 hover:text-red-500 p-1 cursor-pointer"
                            >
                              <i className="bi bi-trash text-xs" />
                            </button>
                          </div>

                          <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                            {Array.isArray(col.links) && col.links.map((link: any, linkIdx: number) => {
                              const isMatchedOption =
                                defaultSitePages.some((p) => p.url === link.href) ||
                                menuOptions.some((p) => p.url === link.href);

                              return (
                                <div key={linkIdx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 relative group hover:border-slate-300 transition-colors shadow-2xs">
                                  <div className="flex items-center justify-between gap-2">
                                    <input
                                      type="text"
                                      placeholder="Link Title (e.g. Academics)"
                                      value={link.title || ""}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        updateFooterColumns((cols) => {
                                          cols[colIdx].links[linkIdx].title = val;
                                          return cols;
                                        });
                                      }}
                                      className="w-full text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded-lg px-2.5 py-1 outline-none focus:border-[#1a5d9c]"
                                    />
                                    <button
                                      type="button"
                                      title="Remove Link"
                                      onClick={() => {
                                        updateFooterColumns((cols) => {
                                          cols[colIdx].links = cols[colIdx].links.filter((_: any, idx: number) => idx !== linkIdx);
                                          return cols;
                                        });
                                      }}
                                      className="text-slate-400 hover:text-red-500 text-xs p-1 cursor-pointer shrink-0"
                                    >
                                      <i className="bi bi-x-lg" />
                                    </button>
                                  </div>

                                  <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                      Target URL / Menu Item
                                    </label>
                                    <div className="relative">
                                      <select
                                        value={isMatchedOption ? link.href : "__custom__"}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          if (val !== "__custom__") {
                                            const allItems = [...defaultSitePages, ...menuOptions];
                                            const matched = allItems.find((p) => p.url === val);
                                            updateFooterColumns((cols) => {
                                              cols[colIdx].links[linkIdx].href = val;
                                              if (matched && (!cols[colIdx].links[linkIdx].title || cols[colIdx].links[linkIdx].title === "New Link")) {
                                                cols[colIdx].links[linkIdx].title = matched.title.replace(/\s*\((Section|Page)\)/, "");
                                              }
                                              return cols;
                                            });
                                          }
                                        }}
                                        className="w-full text-[11px] text-slate-700 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 pr-7 outline-none focus:border-[#1a5d9c] cursor-pointer appearance-none font-medium"
                                      >
                                        <option value="__custom__">Custom URL / Manual Input...</option>

                                        <optgroup label="Main Website Sections">
                                          {defaultSitePages.map((page) => (
                                            <option key={page.url} value={page.url}>
                                              {page.title} ({page.url})
                                            </option>
                                          ))}
                                        </optgroup>

                                        {menuOptions.length > 0 && (
                                          <optgroup label="Navigation Menu Items & Pages">
                                            {menuOptions.map((page) => (
                                              <option key={page.url} value={page.url}>
                                                {page.title} ({page.url})
                                              </option>
                                            ))}
                                          </optgroup>
                                        )}
                                      </select>
                                      <i className="bi bi-chevron-down absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-[10px] pointer-events-none" />
                                    </div>

                                    <input
                                      type="text"
                                      placeholder="Target URL (e.g. /#enquiry or /about)"
                                      value={link.href || ""}
                                      disabled={isMatchedOption}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        updateFooterColumns((cols) => {
                                          cols[colIdx].links[linkIdx].href = val;
                                          return cols;
                                        });
                                      }}
                                      className="w-full text-[11px] font-mono text-slate-600 bg-white border border-slate-200 rounded-lg px-2.5 py-1 outline-none focus:border-[#1a5d9c] disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              updateFooterColumns((cols) => {
                                cols[colIdx].links = Array.isArray(cols[colIdx].links) ? cols[colIdx].links : [];
                                cols[colIdx].links.push({ title: "New Link", href: "/" });
                                return cols;
                              });
                            }}
                            className="w-full py-1.5 border border-dashed border-slate-300 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <i className="bi bi-plus text-sm" /> Add Link
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* TAB: WhatsApp */}
          {activeTab === "whatsapp" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
                  <h3 className="text-sm font-bold text-[#102a4c] flex items-center gap-2">
                    <i className="bi bi-whatsapp text-emerald-600 text-lg" /> Floating WhatsApp Chat Widget Configuration
                  </h3>

                  <label className="flex items-center gap-2 cursor-pointer bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-xs">
                    <input
                      type="checkbox"
                      checked={(datasource?.home?.[0]?.identity?.whatsapp?.enabled ?? datasource?.whatsapp?.enabled) !== false}
                      onChange={(e) => updateWhatsAppField("enabled", e.target.checked)}
                      className="size-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-slate-700">Enable Floating WhatsApp Widget</span>
                  </label>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-500">WhatsApp Contact Phone Number (Default: +91 97351 81684)</label>
                    <input
                      type="text"
                      placeholder="e.g. +91 97351 81684"
                      value={datasource?.home?.[0]?.identity?.whatsapp?.phone || datasource?.whatsapp?.phone || "+91 97351 81684"}
                      onChange={(e) => updateWhatsAppField("phone", e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Helpdesk Agent / Desk Name</label>
                    <input
                      type="text"
                      placeholder="e.g. IPS Admissions & Support"
                      value={datasource?.home?.[0]?.identity?.whatsapp?.agentName || datasource?.whatsapp?.agentName || "IPS Admissions & Support"}
                      onChange={(e) => updateWhatsAppField("agentName", e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Agent Role / Subtitle</label>
                    <input
                      type="text"
                      placeholder="e.g. Official Helpdesk"
                      value={datasource?.home?.[0]?.identity?.whatsapp?.agentRole || datasource?.whatsapp?.agentRole || "Official Helpdesk"}
                      onChange={(e) => updateWhatsAppField("agentRole", e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Widget Position on Screen</label>
                    <select
                      value={datasource?.home?.[0]?.identity?.whatsapp?.position || datasource?.whatsapp?.position || "bottom-left"}
                      onChange={(e) => updateWhatsAppField("position", e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-500"
                    >
                      <option value="bottom-left">Bottom Left (Recommended)</option>
                      <option value="bottom-right">Bottom Right (Stacked)</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-bold text-slate-500">Welcome Greeting Message</label>
                    <textarea
                      rows={2}
                      placeholder="Greeting text displayed when visitor opens chat box"
                      value={datasource?.home?.[0]?.identity?.whatsapp?.welcomeMessage || datasource?.whatsapp?.welcomeMessage || "Hello! Welcome to Indian Public School. How can we assist you with admissions or campus details today?"}
                      onChange={(e) => updateWhatsAppField("welcomeMessage", e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none resize-y focus:border-emerald-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-bold text-slate-500">Quick Inquiry Topic Options (Comma Separated)</label>
                    <input
                      type="text"
                      placeholder="Admission Inquiry, Fee Structure, Schedule Campus Visit, General Query"
                      value={
                        Array.isArray(datasource?.home?.[0]?.identity?.whatsapp?.presetMessages)
                          ? datasource.home[0].identity.whatsapp.presetMessages.join(", ")
                          : Array.isArray(datasource?.whatsapp?.presetMessages)
                            ? datasource.whatsapp.presetMessages.join(", ")
                            : "Admission Inquiry, Fee Structure, Schedule Campus Visit, General Query"
                      }
                      onChange={(e) => {
                        const items = e.target.value.split(",").map((s) => s.trim()).filter(Boolean);
                        updateWhatsAppField("presetMessages", items);
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: Pop-Up Banner Studio */}
          {activeTab === "popupBanner" && (
            <div className="space-y-6">
              {/* Settings Card */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
                  <div>
                    <h3 className="text-sm font-bold text-[#102a4c] flex items-center gap-2">
                      <i className="bi bi-window-stack text-[#1a5d9c] text-lg" /> Visitor Pop-Up Announcement Modal Studio
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Configure automated promotional pop-up modal displayed after visitor lands on the site.
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowLivePopUpPreview(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-[#1a5d9c] hover:brightness-110 text-white font-black text-xs px-4 py-2 shadow-md border border-blue-400/40 cursor-pointer active:scale-95 transition-all"
                      title="See exactly how the popup will appear to website visitors before applying changes"
                    >
                      <i className="bi bi-eye-fill text-amber-300 text-sm" />
                      <span>Live Site Popup Preview</span>
                    </button>

                    <label className="flex items-center gap-2 cursor-pointer bg-white px-3.5 py-2 rounded-xl border border-slate-200 shadow-2xs">
                      <input
                        type="checkbox"
                        checked={currentPopupBanner.enabled !== false}
                        onChange={(e) => updatePopupBannerField("enabled", e.target.checked)}
                        className="size-4 rounded text-[#1a5d9c] focus:ring-[#1a5d9c] cursor-pointer"
                      />
                      <span className="text-xs font-bold text-slate-800">Enable Pop-Up Banner (ON/OFF)</span>
                    </label>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">
                      Display Delay Timer (Seconds after page visit)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={60}
                        placeholder="e.g. 3"
                        value={currentPopupBanner.delaySeconds ?? 3}
                        onChange={(e) => updatePopupBannerField("delaySeconds", Math.max(0, parseInt(e.target.value) || 0))}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#1a5d9c]"
                      />
                      <span className="text-xs font-bold text-slate-500 shrink-0">Seconds</span>
                    </div>
                  </div>

                  <div className="flex items-end pb-1">
                    <label className="flex items-center gap-2.5 cursor-pointer bg-white px-3 py-2 rounded-xl border border-slate-200 w-full shadow-2xs">
                      <input
                        type="checkbox"
                        checked={currentPopupBanner.onlyOncePerSession === true}
                        onChange={(e) => updatePopupBannerField("onlyOncePerSession", e.target.checked)}
                        className="size-4 rounded text-[#1a5d9c] focus:ring-[#1a5d9c] cursor-pointer"
                      />
                      <div>
                        <span className="text-xs font-bold text-slate-700 block">Show Once Per Session</span>
                        <span className="text-[10px] text-slate-500 block">Don&apos;t re-open pop-up if visitor dismissed it in current browser session</span>
                      </div>
                    </label>
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="text-[11px] font-bold text-slate-600 block">Pop-Up Modal Title Headline</label>
                    <input
                      type="text"
                      placeholder="Type custom headline (e.g. Enquiry)"
                      value={currentPopupBanner.title ?? ""}
                      onChange={(e) => {
                        updatePopupBannerFields({ title: e.target.value, showTitle: true });
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#1a5d9c]"
                    />
                  </div>

                </div>

                {/* Multi-Image Manager (Images Only) */}
                <div className="space-y-3.5 pt-3 border-t border-slate-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div>
                      <label className="text-xs font-bold text-[#102a4c] flex items-center gap-2">
                        <ImageIcon size={15} className="text-[#1a5d9c]" />
                        <span>Pop-Up Banner Images (Multiple Pages)</span>
                        <span className="rounded-full bg-blue-100 border border-blue-200 px-2.5 py-0.5 text-[10px] font-extrabold text-[#1a5d9c]">
                          {popupBannerImages.length} {popupBannerImages.length === 1 ? "Page" : "Pages"}
                        </span>
                      </label>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Select multiple images from Gallery (images only) or upload from your device. Drag or reorder pages anytime.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <label className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1a5d9c] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#102a4c] transition cursor-pointer shadow-2xs">
                        {uploading ? <Loader2 size={14} className="animate-spin" /> : <UploadCloud size={14} />}
                        <span>{uploading ? "Uploading…" : "Upload Image(s)"}</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          disabled={uploading}
                          className="hidden"
                          onChange={async (e) => {
                            const picked = Array.from(e.target.files || []);
                            e.target.value = "";
                            if (picked.length === 0) return;

                            const { validFiles, error } = validateMultiImageSelection(picked, {
                              contextLabel: "Pop-Up Banner",
                            });
                            if (validFiles.length === 0) {
                              setUploadError(error || "Invalid image selection.");
                              return;
                            }
                            setUploadError(error || "");

                            const uploadedUrls: string[] = [];
                            for (const file of validFiles) {
                              const url = await uploadImage(file, "Others");
                              if (url) uploadedUrls.push(url);
                            }
                            if (uploadedUrls.length > 0) {
                              appendPopupBannerImages(uploadedUrls);
                            }
                          }}
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => setIsPopupGalleryOpen(true)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 transition cursor-pointer shadow-2xs"
                      >
                        <ImageIcon size={14} className="text-amber-600" />
                        <span>Select Images from Gallery</span>
                      </button>

                      {popupBannerImages.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            if (popupBannerImages.length === 1 || window.confirm(`Remove all ${popupBannerImages.length} pop-up banner images?`)) {
                              updatePopupBannerImages([]);
                            }
                          }}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 transition cursor-pointer shadow-2xs"
                          title="Clear all selected images"
                        >
                          <Trash2 size={13} />
                          <span className="hidden sm:inline">Clear All</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {popupBannerImages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-white/80 px-4 py-8 text-center">
                      <div className="grid size-12 place-items-center rounded-2xl bg-blue-50 text-[#1a5d9c] mb-2.5 border border-blue-100">
                        <ImageIcon size={22} />
                      </div>
                      <p className="text-xs font-bold text-slate-700">No Pop-Up Banner images selected yet</p>
                      <p className="text-[11px] text-slate-500 mt-1 max-w-md">
                        Click &ldquo;Select Images from Gallery&rdquo; to pick one or multiple poster images, or upload directly from your device.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                      {popupBannerImages.map((rawUrl, idx) => {
                        const resolved = getAssetUrl(rawUrl) || rawUrl;
                        const isBeingDragged = popupDraggedIdx === idx;
                        const isDragTarget = popupDragOverIdx === idx && popupDraggedIdx !== null && popupDraggedIdx !== idx;
                        return (
                          <div
                            key={`${rawUrl}-${idx}`}
                            draggable
                            onDragStart={(e) => popupDragHandlers.onDragStart(e, idx)}
                            onDragOver={(e) => popupDragHandlers.onDragOver(e, idx)}
                            onDragLeave={(e) => popupDragHandlers.onDragLeave(e, idx)}
                            onDrop={(e) => popupDragHandlers.onDrop(e, idx)}
                            onDragEnd={popupDragHandlers.onDragEnd}
                            className={`group relative flex flex-col overflow-hidden rounded-2xl border-2 bg-white transition-all cursor-grab active:cursor-grabbing shadow-2xs ${
                              isBeingDragged ? "opacity-40 scale-95 border-amber-400" : ""
                            } ${
                              isDragTarget
                                ? "border-[#1a5d9c] ring-2 ring-[#1a5d9c]/30 shadow-md"
                                : "border-slate-200 hover:border-blue-300 hover:shadow-md"
                            }`}
                          >
                            <div className="relative aspect-[4/3] w-full bg-slate-950 flex items-center justify-center overflow-hidden p-1.5">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={resolved}
                                alt=""
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 h-full w-full object-cover scale-110 blur-xl opacity-35"
                              />
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={resolved}
                                alt={`Pop-Up Page ${idx + 1}`}
                                className="relative z-[1] h-full w-full object-contain pointer-events-none transition-transform duration-300 group-hover:scale-[1.03]"
                              />
                              <span
                                className={`absolute top-2 left-2 z-[2] inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold shadow-md ${
                                  idx === 0
                                    ? "bg-amber-400 text-slate-950"
                                    : "bg-slate-900/85 text-white border border-white/20"
                                }`}
                              >
                                <GripVertical size={10} />
                                <span>{idx === 0 ? "Page 1 (First)" : `Page ${idx + 1}`}</span>
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-1 border-t border-slate-100 bg-slate-50/80 px-2.5 py-2">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => movePopupBannerImage(idx, idx - 1)}
                                  className="grid size-7 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-blue-50 hover:text-[#1a5d9c] disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer"
                                  title="Move Earlier"
                                >
                                  <ArrowLeft size={13} />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === popupBannerImages.length - 1}
                                  onClick={() => movePopupBannerImage(idx, idx + 1)}
                                  className="grid size-7 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-blue-50 hover:text-[#1a5d9c] disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer"
                                  title="Move Later"
                                >
                                  <ArrowRight size={13} />
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() => removePopupBannerImage(idx)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2 py-1 text-[10px] font-bold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                                title="Remove image"
                              >
                                <Trash2 size={12} />
                                <span>Remove</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* PAGE TURN ANIMATION & TIMING SETTINGS */}
                <div className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 via-blue-50/50 to-white p-4 sm:p-5 space-y-4 shadow-2xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-indigo-100">
                    <div>
                      <h4 className="text-xs font-black text-[#102a4c] flex items-center gap-2">
                        <BookOpen size={15} className="text-indigo-600" />
                        <span>Page Turn Slideshow &amp; Animation Controls</span>
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Set how many seconds after each page turns to the next image, and turn the 3D page-turn animation Active or Inactive.
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-extrabold border w-fit shrink-0 ${
                        currentPopupBanner.pageTurnAnimation !== false
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      <Sparkles size={11} />
                      <span>
                        Turn Animation: {currentPopupBanner.pageTurnAnimation !== false ? "Active" : "Inactive"}
                      </span>
                    </span>
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                    {/* 1. 3D Page Turn Animation Active / Inactive Toggle */}
                    <div className="rounded-xl border border-slate-200 bg-white p-3.5 flex items-center justify-between gap-3 shadow-2xs">
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-[#102a4c] block">
                          Page Turn Animation
                        </span>
                        <span className="text-[10px] text-slate-500 leading-snug block mt-0.5">
                          {currentPopupBanner.pageTurnAnimation !== false
                            ? "Active — 3D book page-flip effect when changing images."
                            : "Inactive — Simple switch with no page-turn animation."}
                        </span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={currentPopupBanner.pageTurnAnimation !== false}
                        onClick={() =>
                          updatePopupBannerField("pageTurnAnimation", currentPopupBanner.pageTurnAnimation === false)
                        }
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          currentPopupBanner.pageTurnAnimation !== false ? "bg-emerald-600" : "bg-slate-300"
                        }`}
                        title="Toggle Page Turn Animation Active / Inactive"
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                            currentPopupBanner.pageTurnAnimation !== false ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>

                    {/* 2. Auto Turn Pages Toggle */}
                    <div className="rounded-xl border border-slate-200 bg-white p-3.5 flex items-center justify-between gap-3 shadow-2xs">
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-[#102a4c] block">
                          Auto Turn Pages
                        </span>
                        <span className="text-[10px] text-slate-500 leading-snug block mt-0.5">
                          {currentPopupBanner.pageTurnEnabled !== false
                            ? "Automatically turns to next image on timer."
                            : "Paused — Visitors turn pages manually with arrows."}
                        </span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={currentPopupBanner.pageTurnEnabled !== false}
                        onClick={() =>
                          updatePopupBannerField("pageTurnEnabled", currentPopupBanner.pageTurnEnabled === false)
                        }
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          currentPopupBanner.pageTurnEnabled !== false ? "bg-[#1a5d9c]" : "bg-slate-300"
                        }`}
                        title="Toggle Auto Page Turning ON / OFF"
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                            currentPopupBanner.pageTurnEnabled !== false ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>

                    {/* 3. Turn Page After X Seconds */}
                    <div
                      className={`rounded-xl border border-slate-200 bg-white p-3.5 space-y-2 shadow-2xs sm:col-span-2 lg:col-span-1 transition-opacity ${
                        currentPopupBanner.pageTurnEnabled === false ? "opacity-55" : ""
                      }`}
                    >
                      <label className="text-xs font-bold text-[#102a4c] flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5">
                          <Clock size={13} className="text-[#1a5d9c]" /> Turn Page After
                        </span>
                        <span className="text-[11px] font-extrabold text-[#1a5d9c]">
                          {currentPopupBanner.pageTurnIntervalSeconds ?? 4}s
                        </span>
                      </label>

                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          max={60}
                          disabled={currentPopupBanner.pageTurnEnabled === false}
                          value={currentPopupBanner.pageTurnIntervalSeconds ?? 4}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            updatePopupBannerField(
                              "pageTurnIntervalSeconds",
                              Number.isFinite(val) ? Math.min(60, Math.max(1, val)) : 4,
                            );
                          }}
                          className="w-20 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-[#1a5d9c] disabled:cursor-not-allowed"
                        />
                        <span className="text-[11px] font-semibold text-slate-500">Seconds</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1 pt-0.5">
                        {[2, 3, 4, 5, 8, 10].map((sec) => {
                          const isCurrent = (currentPopupBanner.pageTurnIntervalSeconds ?? 4) === sec;
                          return (
                            <button
                              key={sec}
                              type="button"
                              disabled={currentPopupBanner.pageTurnEnabled === false}
                              onClick={() => updatePopupBannerField("pageTurnIntervalSeconds", sec)}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer disabled:cursor-not-allowed ${
                                isCurrent
                                  ? "bg-[#1a5d9c] text-white shadow-2xs"
                                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                              }`}
                            >
                              {sec}s
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {popupBannerImages.length <= 1 && (
                    <div className="rounded-xl border border-blue-200/70 bg-white/80 px-3.5 py-2.5 text-[11px] font-medium text-slate-600 flex items-center gap-2">
                      <BookOpen size={14} className="text-[#1a5d9c] shrink-0" />
                      <span>
                        Tip: Add <strong>2 or more images</strong> above to preview and display the multi-page turn effect on the website.
                      </span>
                    </div>
                  )}
                </div>

                {/* POP-UP BANNER STYLE CONCEPT SELECTOR */}
                <div className="rounded-2xl border border-blue-200/90 bg-blue-50/60 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-[#102a4c] flex items-center gap-2">
                      <i className="bi bi-palette-fill text-[#1a5d9c] text-sm" /> Choose Pop-Up Design Style Concept
                    </label>
                    <span className="text-[10px] font-bold text-[#1a5d9c] bg-blue-100 px-2.5 py-0.5 rounded-full border border-blue-200">
                      6 Design Styles Available (Default + 5 Concepts)
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {[
                      {
                        id: "card",
                        title: "Default Classic",
                        subtitle: "Standard Poster Card (80% Cover)",
                        desc: "Classic dark poster card with bottom action bar & enquiry button.",
                        badgeBg: "bg-slate-200 text-slate-800 border-slate-300 font-bold",
                        icon: "bi-card-image"
                      },
                      {
                        id: "concept1",
                        title: "Concept 1",
                        subtitle: "Neon Glassmorphic (80% Cover)",
                        desc: "Luminous blue neon border, dark navy backdrop, 100% full poster visible.",
                        badgeBg: "bg-blue-900 text-blue-200 border-blue-500/50",
                        icon: "bi-bounding-box-circles"
                      },
                      {
                        id: "concept2",
                        title: "Concept 2",
                        subtitle: "Dark Navy Side-by-Side (Picture Layout)",
                        desc: "Dark navy card, full poster on left, centered fields & blue/red action buttons.",
                        badgeBg: "bg-blue-900 text-blue-200 border-blue-500/50",
                        icon: "bi-layout-split"
                      },
                      {
                        id: "concept3",
                        title: "Concept 3",
                        subtitle: "Split Poster + Form (80% Cover)",
                        desc: "Poster on left, embedded quick enquiry form on right, 100% full poster visible.",
                        badgeBg: "bg-emerald-900 text-emerald-200 border-emerald-500/50",
                        icon: "bi-card-heading"
                      },
                      {
                        id: "concept4",
                        title: "Concept 4",
                        subtitle: "Golden Luxury Glass Showcase",
                        desc: "Ultra-pretty luxury dark glass card, glowing golden trophy badge & gold frame.",
                        badgeBg: "bg-amber-500/20 text-amber-800 border-amber-400 font-black",
                        icon: "bi-trophy-fill"
                      },
                      {
                        id: "flipbook",
                        title: "Concept 5",
                        subtitle: "Book Flipbook (Left-Spine Turn)",
                        desc: "White-framed book with left turning spine line, 3D page flip & bottom scrubber.",
                        badgeBg: "bg-indigo-900 text-indigo-100 border-indigo-500/60 font-black",
                        icon: "bi-book-half"
                      },
                    ].map((styleOption) => {
                      const currentStyle = datasource?.home?.[0]?.identity?.popupBanner?.bannerStyle ?? datasource?.popupBanner?.bannerStyle ?? "concept1";
                      const isSelected = currentStyle === styleOption.id;
                      return (
                        <button
                          key={styleOption.id}
                          type="button"
                          onClick={() => updatePopupBannerField("bannerStyle", styleOption.id)}
                          className={`relative p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 group ${isSelected
                            ? "bg-white border-[#1a5d9c] ring-2 ring-[#1a5d9c]/30 shadow-md scale-[1.01]"
                            : "bg-white/80 border-slate-200 hover:border-blue-300 hover:bg-white shadow-2xs"
                            }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="text-xs font-black text-[#102a4c] flex items-center gap-1.5">
                              <i className={`bi ${styleOption.icon} text-[#1a5d9c]`} />
                              {styleOption.title}
                            </span>
                            {isSelected && (
                              <span className="size-5 rounded-full bg-[#1a5d9c] text-white flex items-center justify-center text-[10px] shrink-0 font-bold">
                                ✓
                              </span>
                            )}
                          </div>
                          <div>
                            <span className="text-[11px] font-bold text-slate-800 block">{styleOption.subtitle}</span>
                            <span className="text-[10px] text-slate-500 leading-snug block mt-0.5">{styleOption.desc}</span>
                          </div>
                          <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-md border w-fit ${styleOption.badgeBg}`}>
                            {styleOption.id.toUpperCase()}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

              </div>

              {/* Cloudinary Gallery Modal Integration (Images Only + Multi-Select) */}
              <CloudinaryGalleryModal
                isOpen={isPopupGalleryOpen}
                onClose={() => setIsPopupGalleryOpen(false)}
                fileTypeFilter="image"
                multiSelect
                existingUrls={popupBannerImages}
                onSelectImages={(urls) => {
                  appendPopupBannerImages(urls);
                  setIsPopupGalleryOpen(false);
                }}
                onSelectImage={(url) => {
                  appendPopupBannerImages([url]);
                  setIsPopupGalleryOpen(false);
                }}
                title="Select Pop-Up Banner Images (Images Only)"
              />
            </div>
          )}

          {/* TAB: Hero */}
          {activeTab === "hero" && (
            <HomeHeroTab
              homeObj={homeObj}
              updateHome={updateHome}
              uploadImage={uploadImage}
              uploading={uploading}
              onUploadError={setUploadError}
            />
          )}

          {/* TAB: Quick Cards */}
          {activeTab === "quickCards" && (
            <HomeQuickCardsTab
              homeObj={homeObj}
              updateHome={updateHome}
              moveTopArrayItem={moveTopArrayItem}
              uploadImage={uploadImage}
              menuOptions={menuOptions}
              onOpenGallery={openGalleryPicker}
            />
          )}

          {/* TAB: Section 1 */}
          {activeTab === "sec1" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 space-y-4">
                <h3 className="text-sm font-bold text-[#102a4c] flex items-center gap-2">
                  <i className="bi bi-building text-[#1a5d9c]" /> Section 1: About Our School
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Section Title</label>
                    <input
                      type="text"
                      value={homeObj["section-1"]?.[0]?.heading || ""}
                      onChange={(e) => {
                        const sec = [...(homeObj["section-1"] || [{}])];
                        sec[0] = { ...sec[0], heading: e.target.value };
                        updateHome((prev) => ({ ...prev, "section-1": sec }));
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Sub Heading</label>
                    <input
                      type="text"
                      value={homeObj["section-1"]?.[0]?.subHeading || ""}
                      onChange={(e) => {
                        const sec = [...(homeObj["section-1"] || [{}])];
                        sec[0] = { ...sec[0], subHeading: e.target.value };
                        updateHome((prev) => ({ ...prev, "section-1": sec }));
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Description Paragraph 1</label>
                    <textarea
                      rows={3}
                      value={homeObj["section-1"]?.[0]?.description?.[0] || ""}
                      onChange={(e) => {
                        const sec = [...(homeObj["section-1"] || [{}])];
                        const desc = [...(sec[0].description || ["", ""])];
                        desc[0] = e.target.value;
                        sec[0] = { ...sec[0], description: desc };
                        updateHome((prev) => ({ ...prev, "section-1": sec }));
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Description Paragraph 2</label>
                    <textarea
                      rows={3}
                      value={homeObj["section-1"]?.[0]?.description?.[1] || ""}
                      onChange={(e) => {
                        const sec = [...(homeObj["section-1"] || [{}])];
                        const desc = [...(sec[0].description || ["", ""])];
                        desc[1] = e.target.value;
                        sec[0] = { ...sec[0], description: desc };
                        updateHome((prev) => ({ ...prev, "section-1": sec }));
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none"
                    />
                  </div>
                </div>

                {/* Mission & Vision Cards */}
                <div className="space-y-3 pt-2 border-t border-slate-200/80">
                  <div>
                    <label className="text-xs font-bold text-[#102a4c] flex items-center gap-1.5">
                      <Target size={14} className="text-[#1a5d9c]" /> Mission &amp; Vision Cards (2)
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Configure Our Mission (Card #1) and Our Vision (Card #2) with titles, descriptions, and consistent icon upload/gallery selection.
                    </p>
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-2">
                    {sec1Cards.map((card: any, idx: number) => {
                      const iconUrl = card.icoUrl || "";
                      const isUploading = uploadingCard === `sec1-${idx}`;

                      return (
                        <div key={idx} className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5 shadow-2xs">
                          {/* Card header */}
                          <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                            <span className="text-[11px] font-bold text-[#1a5d9c] flex items-center gap-1.5">
                              <span className="flex size-4 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-[#1a5d9c]">
                                {idx + 1}
                              </span>
                              {idx === 0 ? "Our Mission (Card #1)" : "Our Vision (Card #2)"}
                            </span>
                          </div>

                          {/* Card Title */}
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-600 block">Title / Heading</label>
                            <input
                              type="text"
                              placeholder="Title (e.g. Our Mission)"
                              value={card.heading || ""}
                              onChange={(e) => updateSec1Card(idx, { heading: e.target.value })}
                              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-[#1a5d9c]"
                            />
                          </div>

                          {/* Card Description */}
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-600 block">Description</label>
                            <textarea
                              rows={3}
                              placeholder="Description"
                              value={card.description || ""}
                              onChange={(e) => updateSec1Card(idx, { description: e.target.value })}
                              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 leading-relaxed outline-none focus:border-[#1a5d9c]"
                            />
                          </div>

                          {/* Icon / Media Upload Consistent Form */}
                          <div className="space-y-1.5 pt-1 border-t border-slate-100">
                            <div className="flex items-center justify-between">
                              <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                                <ImageIcon size={12} className="text-[#1a5d9c]" /> Card Icon / Image
                              </label>
                              {iconUrl && (
                                <button
                                  type="button"
                                  onClick={() => updateSec1Card(idx, { icoUrl: "" })}
                                  className="text-[10px] text-red-500 hover:text-red-700 flex items-center gap-0.5 font-medium"
                                >
                                  <X size={11} /> Clear Icon
                                </button>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              {/* Preview thumbnail */}
                              <div
                                className="size-10 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-amber-50/70 grid place-items-center shadow-2xs"
                                title={iconUrl ? "Custom Icon" : idx === 0 ? "Default Target Icon" : "Default Compass Icon"}
                              >
                                <CardIconPreview
                                  src={iconUrl}
                                  alt="Icon"
                                  fallback={
                                    idx === 0 ? (
                                      <Target size={18} className="text-amber-700" />
                                    ) : idx === 1 ? (
                                      <Compass size={18} className="text-amber-700" />
                                    ) : (
                                      <ImageIcon size={18} className="text-slate-400" />
                                    )
                                  }
                                />
                              </div>

                              {/* URL input */}
                              <input
                                type="text"
                                readOnly
                                placeholder="Pick via Gallery or Upload"
                                value={iconUrl}
                                className="flex-1 min-w-0 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 text-xs text-slate-500 outline-none cursor-not-allowed select-all font-mono truncate"
                              />

                              {/* Consistent Upload Button */}
                              <label className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1a5d9c] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#102a4c] transition cursor-pointer shrink-0 shadow-2xs">
                                {isUploading ? (
                                  <Loader2 size={13} className="animate-spin" />
                                ) : (
                                  <UploadCloud size={13} />
                                )}
                                <span>{isUploading ? "Uploading…" : "Upload"}</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  disabled={isUploading}
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                      setUploadingCard(`sec1-${idx}`);
                                      try {
                                        const url = await uploadImage(file, "Others", "mission-vision");
                                        if (url) {
                                          updateSec1Card(idx, { icoUrl: url });
                                        }
                                      } catch (err) {
                                        console.error("Failed to upload icon:", err);
                                      } finally {
                                        setUploadingCard(null);
                                        e.target.value = "";
                                      }
                                    }
                                  }}
                                  className="hidden"
                                />
                              </label>

                              {/* Consistent Gallery Button */}
                              <button
                                type="button"
                                onClick={() => {
                                  openGalleryPicker((url) => {
                                    updateSec1Card(idx, { icoUrl: url });
                                  }, `Choose Icon for ${card.heading || "Card"}`);
                                }}
                                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer shrink-0 shadow-2xs"
                                title="Pick icon from Cloudinary Gallery"
                              >
                                <ImageIcon size={13} className="text-amber-500" />
                                <span>Gallery</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Section 1 Action Button (Discover Our Story) */}
                <div className="space-y-3 pt-3 border-t border-slate-200/80">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <label className="text-xs font-bold text-[#102a4c] flex items-center gap-1.5">
                        <LinkIcon size={14} className="text-[#1a5d9c]" /> Section Action Button ("Discover Our Story")
                      </label>
                      <p className="text-[11px] text-slate-500">
                        Configure the call-to-action button displayed under About Our School. Choose destination directly from web menu items or toggle visibility.
                      </p>
                    </div>

                    {/* Toggle Button Visibility */}
                    <div className="flex items-center gap-2 self-start sm:self-auto">
                      <span className="text-[11px] font-bold text-slate-600">Button Status:</span>
                      <button
                        type="button"
                        onClick={() => {
                          const currentShow = homeObj["section-1"]?.[0]?.btnLinkText?.show !== false;
                          const sec = [...(homeObj["section-1"] || [{}])];
                          sec[0] = {
                            ...sec[0],
                            btnLinkText: {
                              show: !currentShow,
                              text: sec[0].btnLinkText?.text ?? "Discover Our Story",
                              url: sec[0].btnLinkText?.url ?? "/about/school-establishment",
                            },
                          };
                          updateHome((prev) => ({ ...prev, "section-1": sec }));
                        }}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${homeObj["section-1"]?.[0]?.btnLinkText?.show !== false ? "bg-[#1a5d9c]" : "bg-slate-300"
                          }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${homeObj["section-1"]?.[0]?.btnLinkText?.show !== false ? "translate-x-4" : "translate-x-0"
                            }`}
                        />
                      </button>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${homeObj["section-1"]?.[0]?.btnLinkText?.show !== false
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-slate-100 text-slate-500 border border-slate-200"
                          }`}
                      >
                        {homeObj["section-1"]?.[0]?.btnLinkText?.show !== false ? "Enabled" : "Disabled"}
                      </span>
                    </div>
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                    {/* 1. Button Label */}
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">
                        Button Label
                      </label>
                      <input
                        type="text"
                        placeholder="Discover Our Story"
                        value={homeObj["section-1"]?.[0]?.btnLinkText?.text ?? "Discover Our Story"}
                        onChange={(e) => {
                          const sec = [...(homeObj["section-1"] || [{}])];
                          sec[0] = {
                            ...sec[0],
                            btnLinkText: {
                              show: sec[0].btnLinkText?.show !== false,
                              url: sec[0].btnLinkText?.url ?? "/about/school-establishment",
                              text: e.target.value,
                            },
                          };
                          updateHome((prev) => ({ ...prev, "section-1": sec }));
                        }}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-[#1a5d9c] shadow-2xs hover:border-slate-300 transition"
                      />
                      <p className="text-[10px] text-slate-400 mt-1">
                        Label displayed on the button (e.g. Discover Our Story)
                      </p>
                    </div>

                    {/* 2. Web Menu Items Dropdown (No limitation to choose) */}
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1 flex items-center justify-between">
                        <span>Web Menu Item Destination</span>
                        <span className="text-[10px] font-bold text-[#1a5d9c]">
                          Select from Web Menus
                        </span>
                      </label>
                      <div className="relative">
                        <select
                          value={homeObj["section-1"]?.[0]?.btnLinkText?.url ?? "/about/school-establishment"}
                          onChange={(e) => {
                            const newUrl = e.target.value;
                            const sec = [...(homeObj["section-1"] || [{}])];
                            sec[0] = {
                              ...sec[0],
                              btnLinkText: {
                                show: sec[0].btnLinkText?.show !== false,
                                text: sec[0].btnLinkText?.text ?? "Discover Our Story",
                                url: newUrl,
                              },
                            };
                            updateHome((prev) => ({ ...prev, "section-1": sec }));
                          }}
                          className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-3 py-2 pr-8 text-xs font-semibold text-slate-800 outline-none focus:border-[#1a5d9c] cursor-pointer shadow-2xs hover:border-slate-300 transition"
                        >
                          <option value="">-- Choose Destination Menu Item --</option>
                          {Object.entries(webMenuGroups).map(([groupName, items]) => (
                            <optgroup key={groupName} label={groupName}>
                              {items.map((opt, optIdx) => (
                                <option key={`${groupName}-${opt.url}-${optIdx}`} value={opt.url}>
                                  {opt.fullPath} ({opt.url})
                                </option>
                              ))}
                            </optgroup>
                          ))}
                          {homeObj["section-1"]?.[0]?.btnLinkText?.url &&
                            !allMenuUrls.has(homeObj["section-1"]?.[0]?.btnLinkText?.url) && (
                              <optgroup label="Current Custom Path">
                                <option value={homeObj["section-1"]?.[0]?.btnLinkText?.url}>
                                  Current: {homeObj["section-1"]?.[0]?.btnLinkText?.url}
                                </option>
                              </optgroup>
                            )}
                        </select>
                        <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1">
                        Select any web menu item, submenu, or section page
                      </p>
                    </div>

                    {/* 3. Target URL / Route (Disabled input) */}
                    <div className="sm:col-span-2 lg:col-span-1">
                      <label className="text-[11px] font-bold text-slate-600 block mb-1 flex items-center justify-between">
                        <span className="flex items-center gap-1 text-slate-500">
                          <Lock size={12} className="text-slate-400" />
                          <span>Target URL / Route</span>
                        </span>
                        <span className="text-[10px] font-bold text-slate-500 bg-slate-200/80 px-1.5 py-0.5 rounded">
                          Disabled
                        </span>
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          disabled
                          readOnly
                          placeholder="/about/school-establishment"
                          value={homeObj["section-1"]?.[0]?.btnLinkText?.url ?? "/about/school-establishment"}
                          className="w-full rounded-xl border border-slate-200 bg-slate-100/90 px-3 py-2 pr-8 text-xs font-mono font-medium text-slate-600 outline-none cursor-not-allowed select-none"
                          title="Direct path input is disabled. Select a menu item from the dropdown to update this path."
                        />
                        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" title="Field is locked">
                          <Lock size={13} />
                        </div>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1">
                        Auto-assigned from menu dropdown above (read-only)
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: Section 2 */}
          {activeTab === "sec2" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#102a4c] flex items-center gap-2">
                    <i className="bi bi-bar-chart-fill text-[#1a5d9c]" /> Section 2: Key Statistics Counters ({(homeObj["section-2"] || []).length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => addTopArrayItem("section-2", { count: "100+", heading: "New Stat", "sub-heading": "Stat description" })}
                    className="flex items-center gap-1 rounded-xl bg-[#1a5d9c] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#102a4c]"
                  >
                    <Plus size={14} /> Add Stat Counter
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  {(Array.isArray(homeObj["section-2"]) ? homeObj["section-2"] : []).map((stat: any, idx: number) => (
                    <div key={idx} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2 shadow-2xs">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-1">
                        <span className="text-[11px] font-bold text-slate-400">Stat #{idx + 1}</span>
                        <div className="flex items-center gap-1">
                          <button type="button" onClick={() => moveTopArrayItem("section-2", idx, "up")} disabled={idx === 0} className="text-slate-400 hover:text-slate-700 disabled:opacity-30">
                            <ArrowUp size={12} />
                          </button>
                          <button type="button" onClick={() => moveTopArrayItem("section-2", idx, "down")} disabled={idx === homeObj["section-2"].length - 1} className="text-slate-400 hover:text-slate-700 disabled:opacity-30">
                            <ArrowDown size={12} />
                          </button>
                          <button type="button" onClick={() => deleteTopArrayItem("section-2", idx)} className="text-red-500 hover:text-red-700">
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                      <input
                        type="text"
                        placeholder="Count (e.g. 1000+)"
                        value={stat.count || ""}
                        onChange={(e) => {
                          const stats = [...(homeObj["section-2"] || [])];
                          stats[idx] = { ...stats[idx], count: e.target.value };
                          updateHome((prev) => ({ ...prev, "section-2": stats }));
                        }}
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-[#1a5d9c] outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Heading"
                        value={stat.heading || ""}
                        onChange={(e) => {
                          const stats = [...(homeObj["section-2"] || [])];
                          stats[idx] = { ...stats[idx], heading: e.target.value };
                          updateHome((prev) => ({ ...prev, "section-2": stats }));
                        }}
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: Section 3 */}
          {activeTab === "sec3" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h3 className="text-sm font-bold text-[#102a4c] flex items-center gap-2">
                    <i className="bi bi-star-fill text-[#1a5d9c]" /> Section 3: Why Choose IPS ({(homeObj["section-3"]?.[0]?.cardItem || []).length} Cards)
                  </h3>
                  <button
                    type="button"
                    onClick={() => addItemToSection("section-3", { heading: "New Commitment", description: "Commitment details", icoUrl: "BookOpenCheck" })}
                    className="flex items-center gap-1 rounded-xl bg-[#1a5d9c] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#102a4c]"
                  >
                    <Plus size={14} /> Add Commitment Card
                  </button>
                </div>

                {/* Section Header Controls */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Eyebrow / Section Title</label>
                    <input
                      type="text"
                      value={homeObj["section-3"]?.[0]?.heading || ""}
                      onChange={(e) => {
                        const sec3 = [...(homeObj["section-3"] || [{}])];
                        sec3[0] = { ...sec3[0], heading: e.target.value };
                        updateHome((prev) => ({ ...prev, "section-3": sec3 }));
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-[#1a5d9c]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Main Heading</label>
                    <input
                      type="text"
                      value={homeObj["section-3"]?.[0]?.mainHeading || ""}
                      onChange={(e) => {
                        const sec3 = [...(homeObj["section-3"] || [{}])];
                        sec3[0] = { ...sec3[0], mainHeading: e.target.value };
                        updateHome((prev) => ({ ...prev, "section-3": sec3 }));
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#1a5d9c]"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {(Array.isArray(homeObj["section-3"]?.[0]?.cardItem) ? homeObj["section-3"][0].cardItem : []).map((card: any, idx: number) => {
                    const currentIcon = card.icoUrl || "";

                    return (
                      <div key={idx} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5 shadow-2xs">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-1">
                          <span className="text-[11px] font-bold text-slate-400">Card #{idx + 1}</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveItemInSection("section-3", idx, "up")}
                              disabled={idx === 0}
                              className="text-slate-400 hover:text-slate-700 disabled:opacity-30"
                            >
                              <ArrowUp size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveItemInSection("section-3", idx, "down")}
                              disabled={idx === (homeObj["section-3"]?.[0]?.cardItem || []).length - 1}
                              className="text-slate-400 hover:text-slate-700 disabled:opacity-30"
                            >
                              <ArrowDown size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteItemFromSection("section-3", idx)}
                              className="text-red-500 hover:text-red-700"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Card Heading / Feature Title</label>
                          <input
                            type="text"
                            placeholder="Feature Title (e.g. CBSE Curriculum)"
                            value={card.heading || card.title || ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              const sec3 = [...(homeObj["section-3"] || [{}])];
                              const cards = [...(sec3[0].cardItem || [])];
                              cards[idx] = { ...cards[idx], heading: val, title: val };
                              sec3[0] = { ...sec3[0], cardItem: cards };
                              updateHome((prev) => ({ ...prev, "section-3": sec3 }));
                            }}
                            className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold outline-none focus:border-[#1a5d9c]"
                          />
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Card Description</label>
                          <textarea
                            rows={2}
                            placeholder="Feature Description"
                            value={card.description || ""}
                            onChange={(e) => {
                              const sec3 = [...(homeObj["section-3"] || [{}])];
                              const cards = [...(sec3[0].cardItem || [])];
                              cards[idx] = { ...cards[idx], description: e.target.value };
                              sec3[0] = { ...sec3[0], cardItem: cards };
                              updateHome((prev) => ({ ...prev, "section-3": sec3 }));
                            }}
                            className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-[#1a5d9c]"
                          />
                        </div>

                        {/* Card Icon (Image Upload) - Same as Quick Card */}
                        <div className="space-y-1.5 rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
                          <label className="text-[11px] font-bold text-slate-700 flex items-center justify-between">
                            <span className="flex items-center gap-1.5">
                              <ImageIcon size={13} className="text-[#1a5d9c]" /> Icon Image
                            </span>
                            {currentIcon ? (
                              <button
                                type="button"
                                onClick={() => {
                                  const sec3 = [...(homeObj["section-3"] || [{}])];
                                  const cards = [...(sec3[0].cardItem || [])];
                                  const nextCard = { ...cards[idx], icoUrl: "" };
                                  delete nextCard.icon;
                                  delete nextCard.imageUrl;
                                  delete nextCard.fileUrl;
                                  cards[idx] = nextCard;
                                  sec3[0] = { ...sec3[0], cardItem: cards };
                                  updateHome((prev) => ({ ...prev, "section-3": sec3 }));
                                }}
                                className="text-[10px] text-red-500 hover:text-red-700 flex items-center gap-0.5"
                              >
                                <X size={11} /> Clear Icon
                              </button>
                            ) : null}
                          </label>

                          <div className="flex items-center gap-2">
                            {/* Thumbnail Preview */}
                            <div className="size-9 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 grid place-items-center shadow-2xs">
                              <CardIconPreview src={currentIcon} alt="Icon Preview" />
                            </div>

                            {/* Upload & Gallery Buttons */}
                            <div className="flex flex-1 items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  openGalleryPicker((url) => {
                                    const sec3 = [...(homeObj["section-3"] || [{}])];
                                    const cards = [...(sec3[0].cardItem || [])];
                                    const nextCard = { ...cards[idx], icoUrl: url };
                                    delete nextCard.icon;
                                    delete nextCard.imageUrl;
                                    delete nextCard.fileUrl;
                                    cards[idx] = nextCard;
                                    sec3[0] = { ...sec3[0], cardItem: cards };
                                    updateHome((prev) => ({ ...prev, "section-3": sec3 }));
                                  }, "Choose Card Icon from Gallery");
                                }}
                                className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 transition shadow-2xs cursor-pointer"
                                title="Pick icon from Cloudinary Gallery"
                              >
                                <ImageIcon size={13} className="text-amber-600" />
                                <span>Gallery</span>
                              </button>

                              <label className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:border-slate-300 transition shadow-2xs">
                                <UploadCloud size={13} className="text-[#1a5d9c]" />
                                <span>{uploadingCard === `sec3-${idx}` ? "Uploading..." : "Upload"}</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  disabled={uploadingCard === `sec3-${idx}`}
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                      setUploadingCard(`sec3-${idx}`);
                                      try {
                                        const url = await uploadImage(file);
                                        if (url) {
                                          const sec3 = [...(homeObj["section-3"] || [{}])];
                                          const cards = [...(sec3[0].cardItem || [])];
                                          const nextCard = { ...cards[idx], icoUrl: url };
                                          delete nextCard.icon;
                                          delete nextCard.imageUrl;
                                          delete nextCard.fileUrl;
                                          cards[idx] = nextCard;
                                          sec3[0] = { ...sec3[0], cardItem: cards };
                                          updateHome((prev) => ({ ...prev, "section-3": sec3 }));
                                        }
                                      } catch (err) {
                                        console.error("Failed to upload icon:", err);
                                      } finally {
                                        setUploadingCard(null);
                                        e.target.value = "";
                                      }
                                    }
                                  }}
                                  className="hidden"
                                />
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB: Section 4 */}
          {activeTab === "sec4" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h3 className="text-sm font-bold text-[#102a4c] flex items-center gap-2">
                    <i className="bi bi-book-fill text-[#1a5d9c]" /> Section 4: Academic Journey Stages ({(homeObj["section-4"]?.[0]?.cardItem || []).length} Stages)
                  </h3>
                  <button
                    type="button"
                    onClick={() => addItemToSection("section-4", { heading: "Grade X – XII", mainHeading: "New Stage", description: "Stage curriculum details" })}
                    className="flex items-center gap-1 rounded-xl bg-[#1a5d9c] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#102a4c]"
                  >
                    <Plus size={14} /> Add Academic Stage
                  </button>
                </div>

                {/* Section Header Controls */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Eyebrow / Section Title</label>
                    <input
                      type="text"
                      value={homeObj["section-4"]?.[0]?.heading || ""}
                      onChange={(e) => {
                        const sec4 = [...(homeObj["section-4"] || [{}])];
                        sec4[0] = { ...sec4[0], heading: e.target.value };
                        updateHome((prev) => ({ ...prev, "section-4": sec4 }));
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-[#1a5d9c]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Main Heading</label>
                    <input
                      type="text"
                      value={homeObj["section-4"]?.[0]?.mainHeading || ""}
                      onChange={(e) => {
                        const sec4 = [...(homeObj["section-4"] || [{}])];
                        sec4[0] = { ...sec4[0], mainHeading: e.target.value };
                        updateHome((prev) => ({ ...prev, "section-4": sec4 }));
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#1a5d9c]"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {(Array.isArray(homeObj["section-4"]?.[0]?.cardItem) ? homeObj["section-4"][0].cardItem : []).map((stage: any, idx: number) => {
                    return (
                      <div key={idx} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5 shadow-2xs">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-1">
                          <span className="text-[11px] font-bold text-slate-400">Stage #{idx + 1}</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveItemInSection("section-4", idx, "up")}
                              disabled={idx === 0}
                              className="text-slate-400 hover:text-slate-700 disabled:opacity-30"
                            >
                              <ArrowUp size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveItemInSection("section-4", idx, "down")}
                              disabled={idx === (homeObj["section-4"]?.[0]?.cardItem || []).length - 1}
                              className="text-slate-400 hover:text-slate-700 disabled:opacity-30"
                            >
                              <ArrowDown size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteItemFromSection("section-4", idx)}
                              className="text-red-500 hover:text-red-700"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="Grade range"
                            value={stage.heading || ""}
                            onChange={(e) => {
                              const sec4 = [...(homeObj["section-4"] || [{}])];
                              const stages = [...(sec4[0].cardItem || [])];
                              stages[idx] = { ...stages[idx], heading: e.target.value };
                              sec4[0] = { ...sec4[0], cardItem: stages };
                              updateHome((prev) => ({ ...prev, "section-4": sec4 }));
                            }}
                            className="w-1/2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold outline-none focus:border-[#1a5d9c]"
                          />
                          <input
                            type="text"
                            placeholder="Stage title"
                            value={stage.mainHeading || stage.title || ""}
                            onChange={(e) => {
                              const sec4 = [...(homeObj["section-4"] || [{}])];
                              const stages = [...(sec4[0].cardItem || [])];
                              stages[idx] = { ...stages[idx], mainHeading: e.target.value, title: e.target.value };
                              sec4[0] = { ...sec4[0], cardItem: stages };
                              updateHome((prev) => ({ ...prev, "section-4": sec4 }));
                            }}
                            className="w-1/2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#1a5d9c] outline-none focus:border-[#1a5d9c]"
                          />
                        </div>
                        <textarea
                          rows={2}
                          placeholder="Curriculum & stage details"
                          value={stage.description || ""}
                          onChange={(e) => {
                            const sec4 = [...(homeObj["section-4"] || [{}])];
                            const stages = [...(sec4[0].cardItem || [])];
                            stages[idx] = { ...stages[idx], description: e.target.value };
                            sec4[0] = { ...sec4[0], cardItem: stages };
                            updateHome((prev) => ({ ...prev, "section-4": sec4 }));
                          }}
                          className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-[#1a5d9c]"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB: Section 6 */}
          {activeTab === "sec6" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h3 className="text-sm font-bold text-[#102a4c] flex items-center gap-2">
                    <i className="bi bi-building-fill text-[#1a5d9c]" /> Section 5: Campus Infrastructure Cards ({(homeObj["section-6"]?.[0]?.cardItem || []).length} Cards)
                  </h3>
                  <button
                    type="button"
                    onClick={() => addItemToSection("section-6", { title: "New Facility", description: "Facility features", fileUrl: "" })}
                    className="flex items-center gap-1 rounded-xl bg-[#1a5d9c] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#102a4c]"
                  >
                    <Plus size={14} /> Add Facility Card
                  </button>
                </div>

                {/* Section Header Controls */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Eyebrow / Section Title</label>
                    <input
                      type="text"
                      value={homeObj["section-6"]?.[0]?.heading || ""}
                      onChange={(e) => {
                        const sec6 = [...(homeObj["section-6"] || [{}])];
                        sec6[0] = { ...sec6[0], heading: e.target.value };
                        updateHome((prev) => ({ ...prev, "section-6": sec6 }));
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-[#1a5d9c]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Main Heading</label>
                    <input
                      type="text"
                      value={homeObj["section-6"]?.[0]?.mainHeading || ""}
                      onChange={(e) => {
                        const sec6 = [...(homeObj["section-6"] || [{}])];
                        sec6[0] = { ...sec6[0], mainHeading: e.target.value };
                        updateHome((prev) => ({ ...prev, "section-6": sec6 }));
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#1a5d9c]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-500">Section Description</label>
                  <textarea
                    rows={2}
                    value={
                      Array.isArray(homeObj["section-6"]?.[0]?.description)
                        ? homeObj["section-6"][0].description[0] || ""
                        : homeObj["section-6"]?.[0]?.description || ""
                    }
                    onChange={(e) => {
                      const sec6 = [...(homeObj["section-6"] || [{}])];
                      sec6[0] = { ...sec6[0], description: [e.target.value] };
                      updateHome((prev) => ({ ...prev, "section-6": sec6 }));
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#1a5d9c]"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {(Array.isArray(homeObj["section-6"]?.[0]?.cardItem) ? homeObj["section-6"][0].cardItem : []).map((infra: any, idx: number) => {
                    const cardImgUrl = infra.fileUrl || "";
                    const displayImgUrl = cardImgUrl ? getAssetUrl(cardImgUrl) : "";
                    const isCardUploading = uploadingCard === `sec6-${idx}`;

                    return (
                      <div key={idx} className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3 shadow-2xs">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                          <span className="text-[11px] font-bold text-slate-400">Facility #{idx + 1}</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveItemInSection("section-6", idx, "up")}
                              disabled={idx === 0}
                              className="text-slate-400 hover:text-slate-700 disabled:opacity-30 p-1"
                              title="Move up"
                            >
                              <ArrowUp size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveItemInSection("section-6", idx, "down")}
                              disabled={idx === (homeObj["section-6"]?.[0]?.cardItem || []).length - 1}
                              className="text-slate-400 hover:text-slate-700 disabled:opacity-30 p-1"
                              title="Move down"
                            >
                              <ArrowDown size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteItemFromSection("section-6", idx)}
                              className="text-red-500 hover:text-red-700 p-1"
                              title="Delete facility card"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Facility Title</label>
                          <input
                            type="text"
                            value={infra.title || infra.heading || ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              const sec6 = [...(homeObj["section-6"] || [{}])];
                              const cards = [...(sec6[0].cardItem || [])];
                              cards[idx] = { ...cards[idx], title: val, heading: val };
                              sec6[0] = { ...sec6[0], cardItem: cards };
                              updateHome((prev) => ({ ...prev, "section-6": sec6 }));
                            }}
                            className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold outline-none focus:border-[#1a5d9c]"
                            placeholder="e.g. Science Labs"
                          />
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Subtitle / Feature Description</label>
                          <input
                            type="text"
                            value={infra["sub-title"] || infra.description || ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              const sec6 = [...(homeObj["section-6"] || [{}])];
                              const cards = [...(sec6[0].cardItem || [])];
                              cards[idx] = { ...cards[idx], "sub-title": val, description: val };
                              sec6[0] = { ...sec6[0], cardItem: cards };
                              updateHome((prev) => ({ ...prev, "section-6": sec6 }));
                            }}
                            className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-[#1a5d9c]"
                            placeholder="e.g. Physics, chemistry and biology labs."
                          />
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Image Path / URL (Disabled)</label>
                          <input
                            type="text"
                            value={cardImgUrl}
                            disabled
                            readOnly
                            placeholder="No image attached"
                            className="w-full rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-mono text-slate-500 cursor-not-allowed outline-none select-all"
                          />
                        </div>

                        {/* Linked Image Preview & Actions */}
                        <div className="space-y-2 pt-1">
                          <label className="text-[10px] font-bold text-slate-500 block">Attached Facility Image</label>
                          {cardImgUrl ? (
                            <div className="relative h-36 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-900 group shadow-2xs">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={displayImgUrl}
                                alt={infra.title || "Campus Facility"}
                                onError={(e) => {
                                  e.currentTarget.onerror = null;
                                  e.currentTarget.src = getAssetUrl("/Album/ClassRoom.webp") || "/assets/Settings/Home/hero-campus.png";
                                }}
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                              <div className="absolute top-2 left-2 rounded-md bg-black/65 backdrop-blur-md px-2 py-0.5 text-[10px] font-bold text-white flex items-center gap-1 shadow-sm">
                                <ImageIcon size={10} className="text-amber-400" /> Attached Image
                              </div>
                              <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    openGalleryPicker((url) => {
                                      const sec6 = [...(homeObj["section-6"] || [{}])];
                                      const cards = [...(sec6[0].cardItem || [])];
                                      const nextCard = { ...cards[idx], fileUrl: url };
                                      delete nextCard.imageUrl;
                                      delete nextCard.icoUrl;
                                      cards[idx] = nextCard;
                                      sec6[0] = { ...sec6[0], cardItem: cards };
                                      updateHome((prev) => ({ ...prev, "section-6": sec6 }));
                                    }, `Choose Image for ${infra.title || "Facility"}`);
                                  }}
                                  className="rounded-md bg-amber-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-amber-700 flex items-center gap-1 shadow-sm cursor-pointer"
                                >
                                  <ImageIcon size={11} /> Gallery
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const sec6 = [...(homeObj["section-6"] || [{}])];
                                    const cards = [...(sec6[0].cardItem || [])];
                                    const nextCard = { ...cards[idx], fileUrl: "" };
                                    delete nextCard.imageUrl;
                                    delete nextCard.icoUrl;
                                    cards[idx] = nextCard;
                                    sec6[0] = { ...sec6[0], cardItem: cards };
                                    updateHome((prev) => ({ ...prev, "section-6": sec6 }));
                                  }}
                                  className="rounded-md bg-rose-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-rose-700 flex items-center gap-1 shadow-sm cursor-pointer"
                                >
                                  <Trash2 size={11} /> Remove
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex h-24 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 text-slate-400">
                              <ImageIcon size={20} className="text-slate-300 mb-1" />
                              <span className="text-[11px] font-medium">No image attached</span>
                            </div>
                          )}

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                openGalleryPicker((url) => {
                                  const sec6 = [...(homeObj["section-6"] || [{}])];
                                  const cards = [...(sec6[0].cardItem || [])];
                                  const nextCard = { ...cards[idx], fileUrl: url };
                                  delete nextCard.imageUrl;
                                  delete nextCard.icoUrl;
                                  cards[idx] = nextCard;
                                  sec6[0] = { ...sec6[0], cardItem: cards };
                                  updateHome((prev) => ({ ...prev, "section-6": sec6 }));
                                }, `Choose Image for ${infra.title || "Facility"}`);
                              }}
                              className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-amber-300 bg-amber-50 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100 transition-colors shadow-2xs"
                              title="Choose existing photo from Cloudinary Gallery"
                            >
                              <ImageIcon size={13} className="text-amber-600" /> Choose from Gallery
                            </button>

                            <label className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 bg-slate-50 py-1.5 text-[11px] font-bold text-[#1a5d9c] hover:bg-blue-50 transition-colors">
                              {isCardUploading ? (
                                <>
                                  <Loader2 size={13} className="animate-spin text-[#1a5d9c]" /> Uploading...
                                </>
                              ) : (
                                <>
                                  <UploadCloud size={13} /> {cardImgUrl ? "Change Upload" : "Upload Image"}
                                </>
                              )}
                              <input
                                type="file"
                                accept="image/*"
                                disabled={isCardUploading}
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    setUploadingCard(`sec6-${idx}`);
                                    try {
                                      const url = await uploadImage(file);
                                      if (url) {
                                        const sec6 = [...(homeObj["section-6"] || [{}])];
                                        const cards = [...(sec6[0].cardItem || [])];
                                        const nextCard = { ...cards[idx], fileUrl: url };
                                        delete nextCard.imageUrl;
                                        delete nextCard.icoUrl;
                                        cards[idx] = nextCard;
                                        sec6[0] = { ...sec6[0], cardItem: cards };
                                        updateHome((prev) => ({ ...prev, "section-6": sec6 }));
                                      }
                                    } finally {
                                      setUploadingCard(null);
                                      e.target.value = "";
                                    }
                                  }
                                }}
                                className="hidden"
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB: Section 7 */}
          {activeTab === "sec7" && (() => {
            const sec7Data = homeObj["section-7"]?.[0] || {};
            const cardsList: Array<{ title?: string; heading?: string; fileUrl: string }> = Array.isArray(sec7Data.cardItem)
              ? sec7Data.cardItem
              : [];
            const descText = Array.isArray(sec7Data.description)
              ? sec7Data.description[0] || ""
              : typeof sec7Data.description === "string"
                ? sec7Data.description
                : "";

            return (
              <div className="space-y-5">
                <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h3 className="text-sm font-bold text-[#102a4c] flex items-center gap-2">
                      <i className="bi bi-people-fill text-[#1a5d9c]" /> Section 6: Student Life Showcase
                    </h3>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-[#1a5d9c] border border-blue-100">
                      {cardsList.length} {cardsList.length === 1 ? "Image" : "Images"} configured
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">Eyebrow / Sub-Heading</label>
                      <input
                        type="text"
                        placeholder="e.g. Student Life"
                        value={sec7Data.heading || ""}
                        onChange={(e) => {
                          const sec7 = [...(homeObj["section-7"] || [{}])];
                          sec7[0] = { ...sec7[0], heading: e.target.value };
                          updateHome((prev) => ({ ...prev, "section-7": sec7 }));
                        }}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-[#1a5d9c]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">Main Heading</label>
                      <input
                        type="text"
                        placeholder="e.g. A day here is never quiet"
                        value={sec7Data.mainHeading || ""}
                        onChange={(e) => {
                          const sec7 = [...(homeObj["section-7"] || [{}])];
                          sec7[0] = { ...sec7[0], mainHeading: e.target.value };
                          updateHome((prev) => ({ ...prev, "section-7": sec7 }));
                        }}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#1a5d9c]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Section Description</label>
                    <textarea
                      rows={2}
                      placeholder="e.g. Assemblies, house matches, rehearsals, science fairs and quiet reading corners..."
                      value={descText}
                      onChange={(e) => {
                        const sec7 = [...(homeObj["section-7"] || [{}])];
                        sec7[0] = { ...sec7[0], description: [e.target.value] };
                        updateHome((prev) => ({ ...prev, "section-7": sec7 }));
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-[#1a5d9c] resize-none"
                    />
                  </div>
                </div>

                {/* Section 7 Images Grid Editor (Matches Pop-Up Banner) */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-100">
                    <div>
                      <label className="text-xs font-bold text-[#102a4c] flex items-center gap-2">
                        <ImageIcon size={15} className="text-[#1a5d9c]" />
                        <span>Student Life Showcase Photos (Multiple Photos)</span>
                        <span className="rounded-full bg-blue-100 border border-blue-200 px-2.5 py-0.5 text-[10px] font-extrabold text-[#1a5d9c]">
                          {cardsList.length} {cardsList.length === 1 ? "Photo" : "Photos"}
                        </span>
                      </label>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Select multiple images from Gallery (images only) or upload from your device. Drag or reorder photos anytime.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <label className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1a5d9c] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#102a4c] transition cursor-pointer shadow-2xs">
                        {uploading ? <Loader2 size={14} className="animate-spin" /> : <UploadCloud size={14} />}
                        <span>{uploading ? "Uploading…" : "Upload Image(s)"}</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          disabled={uploading}
                          className="hidden"
                          onChange={async (e) => {
                            const picked = Array.from(e.target.files || []);
                            e.target.value = "";
                            if (picked.length === 0) return;

                            const { validFiles, error } = validateMultiImageSelection(picked, {
                              contextLabel: "Student Life",
                            });
                            if (validFiles.length === 0) {
                              setUploadError(error || "Invalid image selection.");
                              return;
                            }
                            setUploadError(error || "");

                            const uploadedUrls: string[] = [];
                            const titlesByUrl: Record<string, string> = {};
                            for (const file of validFiles) {
                              const url = await uploadImage(file, "Others");
                              if (url) {
                                uploadedUrls.push(url);
                                titlesByUrl[url.trim()] =
                                  file.name
                                    .replace(/\.[^/.]+$/, "")
                                    .replace(/[-_]/g, " ")
                                    .trim() || "Gallery Photo";
                              }
                            }
                            if (uploadedUrls.length > 0) {
                              appendSec7Images(uploadedUrls, titlesByUrl);
                            }
                          }}
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => {
                          setSec7ReplaceIdx(null);
                          setIsSec7GalleryOpen(true);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 transition cursor-pointer shadow-2xs"
                      >
                        <ImageIcon size={14} className="text-amber-600" />
                        <span>Select Images from Gallery</span>
                      </button>

                      {cardsList.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            if (cardsList.length === 1 || window.confirm(`Remove all ${cardsList.length} Student Life photos?`)) {
                              clearSec7Images();
                            }
                          }}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 transition cursor-pointer shadow-2xs"
                          title="Clear all selected photos"
                        >
                          <Trash2 size={13} />
                          <span className="hidden sm:inline">Clear All</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {cardsList.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-white/80 px-4 py-8 text-center">
                      <div className="grid size-12 place-items-center rounded-2xl bg-blue-50 text-[#1a5d9c] mb-2.5 border border-blue-100">
                        <ImageIcon size={22} />
                      </div>
                      <p className="text-xs font-bold text-slate-700">No Student Life images selected yet</p>
                      <p className="text-[11px] text-slate-500 mt-1 max-w-md">
                        Click &ldquo;Select Images from Gallery&rdquo; to pick one or multiple showcase photos, or upload directly from your device.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {cardsList.map((card, cardIdx) => {
                        const resolved = card.fileUrl ? getAssetUrl(card.fileUrl) || card.fileUrl : "";
                        const isBeingDragged = sec7DraggedIdx === cardIdx;
                        const isDragTarget = sec7DragOverIdx === cardIdx && sec7DraggedIdx !== null && sec7DraggedIdx !== cardIdx;
                        return (
                          <div
                            key={`${card.fileUrl || "card"}-${cardIdx}`}
                            draggable={sec7InputActiveIdx !== cardIdx}
                            onDragStart={(e) => sec7DragHandlers.onDragStart(e, cardIdx)}
                            onDragOver={(e) => sec7DragHandlers.onDragOver(e, cardIdx)}
                            onDragLeave={(e) => sec7DragHandlers.onDragLeave(e, cardIdx)}
                            onDrop={(e) => sec7DragHandlers.onDrop(e, cardIdx)}
                            onDragEnd={sec7DragHandlers.onDragEnd}
                            className={`group relative flex flex-col overflow-hidden rounded-2xl border-2 bg-white transition-all cursor-grab active:cursor-grabbing shadow-2xs ${
                              isBeingDragged ? "opacity-40 scale-95 border-amber-400" : ""
                            } ${
                              isDragTarget
                                ? "border-[#1a5d9c] ring-2 ring-[#1a5d9c]/30 shadow-md"
                                : "border-slate-200 hover:border-blue-300 hover:shadow-md"
                            }`}
                          >
                            <div className="relative aspect-[4/3] w-full bg-slate-950 flex items-center justify-center overflow-hidden p-1.5">
                              {resolved ? (
                                <>
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={resolved}
                                    alt=""
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-0 h-full w-full object-cover scale-110 blur-xl opacity-35"
                                  />
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={resolved}
                                    alt={card.title || card.heading || `Student Life ${cardIdx + 1}`}
                                    onError={(e) => {
                                      e.currentTarget.onerror = null;
                                      e.currentTarget.src = "/assets/Settings/Home/hero-campus.png";
                                    }}
                                    className="relative z-[1] h-full w-full object-contain pointer-events-none transition-transform duration-300 group-hover:scale-[1.03]"
                                  />
                                </>
                              ) : (
                                <div className="pointer-events-none flex h-full w-full items-center justify-center text-xs text-slate-400">
                                  No image
                                </div>
                              )}
                              <span
                                className={`absolute top-2 left-2 z-[2] inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold shadow-md ${
                                  cardIdx === 0
                                    ? "bg-amber-400 text-slate-950"
                                    : "bg-slate-900/85 text-white border border-white/20"
                                }`}
                              >
                                <GripVertical size={10} />
                                <span>{cardIdx === 0 ? "Photo 1 (First)" : `Photo ${cardIdx + 1}`}</span>
                              </span>
                            </div>

                            <div
                              className="p-2.5 border-t border-slate-100 bg-white"
                              onMouseEnter={() => setSec7InputActiveIdx(cardIdx)}
                              onMouseLeave={() => setSec7InputActiveIdx((prev) => (prev === cardIdx ? null : prev))}
                            >
                              <input
                                type="text"
                                placeholder="Image Caption / Title"
                                value={card.title || card.heading || ""}
                                onFocus={() => setSec7InputActiveIdx(cardIdx)}
                                onBlur={() => setSec7InputActiveIdx((prev) => (prev === cardIdx ? null : prev))}
                                onChange={(e) => {
                                  const sec7 = [...(homeObj["section-7"] || [{}])];
                                  const cards = [...(sec7[0].cardItem || [])];
                                  cards[cardIdx] = { ...cards[cardIdx], title: e.target.value };
                                  sec7[0] = { ...sec7[0], cardItem: cards };
                                  updateHome((prev) => ({ ...prev, "section-7": sec7 }));
                                }}
                                className="w-full cursor-text rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#1a5d9c] focus:bg-white"
                              />
                            </div>

                            <div className="flex items-center justify-between gap-1 border-t border-slate-100 bg-slate-50/80 px-2.5 py-2">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={cardIdx === 0}
                                  onClick={() => moveSec7Card(cardIdx, cardIdx - 1)}
                                  className="grid size-7 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-blue-50 hover:text-[#1a5d9c] disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer"
                                  title="Move Earlier"
                                >
                                  <ArrowLeft size={13} />
                                </button>
                                <button
                                  type="button"
                                  disabled={cardIdx === cardsList.length - 1}
                                  onClick={() => moveSec7Card(cardIdx, cardIdx + 1)}
                                  className="grid size-7 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-blue-50 hover:text-[#1a5d9c] disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer"
                                  title="Move Later"
                                >
                                  <ArrowRight size={13} />
                                </button>
                                <label
                                  className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-white px-2 py-1 text-[10px] font-bold text-[#1a5d9c] hover:bg-blue-50 transition cursor-pointer"
                                  title="Upload replacement image"
                                >
                                  <UploadCloud size={12} />
                                  <span>Upload</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    disabled={uploading}
                                    onChange={async (e) => {
                                      const file = e.target.files?.[0];
                                      e.target.value = "";
                                      if (!file) return;
                                      const { validFiles, error } = validateMultiImageSelection([file], {
                                        contextLabel: "Student Life",
                                      });
                                      if (validFiles.length === 0) {
                                        setUploadError(error || "Invalid image selection.");
                                        return;
                                      }
                                      setUploadError("");
                                      const url = await uploadImage(validFiles[0], "Others");
                                      if (url) {
                                        replaceSec7CardImage(cardIdx, url);
                                      }
                                    }}
                                    className="hidden"
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSec7ReplaceIdx(cardIdx);
                                    setIsSec7GalleryOpen(true);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-900 hover:bg-amber-100 transition cursor-pointer"
                                  title="Pick replacement image from Gallery"
                                >
                                  <ImageIcon size={12} className="text-amber-600" />
                                  <span>Gallery</span>
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() => removeSec7Card(cardIdx)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2 py-1 text-[10px] font-bold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                                title="Remove photo"
                              >
                                <Trash2 size={12} />
                                <span>Remove</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Cloudinary Gallery Modal for Student Life (Images Only + Multi-Select) */}
                <CloudinaryGalleryModal
                  isOpen={isSec7GalleryOpen}
                  onClose={() => {
                    setIsSec7GalleryOpen(false);
                    setSec7ReplaceIdx(null);
                  }}
                  fileTypeFilter="image"
                  multiSelect={sec7ReplaceIdx === null}
                  existingUrls={sec7Images}
                  onSelectImages={(urls) => {
                    if (sec7ReplaceIdx !== null) {
                      if (urls[0]) replaceSec7CardImage(sec7ReplaceIdx, urls[0]);
                    } else {
                      appendSec7Images(urls);
                    }
                    setIsSec7GalleryOpen(false);
                    setSec7ReplaceIdx(null);
                  }}
                  onSelectImage={(url) => {
                    if (sec7ReplaceIdx !== null) {
                      replaceSec7CardImage(sec7ReplaceIdx, url);
                    } else {
                      appendSec7Images([url]);
                    }
                    setIsSec7GalleryOpen(false);
                    setSec7ReplaceIdx(null);
                  }}
                  title={
                    sec7ReplaceIdx !== null
                      ? `Replace Photo #${sec7ReplaceIdx + 1} (Images Only)`
                      : "Select Student Life Images (Images Only)"
                  }
                />
              </div>
            );
          })()}

          {/* TAB: Video Setup */}
          {activeTab === "video" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5 shadow-xs">
                <div className="flex items-center justify-between flex-wrap gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="text-sm font-bold text-[#102a4c] flex items-center gap-2">
                      <i className="bi bi-camera-video-fill text-[#1a5d9c]" /> Campus Introduction Video
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Automated video setup for home section. Select or upload your intro video.
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
                    Automated Video Mode
                  </span>
                </div>

                {(() => {
                  const secVid = homeObj["section-video"]?.[0] || {};
                  const sec8 = homeObj["section-8"]?.[0] || {};
                  const DEFAULT_VIDEO = "/Videos/file_feszan.mp4";
                  let videoUrlVal = secVid.videoUrl || sec8.videoUrl;
                  if (!videoUrlVal || videoUrlVal === "/IPSIntroVideo.mp4" || videoUrlVal === "/Videos/IPSIntroVideo.mp4") {
                    videoUrlVal = DEFAULT_VIDEO;
                  }

                  const updateVideoData = (updates: Record<string, any>) => {
                    updateHome((prev) => {
                      const prevVid = prev["section-video"]?.[0] || {};
                      const prevSec8 = prev["section-8"]?.[0] || {};
                      const newVid = { ...prevVid, ...updates };
                      delete newVid.introFileUrl;
                      const newSec8 = { ...prevSec8, ...updates };
                      delete newSec8.introFileUrl;
                      return {
                        ...prev,
                        "section-video": [newVid],
                        "section-8": [newSec8],
                      };
                    });
                  };

                  const eyebrowVal = secVid.eyebrow || sec8.videoEyebrow || "Discover IPS";
                  const titleVal = secVid.title || secVid.heading || sec8.videoTitle || "Experience life at Indian Public School";
                  const descVal = secVid.description || sec8.videoDescription || "Take a look at the campus, learning spaces and student life.";
                  const autoPlayVal = secVid.autoPlay ?? sec8.autoPlay ?? true;
                  const loopVal = secVid.loop ?? sec8.loop ?? true;
                  const mutedVal = secVid.muted ?? sec8.muted ?? true;
                  const controlsVal = secVid.controls ?? sec8.controls ?? true;

                  return (
                    <div className="space-y-5">
                      {/* Video Main Title Settings */}
                      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs space-y-4">
                        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                          <div className="grid size-8 place-items-center rounded-lg bg-[#1a5d9c]/10 text-[#1a5d9c]">
                            <i className="bi bi-fonts text-base" />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-slate-800">Main Title Above Video</h4>
                            <p className="text-[11px] text-slate-500">Displayed prominently above the video player on the homepage</p>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                            <span>Video Main Title</span>
                            <span className="text-[10px] text-slate-400 font-normal">Displayed above video</span>
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Experience Life at Indian Public School"
                            value={secVid.title || secVid.heading || sec8.videoTitle || ""}
                            onChange={(e) => updateVideoData({ title: e.target.value, heading: e.target.value, videoTitle: e.target.value })}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-xs font-bold text-slate-800 outline-none focus:border-[#1a5d9c] focus:bg-white focus:ring-1 focus:ring-[#1a5d9c] transition shadow-2xs"
                          />
                        </div>
                      </div>

                      {/* Video File Selection Box */}
                      <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                        <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                          Active Intro Video File URL
                        </label>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                          <input
                            type="text"
                            disabled
                            readOnly
                            placeholder="e.g. https://res.cloudinary.com/.../IPSIntroVideo.mp4"
                            value={videoUrlVal}
                            onChange={(e) => updateVideoData({ videoUrl: e.target.value })}
                            className="flex-1 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 cursor-not-allowed px-3.5 py-2.5 text-xs font-mono outline-none shadow-2xs select-all"
                          />

                          <div className="flex items-center gap-2 shrink-0 flex-wrap">
                            {/* Option 1: Choose from Gallery */}
                            <button
                              type="button"
                              onClick={() => setGalleryPickerTarget("introVideo")}
                              className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-500 hover:bg-amber-600 text-white px-4 py-2.5 text-xs font-bold transition shadow-xs cursor-pointer"
                            >
                              <ImageIcon size={16} /> Choose from Gallery
                            </button>

                            {/* Option 2: Upload from Local Device */}
                            <label className="flex items-center justify-center gap-1.5 rounded-xl bg-[#1a5d9c] hover:bg-[#102a4c] text-white px-4 py-2.5 text-xs font-bold transition shadow-xs cursor-pointer">
                              {uploadingCard === "video" ? <Loader2 size={16} className="animate-spin" /> : <UploadCloud size={16} />}
                              <span>Upload from Local</span>
                              <input
                                type="file"
                                accept="video/mp4,video/webm,video/*"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = "";
                                  if (file) {
                                    setUploadingCard("video");
                                    try {
                                      const url = await uploadImage(file, "Videos");
                                      if (url) {
                                        updateVideoData({ videoUrl: url });
                                      }
                                    } catch (err) {
                                      console.error("Video upload failed:", err);
                                    } finally {
                                      setUploadingCard(null);
                                    }
                                  }
                                }}
                                className="hidden"
                              />
                            </label>

                            {/* Delete Button */}
                            {videoUrlVal && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (confirm("Are you sure you want to remove the intro video?")) {
                                    updateVideoData({ videoUrl: "" });
                                  }
                                }}
                                className="flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-bold text-red-600 hover:bg-red-100 transition cursor-pointer"
                                title="Remove Video"
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Live Video Preview */}
                      {videoUrlVal && (
                        <div className="space-y-2 max-w-xl">
                          <div className="flex items-center justify-between gap-2">
                            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                              Live Automated Video Preview
                            </label>
                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                              {videoUrlVal.includes("cloudinary.com") ? "Hosted on Cloudinary" : "Active Video Asset"}
                            </span>
                          </div>
                          <div
                            className="relative w-full aspect-video overflow-hidden rounded-2xl bg-slate-900 shadow-md isolate"
                            style={{ transform: "translateZ(0)", WebkitMaskImage: "-webkit-radial-gradient(white, black)" }}
                          >
                            <video
                              key={videoUrlVal}
                              controls
                              autoPlay
                              muted
                              loop
                              playsInline
                              className="block h-full w-full object-cover rounded-[inherit]"
                            >
                              <source src={videoUrlVal} type="video/mp4" />
                              Your browser does not support the video tag.
                            </video>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* TAB: Section 8 */}
          {activeTab === "sec8" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h3 className="text-sm font-bold text-[#102a4c] flex items-center gap-2">
                    <i className="bi bi-mortarboard-fill text-[#1a5d9c]" /> Section 7: Our Courses ({(homeObj["section-8"]?.[0]?.cardItem || []).length} Level Cards)
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        openGalleryPicker((url) => {
                          const currentCards = [...(homeObj["section-8"]?.[0]?.cardItem || [])];
                          currentCards.push({ title: "New Level", description: "Course level details", fileUrl: url });
                          const sec8 = [...(homeObj["section-8"] || [{}])];
                          sec8[0] = { ...sec8[0], cardItem: currentCards };
                          updateHome((prev) => ({ ...prev, "section-8": sec8 }));
                        }, "Select Photo for Course Level from Gallery");
                      }}
                      className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 transition shadow-2xs"
                    >
                      <ImageIcon size={14} className="text-amber-600" /> Choose from Gallery
                    </button>
                    <button
                      type="button"
                      onClick={() => addItemToSection("section-8", { title: "New Level", description: "Course level details", fileUrl: "" })}
                      className="flex items-center gap-1 rounded-xl bg-[#1a5d9c] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#102a4c]"
                    >
                      <Plus size={14} /> Add Course Level
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {(Array.isArray(homeObj["section-8"]?.[0]?.cardItem) ? homeObj["section-8"][0].cardItem : []).map((course: any, idx: number) => {
                    const cardImgUrl = course.fileUrl || "";
                    const isCardUploading = uploadingCard === `sec8-${idx}`;

                    return (
                      <div key={idx} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5 shadow-2xs">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-1">
                          <span className="text-[11px] font-bold text-slate-400">Course Level #{idx + 1}</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveItemInSection("section-8", idx, "up")}
                              disabled={idx === 0}
                              className="text-slate-400 hover:text-slate-700 disabled:opacity-30"
                            >
                              <ArrowUp size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveItemInSection("section-8", idx, "down")}
                              disabled={idx === (homeObj["section-8"]?.[0]?.cardItem || []).length - 1}
                              className="text-slate-400 hover:text-slate-700 disabled:opacity-30"
                            >
                              <ArrowDown size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteItemFromSection("section-8", idx)}
                              className="text-red-500 hover:text-red-700"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Course Level Title</label>
                          <input
                            type="text"
                            value={course.title || course.heading || ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              const sec8 = [...(homeObj["section-8"] || [{}])];
                              const cards = [...(sec8[0].cardItem || [])];
                              cards[idx] = { ...cards[idx], title: val, heading: val };
                              sec8[0] = { ...sec8[0], cardItem: cards };
                              updateHome((prev) => ({ ...prev, "section-8": sec8 }));
                            }}
                            className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold outline-none focus:border-[#1a5d9c]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Course Description</label>
                          <textarea
                            rows={2}
                            value={course.description || ""}
                            onChange={(e) => {
                              const sec8 = [...(homeObj["section-8"] || [{}])];
                              const cards = [...(sec8[0].cardItem || [])];
                              cards[idx] = { ...cards[idx], description: e.target.value };
                              sec8[0] = { ...sec8[0], cardItem: cards };
                              updateHome((prev) => ({ ...prev, "section-8": sec8 }));
                            }}
                            className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs outline-none focus:border-[#1a5d9c]"
                          />
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Image Path / URL (Disabled)</label>
                          <input
                            type="text"
                            value={cardImgUrl}
                            disabled
                            readOnly
                            placeholder="No image attached"
                            className="w-full rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-mono text-slate-500 cursor-not-allowed outline-none select-all"
                          />
                        </div>

                        {/* Image Preview & Upload */}
                        <div className="space-y-1.5 pt-1">
                          {cardImgUrl ? (
                            <div className="relative h-24 w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-900 group">
                              <img
                                src={getAssetUrl(cardImgUrl)}
                                alt={course.title || "Course"}
                                onError={(e) => {
                                  e.currentTarget.onerror = null;
                                  e.currentTarget.src = "/assets/Settings/Home/hero-campus.png";
                                }}
                                className="h-full w-full object-cover"
                              />
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    openGalleryPicker((url) => {
                                      const sec8 = [...(homeObj["section-8"] || [{}])];
                                      const cards = [...(sec8[0].cardItem || [])];
                                      const nextCard = { ...cards[idx], fileUrl: url };
                                      delete nextCard.imageUrl;
                                      cards[idx] = nextCard;
                                      sec8[0] = { ...sec8[0], cardItem: cards };
                                      updateHome((prev) => ({ ...prev, "section-8": sec8 }));
                                    }, `Choose Image for ${course.title || "Course Level"}`);
                                  }}
                                  className="rounded-md bg-amber-500 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-amber-600 flex items-center gap-1 shadow-sm cursor-pointer"
                                >
                                  <ImageIcon size={11} /> Gallery
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const sec8 = [...(homeObj["section-8"] || [{}])];
                                    const cards = [...(sec8[0].cardItem || [])];
                                    const nextCard = { ...cards[idx], fileUrl: "" };
                                    delete nextCard.imageUrl;
                                    cards[idx] = nextCard;
                                    sec8[0] = { ...sec8[0], cardItem: cards };
                                    updateHome((prev) => ({ ...prev, "section-8": sec8 }));
                                  }}
                                  className="rounded-md bg-rose-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-rose-700 flex items-center gap-1 shadow-sm cursor-pointer"
                                >
                                  <Trash2 size={11} /> Remove
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex h-24 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 text-slate-400">
                              <ImageIcon size={20} className="text-slate-300 mb-1" />
                              <span className="text-[11px] font-medium">No image attached</span>
                            </div>
                          )}

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                openGalleryPicker((url) => {
                                  const sec8 = [...(homeObj["section-8"] || [{}])];
                                  const cards = [...(sec8[0].cardItem || [])];
                                  const nextCard = { ...cards[idx], fileUrl: url };
                                  delete nextCard.imageUrl;
                                  cards[idx] = nextCard;
                                  sec8[0] = { ...sec8[0], cardItem: cards };
                                  updateHome((prev) => ({ ...prev, "section-8": sec8 }));
                                }, `Choose Image for ${course.title || "Course Level"}`);
                              }}
                              className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-amber-300 bg-amber-50 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100 transition-colors shadow-2xs"
                              title="Choose existing photo from Cloudinary Gallery"
                            >
                              <ImageIcon size={13} className="text-amber-600" /> Choose from Gallery
                            </button>

                            <label className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 bg-slate-50 py-1.5 text-[11px] font-bold text-[#1a5d9c] hover:bg-blue-50 transition-colors">
                              {isCardUploading ? (
                                <>
                                  <Loader2 size={13} className="animate-spin text-[#1a5d9c]" /> Uploading...
                                </>
                              ) : (
                                <>
                                  <UploadCloud size={13} /> {cardImgUrl ? "Change Upload" : "Upload Image"}
                                </>
                              )}
                              <input
                                type="file"
                                accept="image/*"
                                disabled={isCardUploading}
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    setUploadingCard(`sec8-${idx}`);
                                    try {
                                      const url = await uploadImage(file);
                                      if (url) {
                                        const sec8 = [...(homeObj["section-8"] || [{}])];
                                        const cards = [...(sec8[0].cardItem || [])];
                                        const nextCard = { ...cards[idx], fileUrl: url };
                                        delete nextCard.imageUrl;
                                        cards[idx] = nextCard;
                                        sec8[0] = { ...sec8[0], cardItem: cards };
                                        updateHome((prev) => ({ ...prev, "section-8": sec8 }));
                                      }
                                    } finally {
                                      setUploadingCard(null);
                                      e.target.value = "";
                                    }
                                  }
                                }}
                                className="hidden"
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB: Section 9 */}
          {activeTab === "sec9" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 space-y-4">
                <h3 className="text-sm font-bold text-[#102a4c] flex items-center gap-2">
                  <i className="bi bi-person-badge-fill text-[#1a5d9c]" /> Section 8: Best CBSE School / Director Message
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    placeholder="Heading"
                    value={homeObj["section-9"]?.[0]?.heading || ""}
                    onChange={(e) => {
                      const sec9 = [...(homeObj["section-9"] || [{}])];
                      sec9[0] = { ...sec9[0], heading: e.target.value };
                      updateHome((prev) => ({ ...prev, "section-9": sec9 }));
                    }}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold outline-none"
                  />
                  <input
                    type="text"
                    placeholder="SubHeading"
                    value={homeObj["section-9"]?.[0]?.subHeading || ""}
                    onChange={(e) => {
                      const sec9 = [...(homeObj["section-9"] || [{}])];
                      sec9[0] = { ...sec9[0], subHeading: e.target.value };
                      updateHome((prev) => ({ ...prev, "section-9": sec9 }));
                    }}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none"
                  />
                </div>
                <textarea
                  rows={4}
                  placeholder="Description"
                  value={homeObj["section-9"]?.[0]?.description || ""}
                  onChange={(e) => {
                    const sec9 = [...(homeObj["section-9"] || [{}])];
                    sec9[0] = { ...sec9[0], description: e.target.value };
                    updateHome((prev) => ({ ...prev, "section-9": sec9 }));
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none"
                />

                {/* Director Photo */}
                <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
                  <span className="text-[11px] font-bold text-slate-700 block">Director / Intro Photo</span>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Image Path / URL (Disabled)</label>
                    <input
                      type="text"
                      value={homeObj["section-9"]?.[0]?.fileUrls?.[0] || ""}
                      disabled
                      readOnly
                      placeholder="No image attached"
                      className="w-full rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-mono text-slate-500 cursor-not-allowed outline-none select-all"
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    {homeObj["section-9"]?.[0]?.fileUrls?.[0] && (
                      <div className="relative h-16 w-16 overflow-hidden rounded-lg border border-slate-200 bg-slate-900 shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getAssetUrl(homeObj["section-9"][0].fileUrls[0])}
                          alt="Director"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = "/assets/Settings/Home/hero-campus.png";
                          }}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                    <div className="flex flex-1 flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          openGalleryPicker((url) => {
                            const sec9 = [...(homeObj["section-9"] || [{}])];
                            sec9[0] = { ...sec9[0], fileUrls: [url] };
                            updateHome((prev) => ({ ...prev, "section-9": sec9 }));
                          }, "Pick Director Photo from Gallery");
                        }}
                        className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 transition shadow-2xs"
                      >
                        <ImageIcon size={13} className="text-amber-600" /> Pick from Gallery
                      </button>
                      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-[#1a5d9c] hover:bg-blue-50">
                        <UploadCloud size={14} /> Upload Director Photo
                        <input
                          type="file"
                          accept="image/*"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const url = await uploadImage(file);
                              if (url) {
                                const sec9 = [...(homeObj["section-9"] || [{}])];
                                sec9[0] = { ...sec9[0], fileUrls: [url] };
                                updateHome((prev) => ({ ...prev, "section-9": sec9 }));
                              }
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/80 px-6 py-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs text-slate-500 font-medium">
              Editing <strong className="text-[#1a5d9c]">{EDITOR_TABS.find((t) => t.id === activeTab)?.label || activeTab}</strong>
            </span>
            {isDirty && (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-bold text-amber-700 animate-in fade-in duration-150">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                Unsaved changes
              </span>
            )}
            {sectionSaveSuccess && (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 animate-in fade-in duration-200">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                {sectionSaveSuccess}
              </span>
            )}
            {saveSuccess && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 animate-in fade-in duration-200">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                {saveSuccess}
              </span>
            )}
            {/* Auto-Save Toggle */}
            <button
              type="button"
              onClick={() => {
                setAutoSaveEnabled((prev) => {
                  const next = !prev;
                  if (typeof window !== "undefined") {
                    localStorage.setItem("ips_admin_autosave_enabled", String(next));
                  }
                  return next;
                });
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg border transition cursor-pointer ${
                autoSaveEnabled
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-white text-slate-500 hover:bg-slate-100"
              }`}
              title="Automatically save this section 2s after editing or when switching tabs"
            >
              <span className={`h-1.5 w-1.5 rounded-full ${autoSaveEnabled ? "bg-emerald-500 animate-pulse" : "bg-slate-300"}`}></span>
              Auto-Save: {autoSaveEnabled ? "ON" : "OFF"}
            </button>
            {/* Refresh this section button */}
            <button
              type="button"
              onClick={handleRefreshActiveSection}
              disabled={isRefreshingSection}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-600 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 transition cursor-pointer disabled:opacity-50"
              title="Reload just this section from server without reloading entire layout"
            >
              <i className={`bi bi-arrow-clockwise ${isRefreshingSection ? "animate-spin" : ""}`} />
              <span>Refresh Section</span>
            </button>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleCloseModal}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Close
            </button>
            {/* Fast Section Save Button (Primary) */}
            <button
              type="button"
              onClick={() => handleSaveActiveSection()}
              disabled={isSavingSection || uploading}
              className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-xs transition cursor-pointer ${
                sectionSaveSuccess
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-[#1a5d9c] hover:bg-[#154b7d]"
              } disabled:opacity-50`}
              title="Save ONLY this section (fast, lightweight partial update)"
            >
              {isSavingSection ? <Loader2 size={13} className="animate-spin text-white" /> : null}
              <span>{isSavingSection ? "Saving Section..." : sectionSaveSuccess ? `✓ ${EDITOR_TABS.find((t) => t.id === activeTab)?.label || "Section"} Saved` : `Save ${EDITOR_TABS.find((t) => t.id === activeTab)?.label || "Section"}`}</span>
            </button>
          </div>
        </div>
      </div>

      {/* LIVE POPUP PREVIEW OVERLAY (shows exactly how it will appear on the live site after applying) */}
      <AnimatePresence>
        {showLivePopUpPreview && (
          <div className="fixed inset-0 z-[1000] flex flex-col items-center p-3 sm:p-5 gap-3 bg-slate-950/90 backdrop-blur-md overflow-y-auto">
            {/* Top Toolbar notification */}
            <div className="relative z-[1010] shrink-0 bg-slate-900 border border-blue-400/40 text-white px-3.5 sm:px-5 py-2 rounded-full shadow-2xl flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </span>
              <span className="text-[11px] sm:text-xs font-extrabold text-blue-100">
                LIVE PREVIEW ({popupResolvedImages.length} {popupResolvedImages.length === 1 ? "Page" : "Pages"} • Page Turn {currentPopupBanner.pageTurnAnimation !== false ? "Active" : "Inactive"})
              </span>

              {/* Screen Size Switcher */}
              <div className="inline-flex items-center rounded-full bg-slate-800 p-0.5 border border-slate-700">
                <button
                  type="button"
                  onClick={() => setPreviewViewport("desktop")}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                    previewViewport === "desktop" ? "bg-[#1a5d9c] text-white shadow-xs" : "text-slate-300 hover:text-white"
                  }`}
                >
                  <Monitor size={12} />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport("mobile")}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                    previewViewport === "mobile" ? "bg-[#1a5d9c] text-white shadow-xs" : "text-slate-300 hover:text-white"
                  }`}
                >
                  <Smartphone size={12} />
                  <span>Mobile</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowLivePopUpPreview(false)}
                className="bg-red-600 hover:bg-red-500 text-white font-black text-xs px-3 py-1 rounded-full border border-red-400/40 cursor-pointer shadow-md"
              >
                Close Preview
              </button>
            </div>

            {/* Backdrop mock web content */}
            {popupImage ? (
              <div
                className="fixed inset-0 pointer-events-none opacity-30 bg-cover bg-center filter blur-xs"
                style={{ backgroundImage: `url(${popupImage})` }}
              />
            ) : null}

            {/* Live Popup Banner Preview Component using exact popup code */}
            <div className="relative z-[1005] w-full flex-1 flex items-center justify-center my-auto">
              <PopupBannerCard
                config={{
                  ...currentPopupBanner,
                  bannerStyle: currentPopupBanner.bannerStyle || "concept1",
                  imageFit: currentPopupBanner.imageFit || "contain",
                }}
                images={popupResolvedImages}
                forceStacked={previewViewport === "mobile"}
                animated={false}
                onClose={() => setShowLivePopUpPreview(false)}
                onEnquiry={() => setShowLivePopUpPreview(false)}
              />
            </div>
          </div>
        )}
      </AnimatePresence>

      <CloudinaryGalleryModal
        isOpen={Boolean(galleryPickerTarget) || Boolean(galleryPickerCallback)}
        onClose={() => {
          setGalleryPickerTarget(null);
          setGalleryPickerCallback(null);
        }}
        fileTypeFilter={galleryPickerTarget === "introVideo" ? "video" : "image"}
        onSelectImage={(url) => {
          if (url) {
            if (galleryPickerTarget !== "introVideo" && getFileType(url) !== "image") {
              setUploadError("Only image files (JPG, PNG, WebP, GIF, SVG) are allowed.");
              setGalleryPickerTarget(null);
              setGalleryPickerCallback(null);
              return;
            }
            if (galleryPickerCallback) {
              galleryPickerCallback(url);
              setGalleryPickerCallback(null);
            } else if (galleryPickerTarget === "introVideo") {
              updateHome((prev: any) => {
                const prevVid = prev["section-video"]?.[0] || {};
                const prevSec8 = prev["section-8"]?.[0] || {};
                  const nextVid = { ...prevVid, videoUrl: url };
                  delete nextVid.introFileUrl;
                  const nextSec8 = { ...prevSec8, videoUrl: url };
                  delete nextSec8.introFileUrl;
                  return {
                    ...prev,
                    "section-video": [nextVid],
                    "section-8": [nextSec8],
                  };
              });
            } else if (galleryPickerTarget === "videoPoster") {
              updateHome((prev: any) => {
                const prevVid = prev["section-video"]?.[0] || {};
                const prevSec8 = prev["section-8"]?.[0] || {};
                return {
                  ...prev,
                  "section-video": [{ ...prevVid, poster: url, posterUrl: url }],
                  "section-8": [{ ...prevSec8, poster: url, posterUrl: url }],
                };
              });
            } else {
              updatePopupBannerField("imageUrl", url);
            }
          }
          setGalleryPickerTarget(null);
        }}
        title={
          galleryPickerTarget === "introVideo"
            ? "Select Campus Intro Video from Gallery"
            : galleryPickerTarget === "videoPoster"
              ? "Select Video Poster Thumbnail from Gallery"
              : galleryTitle
        }
      />
    </div>
  );
}
