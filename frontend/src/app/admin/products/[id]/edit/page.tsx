"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { api } from "../../../../../lib/api";
import { validateClientImageUrl } from "../../../../../lib/image-url";
import { Category, DifficultyLevel } from "../../../../../types";
import { Button } from "../../../../../components/ui/Button";
import {
  Package,
  ArrowLeft,
  Save,
  AlertCircle,
  CheckCircle2,
  Layers,
  Upload,
  Image as ImageIcon,
  Sparkles,
  Flame,
  TrendingUp,
  Tag,
  DollarSign,
  Scissors,
  Video,
  FileCheck2,
  Eye,
  FileText,
  RefreshCw,
  Trash2,
} from "lucide-react";

export default function AdminEditProductPage({
  params,
}: {
  params?: Promise<{ id: string }>;
}) {
  const routeParams = useParams();
  const productId = (routeParams?.id as string) || (params as any)?.id || "";
  const router = useRouter();

  // Loading state
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Reference data
  const [categories, setCategories] = useState<Category[]>([]);

  // Form State - Основное
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [selectedMainCategoryId, setSelectedMainCategoryId] = useState("");
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [difficultyLevel, setDifficultyLevel] = useState<DifficultyLevel>("INTERMEDIATE");
  const [shortDescription, setShortDescription] = useState("");
  const [description, setDescription] = useState("");

  // Form State - Цены и скидки
  const [basePrice, setBasePrice] = useState("450");
  const [hasBundleOption, setHasBundleOption] = useState(true);
  const [bundlePrice, setBundlePrice] = useState("1200");
  const [hasDiscount, setHasDiscount] = useState(false);
  const [discountPrice, setDiscountPrice] = useState("");
  const [discountFrom, setDiscountFrom] = useState("");
  const [discountUntil, setDiscountUntil] = useState("");

  // Form State - Маркетинговые бейджи
  const [isNew, setIsNew] = useState(false);
  const [isBestseller, setIsBestseller] = useState(false);
  const [isPopular, setIsPopular] = useState(false);

  // Form State - Ткани и мерки
  const [fabricType, setFabricType] = useState("");
  const [notions, setNotions] = useState("");
  const [consumption, setConsumption] = useState("");
  const [measurements, setMeasurements] = useState("");

  // Form State - Медиа: галерея из нескольких фото (как минимум одна обложка)
  const [productImages, setProductImages] = useState<Array<{ id: string; imageUrl: string; isCover: boolean }>>([]);
  const [manualImageUrl, setManualImageUrl] = useState("");
  const [technicalDrawingUrl, setTechnicalDrawingUrl] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [photoUploadError, setPhotoUploadError] = useState<string | null>(null);
  const [photoActionId, setPhotoActionId] = useState<string | null>(null);

  const coverImageUrl = productImages.find((img) => img.isCover)?.imageUrl || productImages[0]?.imageUrl || "";

  // Instruction PDF (sewing guide) — product-level, not per-variant.
  const [instructionFile, setInstructionFile] = useState<{ id: string; title: string; fileName: string; version: number } | null>(null);
  const [isUploadingInstruction, setIsUploadingInstruction] = useState(false);
  const [instructionUploadError, setInstructionUploadError] = useState<string | null>(null);
  const [instructionUrlInput, setInstructionUrlInput] = useState("");

  // PDF-выкройка — единственный формат (A4). Загружается прямо здесь,
  // рядом с обложкой, и фанаутится на все A4-варианты товара (один файл
  // покрывает все размеры этого формата).
  const [pdfVariants, setPdfVariants] = useState<
    Array<{ id: string; digitalFiles?: Array<{ fileType: string; currentVersion: { id: string; versionNumber: number; isVerified: boolean } | null }> }>
  >([]);
  const [isUploadingPattern, setIsUploadingPattern] = useState(false);
  const [patternUploadError, setPatternUploadError] = useState<string | null>(null);
  const [patternUrlInput, setPatternUrlInput] = useState("");
  const [patternViewError, setPatternViewError] = useState<string | null>(null);

  // Размеры/ростовки/форматы: существующая матрица вариантов + добавление новых
  // (тот же POST .../variants/batch, что и при создании товара — upsert по
  // уникальному сочетанию size+height+format, безопасно вызывать повторно).
  const [existingVariants, setExistingVariants] = useState<
    Array<{ size: { code: string; label: string }; height: { code: string; label: string }; format: { code: string; label: string } }>
  >([]);
  const [availableSizes, setAvailableSizes] = useState<Array<{ id: string; code: string; label: string }>>([]);
  const [availableHeights, setAvailableHeights] = useState<Array<{ id: string; code: string; label: string; isActive?: boolean }>>([]);
  const [addSizes, setAddSizes] = useState<string[]>([]);
  const [addHeights, setAddHeights] = useState<string[]>([]);
  const [isAddingVariants, setIsAddingVariants] = useState(false);
  const [addVariantsError, setAddVariantsError] = useState<string | null>(null);
  const [addVariantsSuccess, setAddVariantsSuccess] = useState<string | null>(null);

  // UI state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Derived categories hierarchy
  const { mainCategories, subcategoriesByParent } = React.useMemo(() => {
    const mains: Category[] = [];
    const subMap: Record<string, Category[]> = {};

    categories.forEach((cat) => {
      if (!cat.parentId) {
        mains.push(cat);
        if (cat.children && cat.children.length > 0) {
          subMap[cat.id] = [...cat.children];
        }
      } else {
        if (!subMap[cat.parentId]) {
          subMap[cat.parentId] = [];
        }
        if (!subMap[cat.parentId].some((c) => c.id === cat.id)) {
          subMap[cat.parentId].push(cat);
        }
      }
    });

    return {
      mainCategories: mains.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)),
      subcategoriesByParent: subMap,
    };
  }, [categories]);

  const availableSubcategories = React.useMemo(() => {
    return subcategoriesByParent[selectedMainCategoryId] || [];
  }, [subcategoriesByParent, selectedMainCategoryId]);

  // Fetch product and categories
  const fetchData = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      let catData: Category[] = [];
      try {
        const adminCatRes = await api.get<{ success: boolean; data: Category[] }>("/api/v1/admin/categories");
        if (adminCatRes.success && adminCatRes.data && adminCatRes.data.length > 0) {
          catData = adminCatRes.data;
        }
      } catch {
        // ignore
      }

      const [prodRes, catRes, sizeRes, heightRes] = await Promise.all([
        api.get<{ success: boolean; data: any }>(`/api/v1/admin/products/${productId}`),
        catData.length === 0
          ? api.get<{ success: boolean; data: Category[] }>("/api/v1/catalog/categories")
          : Promise.resolve({ success: true, data: catData }),
        api.get<{ success: boolean; data: any[] }>("/api/v1/admin/sizes"),
        api.get<{ success: boolean; data: any[] }>("/api/v1/admin/heights"),
      ]);

      if (sizeRes.success && sizeRes.data) {
        setAvailableSizes(sizeRes.data.filter((s: any) => s.code !== "ALL"));
      }
      if (heightRes.success && heightRes.data) {
        setAvailableHeights(heightRes.data.filter((h: any) => h.isActive !== false));
      }

      const resolvedCats = catData.length > 0 ? catData : (catRes.data || []);
      if (resolvedCats.length > 0) {
        setCategories(resolvedCats);
      }

      if (prodRes.success && prodRes.data) {
        const p = prodRes.data;
        setTitle(p.title || "");
        setSlug(p.slug || "");

        // Category determination
        const currentCatId = p.categoryId || (p.category?.id) || "";
        setCategoryId(currentCatId);

        // Pre-populate main and sub categories
        if (p.category?.parentId) {
          setSelectedMainCategoryId(p.category.parentId);
          setSelectedSubcategoryId(p.category.id);
        } else if (currentCatId) {
          const parentOfCat = resolvedCats.find((c) =>
            c.children?.some((ch) => ch.id === currentCatId)
          );
          if (parentOfCat) {
            setSelectedMainCategoryId(parentOfCat.id);
            setSelectedSubcategoryId(currentCatId);
          } else {
            setSelectedMainCategoryId(currentCatId);
            setSelectedSubcategoryId("");
          }
        }
        setIsActive(p.isActive !== false);
        setDifficultyLevel(p.difficultyLevel || "INTERMEDIATE");
        setShortDescription(p.shortDescription || "");
        setDescription(p.description || "");

        // Prices
        setBasePrice(String(p.basePrice || 0));
        setHasBundleOption(p.hasBundleOption !== false);
        setBundlePrice(p.bundlePrice ? String(p.bundlePrice) : "");

        if (p.discountPrice && Number(p.discountPrice) > 0) {
          setHasDiscount(true);
          setDiscountPrice(String(p.discountPrice));
          if (p.discountFrom) {
            const dt = new Date(p.discountFrom);
            const localIso = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000)
              .toISOString()
              .slice(0, 16);
            setDiscountFrom(localIso);
          }
          if (p.discountUntil) {
            const dt = new Date(p.discountUntil);
            // format YYYY-MM-DDTHH:mm for datetime-local
            const localIso = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000)
              .toISOString()
              .slice(0, 16);
            setDiscountUntil(localIso);
          }
        }

        // Badges
        setIsNew(Boolean(p.isNew));
        setIsBestseller(Boolean(p.isBestseller));
        setIsPopular(Boolean(p.isPopular));

        // Fabric details
        const fd = p.fabricDetails || {};
        if (typeof fd === "object") {
          setFabricType(fd.fabricType || fd.summary || "");
          setNotions(fd.notions || "");
          setConsumption(fd.consumption || "");
          setMeasurements(fd.measurements || "");
        } else if (typeof fd === "string") {
          setFabricType(fd);
        }

        // Technical drawing & video
        setTechnicalDrawingUrl(p.technicalDrawingUrl || "");
        setVideoUrl(p.videoUrl || "");

        // Галерея фото
        setProductImages(
          (p.images || []).map((img: any) => ({ id: img.id, imageUrl: img.imageUrl, isCover: Boolean(img.isCover) }))
        );
        setInstructionFile((p.instructions || []).find((i: any) => i.isActive) || null);

        setExistingVariants(
          (p.variants || [])
            .filter((v: any) => v.size?.code !== "ALL" && v.isActive !== false)
            .map((v: any) => ({ size: v.size, height: v.height, format: v.format }))
        );

        setPdfVariants(
          (p.variants || []).filter((v: any) => v.size?.code !== "ALL" && v.format?.code === "A4")
        );
      }
    } catch (err: any) {
      setLoadError(err?.message || "Не удалось загрузить данные выкройки");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [productId]);

  const toggleAddSize = (code: string) =>
    setAddSizes((prev) => (prev.includes(code) ? prev.filter((s) => s !== code) : [...prev, code]));
  const toggleAddHeight = (code: string) =>
    setAddHeights((prev) => (prev.includes(code) ? prev.filter((h) => h !== code) : [...prev, code]));

  const handleAddVariants = async () => {
    if (addSizes.length === 0 || addHeights.length === 0) return;
    setIsAddingVariants(true);
    setAddVariantsError(null);
    setAddVariantsSuccess(null);
    try {
      await api.post(`/api/v1/admin/products/${productId}/variants/batch`, {
        sizes: addSizes,
        heights: addHeights,
        formats: ["A4"],
      });
      setAddVariantsSuccess(
        `Добавлено/обновлено вариантов: ${addSizes.length * addHeights.length}. Загрузите для них PDF выше.`
      );
      setAddSizes([]);
      setAddHeights([]);
      await fetchData();
    } catch (err: any) {
      setAddVariantsError(err?.message || "Не удалось добавить варианты");
    } finally {
      setIsAddingVariants(false);
    }
  };

  // PDF-выкройка (формат A4) — один файл сразу на все A4-варианты товара,
  // загружается прямо тут, рядом с обложкой.
  const uploadPattern = async (body: { fileBase64?: string; fileName?: string; contentType?: string; url?: string }) => {
    const targetVariants = pdfVariants;
    if (targetVariants.length === 0) return;

    setPatternUploadError(null);
    setIsUploadingPattern(true);
    try {
      const results = await Promise.allSettled(
        targetVariants.map((v) => api.post("/api/v1/admin/storage/upload-pattern", { variantId: v.id, ...body }))
      );
      const firstFailure = results.find((r): r is PromiseRejectedResult => r.status === "rejected");
      if (firstFailure) {
        const err: any = firstFailure.reason;
        setPatternUploadError(err?.message || "Ошибка загрузки PDF в хранилище");
      }
      await fetchData();
    } finally {
      setIsUploadingPattern(false);
    }
  };

  const handleUploadPatternFile = async (file: File) => {
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setPatternUploadError("Разрешены только файлы формата PDF");
      return;
    }
    if (file.size > 30 * 1024 * 1024) {
      setPatternUploadError("Размер PDF не должен превышать 30 МБ");
      return;
    }
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    await uploadPattern({ fileBase64: base64, fileName: file.name, contentType: "application/pdf" });
  };

  const handleApplyPatternUrl = async () => {
    const url = patternUrlInput.trim();
    if (!url) return;
    await uploadPattern({ url });
    setPatternUrlInput("");
  };

  const handleViewPattern = async (variantId: string, versionId: string) => {
    setPatternViewError(null);
    try {
      const res = await api.get<{ data: { downloadUrl: string } }>(
        `/api/v1/admin/storage/variants/${variantId}/files/${versionId}/download-test?disposition=inline`
      );
      window.open(res.data.downloadUrl, "_blank", "noopener,noreferrer");
    } catch (err: any) {
      setPatternViewError(err?.message || "Не удалось открыть файл");
    }
  };

  const handleVerifyPattern = async () => {
    setIsUploadingPattern(true);
    try {
      await Promise.allSettled(
        pdfVariants.map(async (v) => {
          const currentVersion = v.digitalFiles?.find((f) => f.fileType === "PATTERN")?.currentVersion;
          if (!currentVersion) return;
          await api.patch(`/api/v1/admin/storage/variants/${v.id}/files/${currentVersion.id}/verify`, {
            isVerified: true,
          });
        })
      );
      await fetchData();
    } finally {
      setIsUploadingPattern(false);
    }
  };

  // Галерея фото: можно добавить сразу несколько файлов — первое добавленное
  // фото автоматически становится обложкой, остальные идут следом.
  const handlePhotoFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    setPhotoUploadError(null);
    setIsUploadingPhoto(true);

    try {
      for (const file of files) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
          setPhotoUploadError(`${file.name}: разрешены только JPG, PNG или WebP`);
          continue;
        }
        if (file.size > 10 * 1024 * 1024) {
          setPhotoUploadError(`${file.name}: размер превышает 10 МБ`);
          continue;
        }

        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });

        const res = await api.post<{ success: boolean; data: { publicUrl: string; image: { id: string; imageUrl: string; isCover: boolean } } }>(
          "/api/v1/admin/storage/upload-image",
          {
            productId,
            fileBase64: base64,
            fileName: file.name,
            contentType: file.type,
            isCover: productImages.length === 0,
          }
        );
        if (res.success && res.data?.image) {
          const img = res.data.image;
          setProductImages((prev) =>
            img.isCover
              ? [...prev.map((p) => ({ ...p, isCover: false })), { id: img.id, imageUrl: img.imageUrl, isCover: true }]
              : [...prev, { id: img.id, imageUrl: img.imageUrl, isCover: false }]
          );
        }
      }
    } catch (err: any) {
      setPhotoUploadError(err?.message || "Ошибка загрузки фото в облако");
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleAddImageUrl = async () => {
    const trimmed = manualImageUrl.trim();
    if (!trimmed) return;
    const urlCheck = validateClientImageUrl(trimmed);
    if (!urlCheck.valid || !urlCheck.normalizedUrl) {
      setPhotoUploadError(urlCheck.reason || "Некорректный URL фото");
      return;
    }

    setIsUploadingPhoto(true);
    setPhotoUploadError(null);
    try {
      const res = await api.post<{ success: boolean; data: { publicUrl: string; image: { id: string; imageUrl: string; isCover: boolean } } }>(
        "/api/v1/admin/storage/upload-image",
        {
          productId,
          url: urlCheck.normalizedUrl,
          isCover: productImages.length === 0,
        }
      );
      if (res.success && res.data?.image) {
        const img = res.data.image;
        setProductImages((prev) =>
          img.isCover
            ? [...prev.map((p) => ({ ...p, isCover: false })), { id: img.id, imageUrl: img.imageUrl, isCover: true }]
            : [...prev, { id: img.id, imageUrl: img.imageUrl, isCover: false }]
        );
        setManualImageUrl("");
      }
    } catch (err: any) {
      setPhotoUploadError(err?.message || "Ошибка добавления фото по ссылке");
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleSetCoverImage = async (imageId: string) => {
    setPhotoActionId(imageId);
    setPhotoUploadError(null);
    try {
      await api.patch(`/api/v1/admin/products/${productId}/images/${imageId}`, { isCover: true });
      setProductImages((prev) => prev.map((img) => ({ ...img, isCover: img.id === imageId })));
    } catch (err: any) {
      setPhotoUploadError(err?.message || "Не удалось назначить обложку");
    } finally {
      setPhotoActionId(null);
    }
  };

  const handleDeleteImage = async (imageId: string) => {
    setPhotoActionId(imageId);
    setPhotoUploadError(null);
    try {
      await api.delete(`/api/v1/admin/products/${productId}/images/${imageId}`);
      const wasCover = productImages.find((img) => img.id === imageId)?.isCover;
      const remaining = productImages.filter((img) => img.id !== imageId);
      if (wasCover && remaining.length > 0) {
        try {
          await api.patch(`/api/v1/admin/products/${productId}/images/${remaining[0].id}`, { isCover: true });
          remaining[0] = { ...remaining[0], isCover: true };
        } catch {
          // Не получилось назначить новую обложку автоматически — админ выберет вручную
        }
      }
      setProductImages(remaining);
    } catch (err: any) {
      setPhotoUploadError(err?.message || "Не удалось удалить фото");
    } finally {
      setPhotoActionId(null);
    }
  };

  // Instruction PDF (sewing guide) — product-level upload, mirrors photos.
  const handleUploadInstructionFile = async (file: File) => {
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setInstructionUploadError("Разрешены только файлы формата PDF");
      return;
    }
    if (file.size > 30 * 1024 * 1024) {
      setInstructionUploadError("Размер PDF не должен превышать 30 МБ");
      return;
    }
    setInstructionUploadError(null);
    setIsUploadingInstruction(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      await api.post("/api/v1/admin/storage/upload-instruction", {
        productId,
        fileBase64: base64,
        fileName: file.name,
        contentType: "application/pdf",
      });
      await fetchData();
    } catch (err: any) {
      setInstructionUploadError(err?.message || "Ошибка загрузки инструкции в хранилище");
    } finally {
      setIsUploadingInstruction(false);
    }
  };

  const handleApplyInstructionUrl = async () => {
    const url = instructionUrlInput.trim();
    if (!url) return;
    setInstructionUploadError(null);
    setIsUploadingInstruction(true);
    try {
      await api.post("/api/v1/admin/storage/upload-instruction", { productId, url });
      setInstructionUrlInput("");
      await fetchData();
    } catch (err: any) {
      setInstructionUploadError(err?.message || "Ошибка загрузки инструкции по ссылке");
    } finally {
      setIsUploadingInstruction(false);
    }
  };

  // Pricing calculations
  const parsedBasePrice = parseFloat(basePrice) || 0;
  const parsedDiscountPrice = hasDiscount && discountPrice ? parseFloat(discountPrice) : null;
  const isDiscountValid =
    parsedDiscountPrice !== null &&
    parsedDiscountPrice > 0 &&
    parsedDiscountPrice < parsedBasePrice;
  const discountPercent = isDiscountValid
    ? Math.round(((parsedBasePrice - parsedDiscountPrice!) / parsedBasePrice) * 100)
    : 0;

  const getDiscountStatus = (): "PLANNED" | "ACTIVE" | "EXPIRED" | "NONE" => {
    if (!hasDiscount || !isDiscountValid) return "NONE";
    const now = new Date();
    const from = discountFrom ? new Date(discountFrom) : null;
    const until = discountUntil ? new Date(discountUntil) : null;
    if (from && now < from) return "PLANNED";
    if (until && now >= until) return "EXPIRED";
    return "ACTIVE";
  };
  const discountStatus = getDiscountStatus();
  const isDiscountActive = discountStatus === "ACTIVE";

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isUploadingPhoto) return;

    setError(null);
    setPhotoUploadError(null);
    setSuccess(false);

    if (!title.trim()) {
      setError("Укажите название выкройки");
      return;
    }
    if (!slug.trim()) {
      setError("Укажите артикул (slug)");
      return;
    }
    if (parsedBasePrice <= 0) {
      setError("Укажите корректную базовую цену");
      return;
    }

    if (hasDiscount) {
      if (!parsedDiscountPrice || parsedDiscountPrice <= 0) {
        setError("Укажите корректную цену со скидкой (больше 0)");
        return;
      }
      if (parsedDiscountPrice >= parsedBasePrice) {
        setError("Цена со скидкой должна быть меньше базовой цены");
        return;
      }
      if (discountFrom && discountUntil && new Date(discountFrom) > new Date(discountUntil)) {
        setError("Дата начала скидки не может быть позже даты окончания");
        return;
      }
    }

    setIsSubmitting(true);

    try {
      const structuredFabricDetails = {
        summary: fabricType.trim(),
        fabricType: fabricType.trim(),
        notions: notions.trim(),
        consumption: consumption.trim(),
        measurements: measurements.trim(),
      };

      const targetCategoryId = selectedSubcategoryId || selectedMainCategoryId || categoryId;
      if (!targetCategoryId) {
        setError("Пожалуйста, выберите категорию для выкройки");
        setIsSubmitting(false);
        return;
      }

      const payload: any = {
        title: title.trim(),
        slug: slug.trim().toLowerCase(),
        categoryId: targetCategoryId,
        basePrice: parsedBasePrice,
        bundlePrice: hasBundleOption && bundlePrice ? parseFloat(bundlePrice) || null : null,
        hasBundleOption,
        discountPrice: hasDiscount && isDiscountValid ? parsedDiscountPrice : null,
        discountFrom: hasDiscount && isDiscountValid && discountFrom ? new Date(discountFrom).toISOString() : null,
        discountUntil: hasDiscount && isDiscountValid && discountUntil ? new Date(discountUntil).toISOString() : null,
        isNew,
        isBestseller,
        isPopular,
        technicalDrawingUrl: technicalDrawingUrl.trim() || null,
        videoUrl: videoUrl.trim() || null,
        difficultyLevel,
        shortDescription: shortDescription.trim() || null,
        description: description.trim() || title.trim(),
        fabricDetails: structuredFabricDetails,
        isActive,
      };

      await api.put(`/api/v1/admin/products/${productId}`, payload);

      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
      }, 3500);
    } catch (err: any) {
      setError(err?.message || "Ошибка при сохранении выкройки");
    } finally {
      setIsSubmitting(false);
    }
  };

  const pdfSampleVariant = pdfVariants.find((v) => v.digitalFiles?.find((f) => f.fileType === "PATTERN")?.currentVersion) || null;
  const pdfCurrentVersion = pdfSampleVariant?.digitalFiles?.find((f) => f.fileType === "PATTERN")?.currentVersion || null;

  if (isLoading) {
    return (
      <div className="p-12 text-center text-xs text-atelier-muted space-y-2">
        <RefreshCw className="w-6 h-6 animate-spin mx-auto text-brand-700" />
        <p>Загрузка карточки выкройки...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="p-8 max-w-md mx-auto text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-red-500 mx-auto" />
        <div className="text-red-800 font-semibold text-sm">{loadError}</div>
        <Link href="/admin/products">
          <Button variant="outline" size="sm">
            Вернуться в каталог
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-atelier-border pb-4">
        <div className="flex items-center space-x-3">
          <Link href="/admin/products">
            <Button variant="ghost" size="sm" className="min-h-[44px] px-3 sm:min-h-0 sm:h-8 sm:px-2 text-atelier-muted hover:text-brand-950">
              <ArrowLeft className="w-4 h-4 mr-1" />
              В каталог
            </Button>
          </Link>
          <div>
            <span className="text-xs uppercase tracking-[0.25em] text-brand-700 font-semibold">
              Редактирование
            </span>
            <h1 className="font-serif text-2xl font-bold text-brand-950">
              {title || "Редактирование выкройки"}
            </h1>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            onClick={handleSubmit}
            disabled={isSubmitting || isUploadingPhoto}
            className="min-h-[44px] px-4 sm:min-h-0 sm:h-8 sm:px-3 bg-brand-900 hover:bg-brand-950 text-white text-xs"
          >
            <Save className="w-3.5 h-3.5 mr-1.5" />
            {isUploadingPhoto ? "Загрузка фото..." : isSubmitting ? "Сохранение..." : "Сохранить изменения"}
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-sm text-xs text-red-800 flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-sm text-xs text-emerald-800 flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Изменения успешно сохранены!</span>
        </div>
      )}

      {/* Main Grid: Form (left) + Live Preview Card (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* LEFT COLUMN: FORM */}
        <div className="lg:col-span-2 space-y-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* БЛОК 1: ОСНОВНАЯ ИНФОРМАЦИЯ */}
            <div className="bg-white p-6 border border-atelier-border rounded-sm shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-atelier-border pb-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-brand-950 flex items-center space-x-2">
                  <Package className="w-4 h-4 text-brand-700" />
                  <span>1. Основные сведения</span>
                </h2>
                {/* Active switch */}
                <label className="inline-flex items-center min-h-[44px] space-x-2 text-xs cursor-pointer px-2 py-1">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="rounded text-brand-900 focus:ring-brand-900 w-4 h-4"
                  />
                  <span className={`font-semibold ${isActive ? "text-emerald-700" : "text-atelier-muted"}`}>
                    {isActive ? "✓ Опубликована на сайте" : "В черновиках"}
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-atelier-charcoal mb-1">
                    Название модели *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-xs border border-atelier-border rounded-sm focus:outline-none focus:border-brand-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-atelier-charcoal mb-1">
                    Артикул / URL Slug *
                  </label>
                  <input
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-xs border border-atelier-border rounded-sm font-mono focus:outline-none focus:border-brand-900"
                  />
                </div>
              </div>

              {/* Двухуровневый выбор категории: Основная -> Подкатегория */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-atelier-charcoal mb-1">
                    Основная категория *
                  </label>
                  <select
                    required
                    value={selectedMainCategoryId}
                    onChange={(e) => {
                      const newMainId = e.target.value;
                      setSelectedMainCategoryId(newMainId);
                      const children = subcategoriesByParent[newMainId] || [];
                      if (children.length > 0) {
                        setSelectedSubcategoryId(children[0].id);
                        setCategoryId(children[0].id);
                      } else {
                        setSelectedSubcategoryId("");
                        setCategoryId(newMainId);
                      }
                    }}
                    className="w-full px-3 py-2.5 min-h-[44px] text-xs border border-atelier-border rounded-sm bg-white focus:outline-none focus:border-brand-900"
                  >
                    <option value="">— Выберите основную категорию —</option>
                    {mainCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title || c.name || c.slug}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-atelier-charcoal mb-1">
                    Подкатегория {availableSubcategories.length === 0 ? "(нет вложенных)" : "(рекомендуется)"}
                  </label>
                  <select
                    value={selectedSubcategoryId}
                    onChange={(e) => {
                      const newSubId = e.target.value;
                      setSelectedSubcategoryId(newSubId);
                      setCategoryId(newSubId || selectedMainCategoryId);
                    }}
                    disabled={availableSubcategories.length === 0}
                    className="w-full px-3 py-2.5 min-h-[44px] text-xs border border-atelier-border rounded-sm bg-white focus:outline-none focus:border-brand-900 disabled:bg-gray-50 disabled:text-gray-400"
                  >
                    {availableSubcategories.length > 0 ? (
                      <>
                        <option value="">— Без подкатегории (привязать к основной) —</option>
                        {availableSubcategories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title || c.name || c.slug}
                          </option>
                        ))}
                      </>
                    ) : (
                      <option value="">— Без подкатегорий (выбрана основная) —</option>
                    )}
                  </select>
                </div>
              </div>

              {/* Хлебные крошки выбранной категории и уровень сложности */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="text-xs text-atelier-muted bg-atelier-surface/50 px-3 py-2 rounded-sm border border-atelier-border/60 flex items-center space-x-1.5 truncate">
                  <span className="font-medium text-brand-950">Раздел:</span>
                  <span className="text-brand-800 font-semibold truncate">
                    {mainCategories.find((c) => c.id === selectedMainCategoryId)?.title || "Не выбрана"}
                  </span>
                  {selectedSubcategoryId && (
                    <>
                      <span>→</span>
                      <span className="text-brand-900 font-bold truncate">
                        {availableSubcategories.find((c) => c.id === selectedSubcategoryId)?.title ||
                          categories.find((c) => c.id === selectedSubcategoryId)?.title}
                      </span>
                    </>
                  )}
                  {!selectedSubcategoryId && selectedMainCategoryId && (
                    <span className="text-atelier-muted">(основная)</span>
                  )}
                </div>

                <div>
                  <div className="flex items-center space-x-2">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-atelier-charcoal whitespace-nowrap">
                      Сложность:
                    </label>
                    <select
                      value={difficultyLevel}
                      onChange={(e) => setDifficultyLevel(e.target.value as DifficultyLevel)}
                      className="w-full px-3 py-2 min-h-[44px] text-xs border border-atelier-border rounded-sm bg-white focus:outline-none focus:border-brand-900"
                    >
                      <option value="BEGINNER">Для начинающих (Beginner)</option>
                      <option value="INTERMEDIATE">Средний (Intermediate)</option>
                      <option value="ADVANCED">Продвинутый (Advanced)</option>
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-atelier-charcoal mb-1">
                  Краткое описание (для карточки в каталоге)
                </label>
                <input
                  type="text"
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  className="w-full px-3 py-2.5 min-h-[44px] text-xs border border-atelier-border rounded-sm focus:outline-none focus:border-brand-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-atelier-charcoal mb-1">
                  Полное описание и конструктивные прибавки
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2.5 min-h-[88px] text-xs border border-atelier-border rounded-sm focus:outline-none focus:border-brand-900"
                />
              </div>
            </div>

            {/* БЛОК 2: ЦЕНОВАЯ ПОЛИТИКА И АКЦИИ */}
            <div className="bg-white p-6 border border-atelier-border rounded-sm shadow-sm space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-brand-950 border-b border-atelier-border pb-3 flex items-center space-x-2">
                <DollarSign className="w-4 h-4 text-brand-700" />
                <span>2. Ценообразование, комплекты и скидки</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Базовая цена */}
                <div className="p-4 bg-atelier-surface/50 border border-atelier-border rounded-sm space-y-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-atelier-charcoal">
                    Базовая цена за 1 размер (KGS) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="10"
                    required
                    value={basePrice}
                    onChange={(e) => setBasePrice(e.target.value)}
                    className="w-full px-3 py-2 text-base font-bold font-mono border border-atelier-border rounded-sm focus:outline-none focus:border-brand-900 bg-white"
                  />
                  <p className="text-xs text-atelier-muted">
                    Стандартная розничная цена одного выбранного размера
                  </p>
                </div>

                {/* Комплект ALL */}
                <div className="p-4 bg-atelier-surface/50 border border-atelier-border rounded-sm space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-atelier-charcoal">
                      Цена комплекта ALL (KGS)
                    </label>
                    <label className="inline-flex items-center min-h-[44px] space-x-1.5 text-xs cursor-pointer px-1">
                      <input
                        type="checkbox"
                        checked={hasBundleOption}
                        onChange={(e) => setHasBundleOption(e.target.checked)}
                        className="rounded text-brand-900 focus:ring-brand-900 w-4 h-4"
                      />
                      <span className="text-xs font-medium text-brand-900">Включить ALL</span>
                    </label>
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="50"
                    disabled={!hasBundleOption}
                    value={bundlePrice}
                    onChange={(e) => setBundlePrice(e.target.value)}
                    placeholder="Не задана"
                    className={`w-full px-3 py-2 text-base font-bold font-mono border rounded-sm focus:outline-none focus:border-brand-900 ${
                      hasBundleOption ? "bg-white border-atelier-border" : "bg-gray-100 text-gray-400"
                    }`}
                  />
                  <p className="text-xs text-atelier-muted">
                    {hasBundleOption
                      ? "Покупатель получает доступ ко всем размерам выбранного роста и формата"
                      : "Опция комплекта ALL отключена"}
                  </p>
                </div>
              </div>

              {/* Акционная цена и таймер скидки */}
              <div className="p-4 border border-dashed border-atelier-border rounded-sm space-y-3 bg-amber-50/20">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <Tag className="w-4 h-4 text-amber-600" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-brand-950">
                      Скидочная акция и маркетинг
                    </span>
                    {discountStatus === "ACTIVE" && (
                      <span className="px-2 py-0.5 text-xs font-bold bg-emerald-100 text-emerald-800 rounded-full">
                        ● Активна (-{discountPercent}%)
                      </span>
                    )}
                    {discountStatus === "PLANNED" && (
                      <span className="px-2 py-0.5 text-xs font-bold bg-blue-100 text-blue-800 rounded-full">
                        🕒 Запланирована (-{discountPercent}%)
                      </span>
                    )}
                    {discountStatus === "EXPIRED" && (
                      <span className="px-2 py-0.5 text-xs font-bold bg-gray-100 text-gray-700 rounded-full">
                        ✕ Завершена
                      </span>
                    )}
                    {discountStatus === "NONE" && (
                      <span className="px-2 py-0.5 text-xs font-medium bg-gray-100 text-gray-500 rounded-full">
                        Не установлена
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {hasDiscount && (
                      <button
                        type="button"
                        onClick={() => {
                          setHasDiscount(false);
                          setDiscountPrice("");
                          setDiscountFrom("");
                          setDiscountUntil("");
                        }}
                        className="min-h-[44px] inline-flex items-center px-2.5 py-1 text-xs text-rose-700 hover:text-rose-900 font-medium underline"
                      >
                        Отменить скидку
                      </button>
                    )}
                    <label className="inline-flex items-center min-h-[44px] space-x-2 text-xs cursor-pointer px-1">
                      <input
                        type="checkbox"
                        checked={hasDiscount}
                        onChange={(e) => setHasDiscount(e.target.checked)}
                        className="rounded text-amber-600 focus:ring-amber-600 w-4 h-4"
                      />
                      <span className="font-semibold text-amber-800 text-xs">
                        Включить акцию
                      </span>
                    </label>
                  </div>
                </div>

                {hasDiscount && (
                  <div className="space-y-3 pt-2 border-t border-amber-200/50">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-atelier-charcoal mb-1">
                          Акционная цена (KGS) *
                        </label>
                        <input
                          type="number"
                          min="1"
                          step="10"
                          required={hasDiscount}
                          value={discountPrice}
                          onChange={(e) => setDiscountPrice(e.target.value)}
                          placeholder="Например: 350"
                          className="w-full px-3 py-2 min-h-[44px] text-xs font-mono font-bold border border-atelier-border rounded-sm focus:outline-none focus:border-brand-900 bg-white"
                        />
                        {isDiscountValid && (
                          <p className="text-xs text-emerald-700 font-semibold mt-1">
                            Скидка {discountPercent}% (экономия {parsedBasePrice - parsedDiscountPrice!} KGS)
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-atelier-charcoal mb-1">
                          Дата и время начала
                        </label>
                        <input
                          type="datetime-local"
                          value={discountFrom}
                          onChange={(e) => setDiscountFrom(e.target.value)}
                          className="w-full px-3 py-2 min-h-[44px] text-xs border border-atelier-border rounded-sm focus:outline-none focus:border-brand-900 bg-white"
                        />
                        <p className="text-xs text-atelier-muted mt-1">
                          Оставьте пустым для старта сразу после сохранения
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-atelier-charcoal mb-1">
                          Дата и время окончания
                        </label>
                        <input
                          type="datetime-local"
                          value={discountUntil}
                          onChange={(e) => setDiscountUntil(e.target.value)}
                          className="w-full px-3 py-2 min-h-[44px] text-xs border border-atelier-border rounded-sm focus:outline-none focus:border-brand-900 bg-white"
                        />
                        <p className="text-xs text-atelier-muted mt-1">
                          Оставьте пустым, если акция бессрочная
                        </p>
                      </div>
                    </div>

                    <div className="text-xs text-atelier-muted bg-amber-100/40 p-2.5 rounded-sm">
                      <span className="font-semibold text-amber-900">Приоритет цен: </span>
                      Скидка применяется к стандартным размерам. Индивидуальные цены вариантов (priceOverride) и комплект ALL имеют высший приоритет и не снижаются акцией на товар.
                    </div>
                  </div>
                )}
              </div>

              {/* Маркетинговые бейджи */}
              <div className="space-y-2 pt-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-atelier-charcoal">
                  Маркетинговые бейджи на витрине
                </label>
                <div className="flex flex-wrap gap-4 text-xs">
                  <label className="inline-flex items-center min-h-[44px] space-x-2 bg-atelier-surface px-3 py-2 rounded-sm border border-atelier-border cursor-pointer hover:border-brand-900">
                    <input
                      type="checkbox"
                      checked={isNew}
                      onChange={(e) => setIsNew(e.target.checked)}
                      className="rounded text-brand-900 focus:ring-brand-900"
                    />
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                    <span className="font-medium text-brand-950">Новинка (isNew)</span>
                  </label>

                  <label className="inline-flex items-center min-h-[44px] space-x-2 bg-atelier-surface px-3 py-2 rounded-sm border border-atelier-border cursor-pointer hover:border-brand-900">
                    <input
                      type="checkbox"
                      checked={isBestseller}
                      onChange={(e) => setIsBestseller(e.target.checked)}
                      className="rounded text-brand-900 focus:ring-brand-900"
                    />
                    <Flame className="w-3.5 h-3.5 text-amber-600" />
                    <span className="font-medium text-brand-950">Хит продаж (isBestseller)</span>
                  </label>

                  <label className="inline-flex items-center min-h-[44px] space-x-2 bg-atelier-surface px-3 py-2 rounded-sm border border-atelier-border cursor-pointer hover:border-brand-900">
                    <input
                      type="checkbox"
                      checked={isPopular}
                      onChange={(e) => setIsPopular(e.target.checked)}
                      className="rounded text-brand-900 focus:ring-brand-900"
                    />
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="font-medium text-brand-950">Популярное (isPopular)</span>
                  </label>
                </div>
              </div>
            </div>

            {/* БЛОК 3: ТКАНИ, МАТЕРИАЛЫ И МЕРКИ */}
            <div className="bg-white p-6 border border-atelier-border rounded-sm shadow-sm space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-brand-950 border-b border-atelier-border pb-3 flex items-center space-x-2">
                <Scissors className="w-4 h-4 text-brand-700" />
                <span>3. Рекомендуемые ткани, фурнитура и расход</span>
              </h2>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-atelier-charcoal mb-1">
                    Рекомендуемые ткани
                  </label>
                  <input
                    type="text"
                    value={fabricType}
                    onChange={(e) => setFabricType(e.target.value)}
                    placeholder="Шелк, штапель, плательная вискоза, лен, хлопок"
                    className="w-full px-3 py-2.5 min-h-[44px] text-xs border border-atelier-border rounded-sm focus:outline-none focus:border-brand-900"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-atelier-charcoal mb-1">
                      Необходимая фурнитура
                    </label>
                    <input
                      type="text"
                      value={notions}
                      onChange={(e) => setNotions(e.target.value)}
                      placeholder="Потайная молния 50 см, пуговицы 4 шт, нитки"
                      className="w-full px-3 py-2.5 min-h-[44px] text-xs border border-atelier-border rounded-sm focus:outline-none focus:border-brand-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-atelier-charcoal mb-1">
                      Расход ткани по размерам
                    </label>
                    <input
                      type="text"
                      value={consumption}
                      onChange={(e) => setConsumption(e.target.value)}
                      placeholder="42–46: 1.8 м; 48–52: 2.1 м; 54–60: 2.5 м при ширине 140 см"
                      className="w-full px-3 py-2.5 min-h-[44px] text-xs border border-atelier-border rounded-sm focus:outline-none focus:border-brand-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-atelier-charcoal mb-1">
                    Параметры и мерки готового изделия
                  </label>
                  <input
                    type="text"
                    value={measurements}
                    onChange={(e) => setMeasurements(e.target.value)}
                    placeholder="Длина спинки: 118 см; Прибавка к обхвату груди: +4 см; Прибавка к талии: +2 см"
                    className="w-full px-3 py-2.5 min-h-[44px] text-xs border border-atelier-border rounded-sm focus:outline-none focus:border-brand-900"
                  />
                </div>
              </div>
            </div>

            {/* БЛОК 4: ФОТОГРАФИИ, ЧЕРТЁЖ И ВИДЕО */}
            <div className="bg-white p-6 border border-atelier-border rounded-sm shadow-sm space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-brand-950 border-b border-atelier-border pb-3 flex items-center space-x-2">
                <ImageIcon className="w-4 h-4 text-brand-700" />
                <span>4. Медиаматериалы (Фото, Технический рисунок, Видео, Инструкция)</span>
              </h2>

              {/* Фотография обложки + PDF-выкройка — рядом, как две главные вложения товара */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-atelier-charcoal">
                    Фотографии изделия (можно добавить несколько)
                  </label>
                </div>

                {photoUploadError && (
                  <div className="p-2.5 bg-red-50 border border-red-200 rounded-sm text-xs text-red-800 flex items-center space-x-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                    <span>{photoUploadError}</span>
                  </div>
                )}

                {productImages.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {productImages.map((img) => {
                      const isBusy = photoActionId === img.id;
                      return (
                        <div
                          key={img.id}
                          className={`relative rounded-sm border overflow-hidden group ${
                            img.isCover ? "border-brand-900 ring-1 ring-brand-900" : "border-atelier-border"
                          }`}
                        >
                          <img src={img.imageUrl} alt="Фото выкройки" className="w-full aspect-[3/4] object-cover" />
                          {img.isCover && (
                            <span className="absolute top-1.5 left-1.5 text-xs font-semibold px-1.5 py-0.5 rounded bg-brand-900 text-white">
                              Обложка
                            </span>
                          )}
                          <div className="absolute inset-x-0 bottom-0 p-1.5 flex items-center justify-between gap-1 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                            {!img.isCover && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleSetCoverImage(img.id)}
                                className="text-xs font-semibold px-1.5 py-1 rounded bg-white/90 text-brand-950 hover:bg-white disabled:opacity-50"
                              >
                                Сделать обложкой
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteImage(img.id)}
                              className="ml-auto text-xs font-semibold px-1.5 py-1 rounded bg-white/90 text-red-700 hover:bg-white disabled:opacity-50 shrink-0"
                              title="Удалить фото"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="space-y-3 pt-1">
                  <div className="space-y-2">
                    <span className="text-xs text-atelier-muted block">
                      Добавить фото с компьютера (можно выбрать сразу несколько)
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={handlePhotoFileSelect}
                      disabled={isUploadingPhoto}
                      className="text-xs text-atelier-charcoal file:mr-3 file:py-2.5 file:px-3 file:min-h-[44px] file:rounded-sm file:border-0 file:text-xs file:font-semibold file:bg-brand-50 file:text-brand-900 hover:file:bg-brand-100 cursor-pointer min-h-[44px] flex items-center"
                    />
                    {isUploadingPhoto && (
                      <p className="text-xs text-brand-700 animate-pulse">
                        Загрузка фото в облачное хранилище...
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs text-atelier-muted block">
                      Или добавить по ссылке на изображение
                    </span>
                    <div className="flex items-center space-x-2">
                      <input
                        type="url"
                        value={manualImageUrl}
                        onChange={(e) => setManualImageUrl(e.target.value)}
                        placeholder="https://images.example.com/dress.jpg"
                        className="flex-1 px-3 py-2.5 min-h-[44px] text-xs border border-atelier-border rounded-sm focus:outline-none focus:border-brand-900 font-mono"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleAddImageUrl}
                        disabled={isUploadingPhoto || !manualImageUrl.trim()}
                        className="min-h-[44px] text-xs shrink-0"
                      >
                        Добавить
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              {/* PDF-выкройка (формат A4) — один файл на все размеры/ростовки */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-atelier-charcoal flex items-center space-x-1.5">
                    <FileText className="w-3.5 h-3.5 text-brand-700" />
                    <span>PDF-выкройка (формат А4)</span>
                  </label>
                  {pdfCurrentVersion ? (
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 bg-emerald-100 text-emerald-800">
                      <CheckCircle2 className="w-3 h-3" />
                      Загружено
                    </span>
                  ) : (
                    <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">Не загружено</span>
                  )}
                </div>

                {pdfVariants.length === 0 ? (
                  <p className="text-xs text-atelier-muted">
                    У товара ещё нет вариантов размер/рост — задайте их в блоке «5. Размеры и ростовки» ниже.
                  </p>
                ) : (
                  <>
                    {patternUploadError && (
                      <div className="p-2.5 bg-red-50 border border-red-200 rounded-sm text-xs text-red-800 flex items-center space-x-1.5">
                        <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                        <span>{patternUploadError}</span>
                      </div>
                    )}
                    {patternViewError && (
                      <div className="p-2.5 bg-red-50 border border-red-200 rounded-sm text-xs text-red-800 flex items-center space-x-1.5">
                        <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                        <span>{patternViewError}</span>
                      </div>
                    )}

                    <div className="space-y-3">
                      <div className="space-y-2">
                        <span className="text-xs text-atelier-muted block">
                          Способ 1: Загрузить файл с компьютера
                        </span>
                        <input
                          type="file"
                          accept="application/pdf,.pdf"
                          disabled={isUploadingPattern}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            if (file) handleUploadPatternFile(file);
                          }}
                          className="text-xs text-atelier-charcoal file:mr-3 file:py-2.5 file:px-3 file:min-h-[44px] file:rounded-sm file:border-0 file:text-xs file:font-semibold file:bg-brand-50 file:text-brand-900 hover:file:bg-brand-100 cursor-pointer min-h-[44px] flex items-center"
                        />
                        {isUploadingPattern && (
                          <p className="text-xs text-brand-700 animate-pulse">
                            Загрузка PDF в защищённое хранилище...
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <span className="text-xs text-atelier-muted block">
                          Способ 2: Или ссылка на PDF
                        </span>
                        <div className="flex items-center space-x-2">
                          <input
                            type="url"
                            value={patternUrlInput}
                            onChange={(e) => setPatternUrlInput(e.target.value)}
                            placeholder="https://.../pattern.pdf"
                            disabled={isUploadingPattern}
                            className="flex-1 px-3 py-2.5 min-h-[44px] text-xs border border-atelier-border rounded-sm focus:outline-none focus:border-brand-900 font-mono"
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={handleApplyPatternUrl}
                            disabled={isUploadingPattern || !patternUrlInput.trim()}
                            className="min-h-[44px] text-xs shrink-0"
                          >
                            Применить
                          </Button>
                        </div>
                      </div>
                    </div>

                    {pdfCurrentVersion && pdfSampleVariant && (
                      <div className="flex items-center justify-between p-3 bg-atelier-surface border border-atelier-border rounded-sm">
                        <div className="text-xs space-y-0.5">
                          <div className="font-semibold text-brand-950 flex items-center space-x-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
                            <span>v{pdfCurrentVersion.versionNumber} загружена на все размеры/ростовки (А4)</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleViewPattern(pdfSampleVariant.id, pdfCurrentVersion.id)}
                            className="text-xs text-brand-700 hover:text-brand-900 font-semibold underline"
                          >
                            Просмотреть
                          </button>
                          {!pdfCurrentVersion.isVerified && (
                            <button
                              type="button"
                              onClick={handleVerifyPattern}
                              disabled={isUploadingPattern}
                              className="text-xs text-amber-700 hover:text-amber-900 font-semibold underline disabled:opacity-50"
                            >
                              ✓ Проверил масштаб
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
              </div>

              {/* Технический рисунок */}
              <div className="pt-3 border-t border-atelier-border space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-atelier-charcoal flex items-center space-x-1.5">
                  <FileCheck2 className="w-3.5 h-3.5 text-brand-700" />
                  <span>Технический рисунок конструкции (URL)</span>
                </label>
                <input
                  type="url"
                  value={technicalDrawingUrl}
                  onChange={(e) => setTechnicalDrawingUrl(e.target.value)}
                  placeholder="https://.../technical-drawing.png"
                  className="w-full px-3 py-2.5 min-h-[44px] text-xs border border-atelier-border rounded-sm focus:outline-none focus:border-brand-900 font-mono"
                />
                {technicalDrawingUrl && (
                  <div className="p-2 bg-atelier-surface border border-atelier-border rounded-sm flex items-center space-x-3">
                    <img
                      src={technicalDrawingUrl}
                      alt="Технический рисунок"
                      className="w-16 h-16 object-contain bg-white border border-atelier-border rounded-sm"
                    />
                    <span className="text-xs text-brand-950 font-medium">
                      Предпросмотр технического рисунка
                    </span>
                  </div>
                )}
              </div>

              {/* Видео изделия */}
              <div className="pt-3 border-t border-atelier-border space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-atelier-charcoal flex items-center space-x-1.5">
                  <Video className="w-3.5 h-3.5 text-brand-700" />
                  <span>Видео готового изделия или видео-инструкция (URL)</span>
                </label>
                <input
                  type="url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://youtube.com/watch?v=... или https://rutube.ru/..."
                  className="w-full px-3 py-2.5 min-h-[44px] text-xs border border-atelier-border rounded-sm focus:outline-none focus:border-brand-900 font-mono"
                />
              </div>

              {/* Инструкция по пошиву */}
              <div className="pt-3 border-t border-atelier-border space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-atelier-charcoal flex items-center space-x-1.5">
                  <FileCheck2 className="w-3.5 h-3.5 text-brand-700" />
                  <span>Инструкция по пошиву (PDF)</span>
                </label>

                {instructionUploadError && (
                  <div className="p-2.5 bg-red-50 border border-red-200 rounded-sm text-xs text-red-800 flex items-center space-x-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                    <span>{instructionUploadError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    disabled={isUploadingInstruction}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) handleUploadInstructionFile(file);
                    }}
                    className="text-xs text-atelier-charcoal file:mr-2 file:py-1.5 file:px-3 file:rounded-sm file:border-0 file:text-xs file:font-semibold file:bg-brand-50 file:text-brand-900 hover:file:bg-brand-100 cursor-pointer"
                  />
                  <div className="flex items-center gap-1.5">
                    <input
                      type="url"
                      value={instructionUrlInput}
                      onChange={(e) => setInstructionUrlInput(e.target.value)}
                      placeholder="или ссылка на PDF"
                      disabled={isUploadingInstruction}
                      className="flex-1 px-2.5 py-1.5 text-xs border border-atelier-border rounded-sm focus:outline-none focus:border-brand-900 font-mono"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleApplyInstructionUrl}
                      disabled={isUploadingInstruction || !instructionUrlInput.trim()}
                      className="text-xs shrink-0"
                    >
                      Загрузить
                    </Button>
                  </div>
                </div>

                {isUploadingInstruction && (
                  <p className="text-xs text-brand-700 animate-pulse">Загрузка инструкции в хранилище...</p>
                )}

                {instructionFile && (
                  <div className="flex items-center space-x-1.5 text-xs text-emerald-800">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Загружена: v{instructionFile.version} · {instructionFile.fileName}</span>
                  </div>
                )}
              </div>
            </div>

            {/* БЛОК 5: РАЗМЕРЫ, РОСТОВКИ И ФОРМАТЫ */}
            <div className="bg-white p-6 border border-atelier-border rounded-sm shadow-sm space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-brand-950 border-b border-atelier-border pb-3 flex items-center space-x-2">
                <Layers className="w-4 h-4 text-brand-700" />
                <span>5. Размеры, ростовки и форматы</span>
              </h2>

              <div>
                <span className="block text-xs font-semibold text-atelier-charcoal mb-2">Уже в наличии:</span>
                {existingVariants.length === 0 ? (
                  <p className="text-xs text-atelier-muted">Вариантов пока нет.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {existingVariants.map((v, i) => (
                      <span
                        key={i}
                        className="text-xs font-mono px-2 py-1 bg-atelier-surface border border-atelier-border rounded-sm"
                      >
                        {v.size.code} · {v.height.label} · {v.format.label}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-atelier-border space-y-4">
                <span className="block text-xs font-semibold text-atelier-charcoal">Добавить ещё:</span>

                <div>
                  <label className="block text-xs text-atelier-muted mb-1.5">Размеры</label>
                  <div className="flex flex-wrap gap-2">
                    {availableSizes.map((sz) => {
                      const isSelected = addSizes.includes(sz.code);
                      return (
                        <button
                          type="button"
                          key={sz.id}
                          onClick={() => toggleAddSize(sz.code)}
                          className={`min-h-[40px] px-3 text-xs rounded-sm border transition-colors ${
                            isSelected
                              ? "bg-brand-950 text-white border-brand-950 font-bold"
                              : "bg-white text-atelier-charcoal border-atelier-border hover:border-brand-900"
                          }`}
                        >
                          {sz.code}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-atelier-muted mb-1.5">Ростовки</label>
                  <div className="flex flex-wrap gap-2">
                    {availableHeights.map((h) => {
                      const isSelected = addHeights.includes(h.code);
                      return (
                        <button
                          type="button"
                          key={h.id}
                          onClick={() => toggleAddHeight(h.code)}
                          className={`min-h-[40px] px-3 text-xs rounded-sm border transition-colors ${
                            isSelected
                              ? "bg-brand-950 text-white border-brand-950 font-bold"
                              : "bg-white text-atelier-charcoal border-atelier-border hover:border-brand-900"
                          }`}
                        >
                          {h.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {addVariantsError && (
                  <p className="text-xs text-red-700 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {addVariantsError}
                  </p>
                )}
                {addVariantsSuccess && (
                  <p className="text-xs text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    {addVariantsSuccess}
                  </p>
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isAddingVariants || addSizes.length === 0 || addHeights.length === 0}
                  isLoading={isAddingVariants}
                  onClick={handleAddVariants}
                  className="text-xs"
                >
                  Добавить выбранные варианты
                </Button>
              </div>
            </div>

            {/* Bottom Submit Bar */}
            <div className="flex items-center justify-between p-4 bg-white border border-atelier-border rounded-sm">
              <Link href="/admin/products">
                <Button variant="outline" type="button" disabled={isSubmitting} className="min-h-[44px] px-5 text-xs sm:h-9 sm:min-h-0">
                  Отмена
                </Button>
              </Link>
              <Button
                type="submit"
                disabled={isSubmitting || isUploadingPhoto}
                className="min-h-[44px] px-6 sm:h-9 sm:min-h-0 bg-brand-900 hover:bg-brand-950 text-white text-xs font-semibold"
              >
                <Save className="w-4 h-4 mr-2" />
                {isUploadingPhoto ? "Загрузка фото..." : isSubmitting ? "Сохранение..." : "Сохранить изменения"}
              </Button>
            </div>
          </form>
        </div>

        {/* RIGHT COLUMN: LIVE PREVIEW CARD (Sticky) */}
        <div className="lg:col-span-1 sticky top-6 space-y-4">
          <div className="bg-white border border-atelier-border rounded-sm shadow-sm overflow-hidden">
            <div className="p-3 bg-atelier-surface border-b border-atelier-border flex items-center justify-between">
              <span className="text-xs uppercase font-bold tracking-wider text-atelier-muted flex items-center space-x-1">
                <Eye className="w-3.5 h-3.5 text-brand-700" />
                <span>Предпросмотр на сайте</span>
              </span>
              <span className={`text-xs font-bold uppercase px-1.5 py-0.5 rounded ${isActive ? "bg-emerald-100 text-emerald-800" : "bg-gray-200 text-gray-700"}`}>
                {isActive ? "Опубликована" : "Черновик"}
              </span>
            </div>

            {/* Visual Card simulation */}
            <div className="p-4 space-y-3">
              <div className="aspect-[3/4] bg-atelier-surface relative rounded-sm overflow-hidden border border-atelier-border">
                {coverImageUrl ? (
                  <img
                    src={coverImageUrl}
                    alt={title || "Предпросмотр"}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-atelier-muted">
                    <Package className="w-10 h-10 stroke-1 mb-1" />
                    <span className="text-xs">Фото отсутствует</span>
                  </div>
                )}

                {/* Badges in top-left */}
                <div className="absolute top-2 left-2 flex flex-col gap-1 items-start">
                  {isNew && (
                    <span className="bg-blue-600 text-white text-xs font-bold px-2 py-0.5 uppercase tracking-wider rounded-sm shadow-sm">
                      Новинка
                    </span>
                  )}
                  {isBestseller && (
                    <span className="bg-amber-600 text-white text-xs font-bold px-2 py-0.5 uppercase tracking-wider rounded-sm shadow-sm">
                      Хит
                    </span>
                  )}
                  {isPopular && (
                    <span className="bg-emerald-600 text-white text-xs font-bold px-2 py-0.5 uppercase tracking-wider rounded-sm shadow-sm">
                      Популярно
                    </span>
                  )}
                  {isDiscountActive && (
                    <span className="bg-rose-600 text-white text-xs font-bold px-2 py-0.5 uppercase tracking-wider rounded-sm shadow-sm">
                      -{discountPercent}%
                    </span>
                  )}
                </div>

                {/* Technical Drawing Thumbnail */}
                {technicalDrawingUrl && (
                  <div className="absolute bottom-2 right-2 w-12 h-12 bg-white/90 backdrop-blur-sm p-1 rounded-sm border border-atelier-border shadow-sm">
                    <img
                      src={technicalDrawingUrl}
                      alt="Эскиз"
                      className="w-full h-full object-contain"
                    />
                  </div>
                )}
              </div>

              <div>
                <span className="text-xs uppercase tracking-wider text-atelier-muted font-medium">
                  {categories.find((c) => c.id === categoryId)?.title || "Категория"}
                </span>
                <h3 className="font-serif font-bold text-base text-brand-950 leading-tight">
                  {title || "Название выкройки"}
                </h3>
                <p className="text-xs text-atelier-muted line-clamp-2 mt-1">
                  {shortDescription || description || "Краткое описание модели"}
                </p>
              </div>

              {/* Price section in preview */}
              <div className="pt-2 border-t border-atelier-border flex items-baseline justify-between">
                <div>
                  <span className="text-xs uppercase text-atelier-muted block">Цена за размер:</span>
                  <div className="flex items-baseline space-x-2">
                    {isDiscountActive ? (
                      <>
                        <span className="font-serif text-lg font-bold text-rose-700">
                          {parsedDiscountPrice} KGS
                        </span>
                        <span className="text-xs text-atelier-muted line-through">
                          {parsedBasePrice} KGS
                        </span>
                      </>
                    ) : (
                      <span className="font-serif text-lg font-bold text-brand-950">
                        {parsedBasePrice} KGS
                      </span>
                    )}
                  </div>
                </div>

                {hasBundleOption && (
                  <div className="text-right">
                    <span className="text-xs uppercase text-atelier-muted block">Комплект ALL:</span>
                    <span className="font-serif text-sm font-bold text-brand-800 bg-brand-50 px-2 py-0.5 rounded-sm border border-brand-200">
                      {bundlePrice || "0"} KGS
                    </span>
                  </div>
                )}
              </div>

              {/* Quick links box */}
              <div className="pt-3 border-t border-atelier-border space-y-2">
                <Link
                  href={`/catalog/${slug}`}
                  target="_blank"
                  className="w-full block text-center py-2 px-3 bg-brand-50 hover:bg-brand-100 text-brand-900 border border-brand-200 rounded-sm text-xs font-semibold transition-colors"
                >
                  <Eye className="w-3.5 h-3.5 inline mr-1 text-brand-700" />
                  Посмотреть страницу на сайте
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}