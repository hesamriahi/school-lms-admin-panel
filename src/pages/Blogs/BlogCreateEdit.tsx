import { useEffect, useMemo, useState } from "react";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import PageMeta from "../../components/common/PageMeta";
import ComponentCard from "../../components/common/ComponentCard";
import Label from "../../components/form/Label";
import Input from "../../components/form/input/InputField";
import FileInput from "../../components/form/input/FileInput";
import RichTextEditor from "../../components/form/input/RichTextEditor";
import Switch from "../../components/form/switch/Switch";
import Button from "../../components/ui/button/Button";
import ApiRequest from "../../classes/ApiRequest";
import ToastrNotification from "../../classes/ToastrNotification";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { ROUTES } from "../../routes";
import { Permission } from "../../classes/Permission.ts";
import { MediaDisplay, mediaUrl, submitAdminResource } from "../../utils/adminForm";

type GalleryDraft = {
  file: File;
  url: string;
};

const IMAGE_ACCEPT = "image/jpeg,image/png,image/jpg,image/webp";

function plainText(html: string) {
  return html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();
}

export default function BlogCreateEdit() {
  if (Permission.check(["super_admin"]) === false) return <Navigate to={ROUTES.home} replace />;

  const { id } = useParams();
  const isUpdateMode = Boolean(id);
  const navigate = useNavigate();
  const [isLoaded, setIsLoaded] = useState(!isUpdateMode);
  const [form, setForm] = useState({
    title: "",
    slug: "",
    body: "",
    is_active: true,
    meta_title: "",
    meta_description: "",
    main_image: null as MediaDisplay | null,
  });
  const [mainImageFile, setMainImageFile] = useState<File | null>(null);
  const [existingImages, setExistingImages] = useState<MediaDisplay[]>([]);
  const [deletedImageIds, setDeletedImageIds] = useState<number[]>([]);
  const [galleryDrafts, setGalleryDrafts] = useState<GalleryDraft[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isUpdateMode) return;
    ApiRequest.call("api/admin/blogs/" + id, "GET").then((response) => {
      const data = response.data.blog;
      setForm({
        title: data.title ?? "",
        slug: data.slug ?? "",
        body: data.body ?? "",
        is_active: Boolean(data.is_active),
        meta_title: data.meta_title ?? "",
        meta_description: data.meta_description ?? "",
        main_image: data.main_image ?? null,
      });
      setExistingImages(Array.isArray(data.images) ? data.images : []);
      setIsLoaded(true);
    });
  }, [isUpdateMode, id]);

  const currentImageUrl = useMemo(
    () => (mainImageFile ? URL.createObjectURL(mainImageFile) : mediaUrl(form.main_image)),
    [mainImageFile, form.main_image]
  );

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
    if (!form.title.trim()) {
      ToastrNotification.error("عنوان مقاله الزامی است");
      return;
    }
    if (!form.slug.trim()) {
      ToastrNotification.error("اسلاگ الزامی است");
      return;
    }
    if (!plainText(form.body)) {
      ToastrNotification.error("متن مقاله الزامی است");
      return;
    }
    if (!isUpdateMode && !mainImageFile) {
      ToastrNotification.error("تصویر اصلی الزامی است");
      return;
    }

    setIsSubmitting(true);
    try {
      const galleryFiles = galleryDrafts.map((item) => item.file);
      const hasFiles = Boolean(mainImageFile || galleryFiles.length);
      const payload: Record<string, any> = {
        title: form.title.trim(),
        slug: form.slug.trim(),
        body: form.body,
        is_active: form.is_active ? 1 : 0,
        meta_title: form.meta_title.trim() || null,
        meta_description: form.meta_description.trim() || null,
      };
      if (mainImageFile) payload.main_image = mainImageFile;
      if (galleryFiles.length) payload[hasFiles ? "images[]" : "images"] = galleryFiles;
      if (isUpdateMode && deletedImageIds.length) {
        payload[hasFiles ? "images_deleted_ids[]" : "images_deleted_ids"] = deletedImageIds;
      }

      const response = await submitAdminResource(
        isUpdateMode ? "api/admin/blogs/" + id : "api/admin/blogs",
        isUpdateMode,
        payload,
        hasFiles
      );
      if (response.success) navigate(ROUTES.blogIndex);
      else ToastrNotification.error(response.message || "خطا در ذخیره مقاله");
    } catch (error) {
      console.log("error in BlogCreateEdit", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      <PageMeta title={isUpdateMode ? "ویرایش مقاله" : "ایجاد مقاله"} />
      <PageBreadcrumb pageTitle={isUpdateMode ? "ویرایش مقاله" : "ایجاد مقاله"} onBack={() => navigate(ROUTES.blogIndex)} />
      <ComponentCard title="اطلاعات مقاله">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <Label>عنوان</Label>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div>
            <Label>اسلاگ</Label>
            <Input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
          </div>
          <div className="md:col-span-2">
            <Label>متن مقاله</Label>
            {isLoaded && <RichTextEditor value={form.body} onChange={(body) => setForm((prev) => ({ ...prev, body }))} />}
          </div>
          <div>
            <Label>متا عنوان</Label>
            <Input value={form.meta_title} onChange={(e) => setForm({ ...form, meta_title: e.target.value })} />
          </div>
          <div>
            <Label>متا توضیحات</Label>
            <Input value={form.meta_description} onChange={(e) => setForm({ ...form, meta_description: e.target.value })} />
          </div>
          {isLoaded && (
            <div>
              <Label>وضعیت</Label>
              <div className="mt-2">
                <Switch
                  key={`is_active-${form.is_active}`}
                  label="مقاله فعال است"
                  defaultChecked={form.is_active}
                  onChange={(checked) => setForm({ ...form, is_active: checked })}
                />
              </div>
            </div>
          )}
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 border-t border-gray-200 pt-6 md:grid-cols-2 dark:border-gray-800">
          <div>
            <Label>{isUpdateMode ? "تصویر اصلی (اختیاری)" : "تصویر اصلی"}</Label>
            {currentImageUrl && <img src={currentImageUrl} alt="" className="mb-3 h-24 w-24 rounded-lg object-cover" />}
            <FileInput accept={IMAGE_ACCEPT} onChange={(e) => setMainImageFile(e.target.files?.[0] ?? null)} />
          </div>
          <div>
            <Label>تصاویر مقاله</Label>
            {existingImages.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {existingImages.map((image) => (
                  <div key={image.id} className="relative">
                    <img src={mediaUrl(image)} alt="" className="h-20 w-20 rounded-lg object-cover" />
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
              accept={IMAGE_ACCEPT}
              multiple
              onChange={(e) => {
                const files = e.target.files ? Array.from(e.target.files) : [];
                setGalleryDrafts((prev) => [...prev, ...files.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
                e.target.value = "";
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
