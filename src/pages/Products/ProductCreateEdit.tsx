import { useEffect, useMemo, useState } from "react";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import PageMeta from "../../components/common/PageMeta";
import ComponentCard from "../../components/common/ComponentCard";
import Label from "../../components/form/Label";
import Input from "../../components/form/input/InputField";
import TextArea from "../../components/form/input/TextArea";
import FileInput from "../../components/form/input/FileInput";
import Checkbox from "../../components/form/input/Checkbox";
import Button from "../../components/ui/button/Button";
import { TrashBinIcon } from "../../icons/index.ts";
import ApiRequest, { ApiResponse } from "../../classes/ApiRequest";
import ToastrNotification from "../../classes/ToastrNotification";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { ROUTES } from "../../routes";
import { Permission } from "../../classes/Permission.ts";
import { MediaDisplay, selectClassName } from "../../utils/adminForm";

type VarietyRow = {
  clientKey: string;
  uuid: string;
  title: string;
  quantity: number;
  is_default: boolean;
};

type GalleryDraft = {
  file: File;
  url: string;
};

const STATUS_OPTIONS = [
  { value: "available", label: "موجود" },
  { value: "out_of_stock", label: "ناموجود" },
  { value: "unavailable", label: "غیرقابل فروش" },
  { value: "draft", label: "پیش‌نویس" },
];

const SLUG_PATTERN = /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/;

const addIconButtonClass =
  "inline-flex h-7 w-7 items-center justify-center rounded-md border border-gray-300 text-sm leading-none text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/[0.03]";

const deleteIconButtonClass =
  "inline-flex h-7 w-7 items-center justify-center rounded-md bg-error-500 text-white hover:bg-error-600";

function productImageUrl(media?: MediaDisplay | null) {
  return media?.url || "";
}

function nextClientKey() {
  return `row-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function ProductCreateEdit() {
  if (Permission.check(["super_admin"]) === false) return <Navigate to={ROUTES.home} replace />;

  const { id } = useParams();
  const isUpdateMode = Boolean(id);
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: "",
    short_description: "",
    description: "",
    price: 0,
    quantity: 0,
    weight: null as number | null,
    discount: 0,
    discount_type: "flat",
    meta_title: "",
    meta_description: "",
    slug: "",
    priority: 1,
    status: "draft",
    main_image: null as MediaDisplay | null,
  });
  const [hasDiscount, setHasDiscount] = useState(false);
  const [varieties, setVarieties] = useState<VarietyRow[]>([]);
  const [existingImages, setExistingImages] = useState<MediaDisplay[]>([]);
  const [deletedImageIds, setDeletedImageIds] = useState<number[]>([]);
  const [mainImageFile, setMainImageFile] = useState<File | null>(null);
  const [galleryDrafts, setGalleryDrafts] = useState<GalleryDraft[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isUpdateMode) return;
    ApiRequest.call("api/admin/products/" + id, "GET").then((response) => {
      const data = response.data.product;
      const discountHasValue = data.discount !== null && data.discount !== undefined && data.discount !== "";
      setHasDiscount(discountHasValue);
      setForm({
        title: data.title ?? "",
        short_description: data.short_description ?? "",
        description: data.description ?? "",
        price: data.price ?? 0,
        quantity: data.quantity ?? 0,
        weight: data.weight === null || data.weight === undefined || data.weight === "" ? null : Number(data.weight),
        discount: discountHasValue ? data.discount : 0,
        discount_type: data.discount_type ?? "flat",
        meta_title: data.meta_title ?? "",
        meta_description: data.meta_description ?? "",
        slug: data.slug ?? "",
        priority: data.priority ?? 1,
        status: data.status ?? "draft",
        main_image: data.main_image ?? null,
      });
      const loadedVarieties = Array.isArray(data.varieties) ? data.varieties : [];
      setVarieties(
        loadedVarieties.map((item: any, index: number) => ({
          clientKey: item.uuid || `loaded-${index}`,
          uuid: item.uuid ?? "",
          title: item.title ?? "",
          quantity: Number(item.quantity ?? 0),
          is_default: Boolean(item.is_default),
        }))
      );
      setExistingImages(Array.isArray(data.images) ? data.images : []);
    });
  }, [isUpdateMode, id]);

  const hasVarieties = varieties.length > 0;
  const varietyQuantitySum = varieties.reduce((sum, item) => sum + (Number.isFinite(item.quantity) ? item.quantity : 0), 0);

  const currentImageUrl = useMemo(
    () => (mainImageFile ? URL.createObjectURL(mainImageFile) : productImageUrl(form.main_image)),
    [mainImageFile, form.main_image]
  );

  const insertVariety = (index: number) => {
    setVarieties((prev) => {
      const created: VarietyRow = {
        clientKey: nextClientKey(),
        uuid: "",
        title: "",
        quantity: 0,
        is_default: prev.length === 0,
      };
      const next = [...prev];
      next.splice(index, 0, created);
      return next;
    });
  };

  const updateVariety = (clientKey: string, patch: Partial<VarietyRow>) => {
    setVarieties((prev) => prev.map((item) => (item.clientKey === clientKey ? { ...item, ...patch } : item)));
  };

  const setVarietyDefault = (clientKey: string, checked: boolean) => {
    setVarieties((prev) =>
      prev.map((item) => {
        if (item.clientKey === clientKey) return { ...item, is_default: checked };
        return checked ? { ...item, is_default: false } : item;
      })
    );
  };

  const removeVariety = (clientKey: string) => {
    setVarieties((prev) => prev.filter((item) => item.clientKey !== clientKey));
  };

  const removeExistingImage = (image: MediaDisplay) => {
    if (image.id) setDeletedImageIds((prev) => (prev.includes(image.id!) ? prev : [...prev, image.id!]));
    setExistingImages((prev) => prev.filter((item) => item.id !== image.id));
  };

  const removeGalleryDraft = (url: string) => {
    setGalleryDrafts((prev) => {
      const target = prev.find((item) => item.url === url);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((item) => item.url !== url);
    });
  };

  const handleSubmit = async () => {
    const slug = form.slug.trim();
    if (!SLUG_PATTERN.test(slug)) {
      ToastrNotification.error("اسلاگ باید فقط با حروف و اعداد انگلیسی باشد و بخش‌ها با خط تیره (-) از هم جدا شوند");
      return;
    }
    if (!form.title.trim()) {
      ToastrNotification.error("عنوان محصول الزامی است");
      return;
    }
    if (!Number.isInteger(form.price) || form.price < 0) {
      ToastrNotification.error("قیمت باید عدد صحیح صفر یا بزرگ‌تر باشد");
      return;
    }
    if (form.weight !== null && (!Number.isInteger(form.weight) || form.weight < 0)) {
      ToastrNotification.error("وزن باید عدد صحیح صفر یا بزرگ‌تر باشد");
      return;
    }
    if (!hasVarieties && (!Number.isInteger(form.quantity) || form.quantity < 0)) {
      ToastrNotification.error("موجودی باید عدد صحیح صفر یا بزرگ‌تر باشد");
      return;
    }
    if (hasVarieties) {
      for (const variety of varieties) {
        if (!variety.title.trim()) {
          ToastrNotification.error("عنوان همه تنوع‌ها الزامی است");
          return;
        }
        if (!Number.isInteger(variety.quantity) || variety.quantity < 0) {
          ToastrNotification.error("موجودی هر تنوع باید عدد صحیح صفر یا بزرگ‌تر باشد");
          return;
        }
      }
    }
    if (hasDiscount) {
      if (form.discount_type === "percentage") {
        if (!Number.isInteger(form.discount) || form.discount < 1 || form.discount > 100) {
          ToastrNotification.error("تخفیف درصدی باید عددی بین ۱ تا ۱۰۰ باشد");
          return;
        }
      } else if (form.discount_type === "flat") {
        if (!Number.isInteger(form.discount) || form.discount < 0 || form.discount > form.price) {
          ToastrNotification.error("تخفیف مبلغی نباید از قیمت محصول بزرگ‌تر باشد");
          return;
        }
      } else {
        ToastrNotification.error("نوع تخفیف را انتخاب کنید");
        return;
      }
    }
    if (!isUpdateMode && !mainImageFile) {
      ToastrNotification.error("تصویر اصلی الزامی است");
      return;
    }

    const varietyPayload = hasVarieties
      ? varieties.map((item) => ({
          ...(item.uuid ? { uuid: item.uuid } : {}),
          title: item.title.trim(),
          quantity: item.quantity,
          is_default: item.is_default,
        }))
      : null;

    setIsSubmitting(true);
    try {
      const galleryFiles = galleryDrafts.map((item) => item.file);
      const hasNewImages = galleryFiles.length > 0;
      const hasFiles = Boolean(mainImageFile || hasNewImages);
      const payload: Record<string, any> = {
        title: form.title.trim(),
        short_description: form.short_description,
        description: form.description,
        price: form.price,
        weight: form.weight,
        discount: hasDiscount ? form.discount : null,
        discount_type: hasDiscount ? form.discount_type : null,
        meta_title: form.meta_title,
        meta_description: form.meta_description,
        slug,
        priority: form.priority || 1,
        status: form.status,
      };
      if (!hasVarieties) payload.quantity = form.quantity;
      if (hasFiles) payload.varieties = JSON.stringify(varietyPayload ?? []);
      else payload.varieties = varietyPayload;
      if (mainImageFile) payload.main_image = mainImageFile;
      if (hasNewImages) payload[hasFiles ? "images[]" : "images"] = galleryFiles;
      if (isUpdateMode && deletedImageIds.length) {
        payload[hasFiles ? "images_deleted_ids[]" : "images_deleted_ids"] = deletedImageIds;
      }
      if (isUpdateMode && hasFiles) payload._method = "PUT";

      const response: ApiResponse = await ApiRequest.call(
        isUpdateMode ? "api/admin/products/" + id : "api/admin/products",
        isUpdateMode && !hasFiles ? "PUT" : "POST",
        payload,
        null,
        true,
        true,
        hasFiles
      );
      if (response.success) navigate(ROUTES.productIndex);
      else ToastrNotification.error(response.message || "خطا در ذخیره محصول");
    } catch (error) {
      console.log("error in ProductCreateEdit", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      <PageMeta title={isUpdateMode ? "ویرایش محصول" : "ایجاد محصول"} />
      <PageBreadcrumb pageTitle={isUpdateMode ? "ویرایش محصول" : "ایجاد محصول"} onBack={() => navigate(ROUTES.productIndex)} />
      <ComponentCard title="اطلاعات محصول">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <Label>عنوان</Label>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div>
            <Label>وضعیت</Label>
            <select className={selectClassName} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              {STATUS_OPTIONS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>قیمت</Label>
            <Input
              type="text"
              numberFormat
              value={form.price}
              onChange={(e) => setForm({ ...form, price: parseInt(e.target.value, 10) || 0 })}
            />
          </div>
          <div>
            <Label>موجودی</Label>
            <Input
              type="number"
              value={hasVarieties ? varietyQuantitySum : form.quantity}
              disabled={hasVarieties}
              onChange={(e) => setForm({ ...form, quantity: parseInt(e.target.value, 10) || 0 })}
            />
            {hasVarieties && (
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                این محصول تنوع دارد. موجودی برابر جمع موجودی تنوع‌هاست و توسط سرور ذخیره می‌شود.
              </p>
            )}
          </div>
          <div>
            <Label>وزن</Label>
            <Input
              type="number"
              value={form.weight ?? ""}
              onChange={(e) => setForm({ ...form, weight: e.target.value === "" ? null : parseInt(e.target.value, 10) || 0 })}
            />
          </div>
          <div>
            <Label>اولویت</Label>
            <Input
              type="number"
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: parseInt(e.target.value, 10) || 1 })}
            />
          </div>
          <div>
            <Label>اسلاگ</Label>
            <Input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              فقط حروف و اعداد انگلیسی؛ کلمات را با خط تیره (-) جدا کنید. مثال: english-book
            </p>
          </div>
          <div>
            <Label>تخفیف</Label>
            <select className={selectClassName} value={hasDiscount ? "1" : "0"} onChange={(e) => setHasDiscount(e.target.value === "1")}>
              <option value="0">ندارد</option>
              <option value="1">دارد</option>
            </select>
          </div>
          {hasDiscount && (
            <>
              <div>
                <Label>نوع تخفیف</Label>
                <select
                  className={selectClassName}
                  value={form.discount_type}
                  onChange={(e) => setForm({ ...form, discount_type: e.target.value })}
                >
                  <option value="flat">مبلغی</option>
                  <option value="percentage">درصدی</option>
                </select>
              </div>
              <div>
                <Label>مقدار تخفیف</Label>
                <Input
                  type="number"
                  value={form.discount}
                  onChange={(e) => setForm({ ...form, discount: parseInt(e.target.value, 10) || 0 })}
                />
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {form.discount_type === "percentage" ? "برای تخفیف درصدی عددی بین ۱ تا ۱۰۰ وارد کنید." : "مبلغ تخفیف نباید از قیمت محصول بیشتر باشد."}
                </p>
              </div>
            </>
          )}
          <div className="md:col-span-2">
            <Label>توضیح کوتاه</Label>
            <TextArea rows={3} value={form.short_description} onChange={(value) => setForm({ ...form, short_description: value })} />
          </div>
          <div className="md:col-span-2">
            <Label>توضیحات</Label>
            <TextArea rows={5} value={form.description} onChange={(value) => setForm({ ...form, description: value })} />
          </div>
          <div>
            <Label>متا عنوان</Label>
            <Input value={form.meta_title} onChange={(e) => setForm({ ...form, meta_title: e.target.value })} />
          </div>
          <div>
            <Label>متا توضیحات</Label>
            <Input value={form.meta_description} onChange={(e) => setForm({ ...form, meta_description: e.target.value })} />
          </div>
        </div>

        <div className="mt-8 border-t border-gray-200 pt-6 dark:border-gray-800">
          <div className="mb-4">
            <h3 className="text-base font-medium text-gray-800 dark:text-white/90">تنوع‌ها</h3>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              بدون تنوع، موجودی متعلق به خود محصول است. با افزودن تنوع، موجودی محصول از جمع موجودی تنوع‌ها ساخته می‌شود و قابل ویرایش نیست.
            </p>
          </div>
          {varieties.length === 0 ? (
            <button type="button" aria-label="افزودن تنوع" className={addIconButtonClass} onClick={() => insertVariety(0)}>
              +
            </button>
          ) : (
            <div className="space-y-3">
              {varieties.map((variety, index) => (
                <div key={variety.clientKey} className="rounded-lg border border-gray-200 p-3 dark:border-gray-800">
                  <div className="mb-3 flex w-full justify-start" dir="ltr">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="افزودن تنوع"
                        className={addIconButtonClass}
                        onClick={() => insertVariety(index + 1)}
                      >
                        +
                      </button>
                      <button
                        type="button"
                        aria-label="حذف تنوع"
                        className={deleteIconButtonClass}
                        onClick={() => removeVariety(variety.clientKey)}
                      >
                        <TrashBinIcon className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-col gap-3 md:flex-row md:items-end">
                    <div className="min-w-0 flex-1">
                      <Label>عنوان تنوع {index + 1}</Label>
                      <Input value={variety.title} onChange={(e) => updateVariety(variety.clientKey, { title: e.target.value })} />
                    </div>
                    <div className="w-full md:w-40">
                      <Label>موجودی</Label>
                      <Input
                        type="number"
                        value={variety.quantity}
                        onChange={(e) => updateVariety(variety.clientKey, { quantity: parseInt(e.target.value, 10) || 0 })}
                      />
                    </div>
                    <div className="flex h-11 shrink-0 items-center">
                      <Checkbox
                        id={`variety-default-${variety.clientKey}`}
                        label="پیش‌فرض"
                        checked={variety.is_default}
                        onChange={(checked) => setVarietyDefault(variety.clientKey, checked)}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 border-t border-gray-200 pt-6 md:grid-cols-2 dark:border-gray-800">
          <div>
            <Label>{isUpdateMode ? "تصویر اصلی (اختیاری)" : "تصویر اصلی"}</Label>
            {currentImageUrl && <img src={currentImageUrl} alt="" className="mb-3 h-24 w-24 rounded-lg object-cover" />}
            <FileInput accept="image/jpeg,image/png,image/jpg,image/webp" onChange={(e) => setMainImageFile(e.target.files?.[0] ?? null)} />
          </div>
          <div>
            <Label>تصاویر</Label>
            {existingImages.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {existingImages.map((image) => (
                  <div key={image.id} className="relative">
                    <img src={productImageUrl(image)} alt="" className="h-20 w-20 rounded-lg object-cover" />
                    <button
                      type="button"
                      className="absolute -top-2 -left-2 rounded-full bg-white px-1.5 text-xs text-error-500 shadow dark:bg-gray-900"
                      onClick={() => removeExistingImage(image)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
            {galleryDrafts.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {galleryDrafts.map((item) => (
                  <div key={item.url} className="relative">
                    <img src={item.url} alt="" className="h-20 w-20 rounded-lg object-cover" />
                    <button
                      type="button"
                      className="absolute -top-2 -left-2 rounded-full bg-white px-1.5 text-xs text-error-500 shadow dark:bg-gray-900"
                      onClick={() => removeGalleryDraft(item.url)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
            <FileInput
              accept="image/jpeg,image/png,image/jpg,image/webp"
              multiple
              onChange={(e) => {
                const files = e.target.files ? Array.from(e.target.files) : [];
                setGalleryDrafts((prev) => [...prev, ...files.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
              }}
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <Button variant="success" size="md" onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? "در حال ذخیره..." : "ذخیره"}
          </Button>
        </div>
      </ComponentCard>
    </div>
  );
}
