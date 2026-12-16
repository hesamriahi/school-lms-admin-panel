import { useEffect, useMemo, useState } from "react";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import PageMeta from "../../components/common/PageMeta";
import ComponentCard from "../../components/common/ComponentCard";
import Label from "../../components/form/Label";
import Input from "../../components/form/input/InputField";
import TextArea from "../../components/form/input/TextArea";
import FileInput from "../../components/form/input/FileInput";
import Switch from "../../components/form/switch/Switch";
import Button from "../../components/ui/button/Button";
import ApiRequest from "../../classes/ApiRequest";
import ToastrNotification from "../../classes/ToastrNotification";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { ROUTES } from "../../routes";
import { Permission } from "../../classes/Permission.ts";
import { MediaDisplay, mediaUrl, submitAdminResource } from "../../utils/adminForm";

export default function GalleryCreateEdit() {
  if (Permission.check(["super_admin"]) === false) return <Navigate to={ROUTES.home} replace />;

  const { id } = useParams();
  const isUpdateMode = Boolean(id);
  const navigate = useNavigate();
  const [isLoaded, setIsLoaded] = useState(!isUpdateMode);
  const [form, setForm] = useState({
    title: "",
    slug: "",
    description: "",
    priority: 1,
    is_active: true,
    show_in_home: true,
    main_image: null as MediaDisplay | null,
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isUpdateMode) {
      ApiRequest.call("api/admin/galleries/" + id, "GET").then((response) => {
        const data = response.data.gallery;
        setForm({
          title: data.title ?? "",
          slug: data.slug ?? "",
          description: data.description ?? "",
          priority: data.priority ?? 1,
          is_active: Boolean(data.is_active),
          show_in_home: Boolean(data.show_in_home),
          main_image: data.main_image ?? null,
        });
        setIsLoaded(true);
      });
    }
  }, [isUpdateMode, id]);

  const handleSubmit = async () => {
    if (!form.title || !form.slug) {
      ToastrNotification.error("عنوان و اسلاگ الزامی است");
      return;
    }
    if (!isUpdateMode && !imageFile) {
      ToastrNotification.error("تصویر اصلی گالری الزامی است");
      return;
    }
    setIsSubmitting(true);
    try {
      const hasFiles = Boolean(imageFile);
      const payload: Record<string, any> = {
        title: form.title,
        slug: form.slug,
        description: form.description,
        priority: form.priority,
        is_active: form.is_active ? 1 : 0,
        show_in_home: form.show_in_home ? 1 : 0,
      };
      if (imageFile) payload.main_image = imageFile;
      const response = await submitAdminResource(
        isUpdateMode ? "api/admin/galleries/" + id : "api/admin/galleries",
        isUpdateMode,
        payload,
        hasFiles
      );
      if (response.success) navigate(ROUTES.galleryIndex);
      else ToastrNotification.error(response.message || "خطا در ذخیره گالری");
    } catch (error) {
      console.log("error in GalleryCreateEdit", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentImageUrl = useMemo(
    () => (imageFile ? URL.createObjectURL(imageFile) : mediaUrl(form.main_image)),
    [imageFile, form.main_image]
  );

  return (
    <div>
      <PageMeta title={isUpdateMode ? "ویرایش گالری" : "ایجاد گالری"} />
      <PageBreadcrumb pageTitle={isUpdateMode ? "ویرایش گالری" : "ایجاد گالری"} onBack={() => navigate(ROUTES.galleryIndex)} />
      <ComponentCard title="اطلاعات گالری">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <Label>عنوان</Label>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div>
            <Label>اسلاگ</Label>
            <Input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
          </div>
          <div>
            <Label>اولویت</Label>
            <Input type="number" value={form.priority} onChange={(e) => setForm({ ...form, priority: parseInt(e.target.value) || 1 })} />
          </div>
          <div className="md:col-span-2">
            <Label>توضیحات</Label>
            <TextArea rows={4} value={form.description} onChange={(value) => setForm({ ...form, description: value })} />
          </div>
          <div>
            <Label>{isUpdateMode ? "تصویر اصلی (اختیاری)" : "تصویر اصلی"}</Label>
            {currentImageUrl && <img src={currentImageUrl} alt="" className="mb-3 h-20 w-32 rounded-lg object-cover" />}
            <FileInput accept="image/jpeg,image/png,image/jpg,image/webp" onChange={(e) => setImageFile(e.target.files?.[0] ?? null)} />
          </div>
          {isLoaded && (
            <>
              <div>
                <Label>وضعیت فعال</Label>
                <div className="mt-2">
                  <Switch
                    key={`is_active-${form.is_active}`}
                    label="گالری فعال است"
                    defaultChecked={form.is_active}
                    onChange={(checked) => setForm({ ...form, is_active: checked })}
                  />
                </div>
              </div>
              <div>
                <Label>نمایش در صفحه اصلی</Label>
                <div className="mt-2">
                  <Switch
                    key={`show_in_home-${form.show_in_home}`}
                    label="در صفحه اصلی نمایش داده شود"
                    defaultChecked={form.show_in_home}
                    onChange={(checked) => setForm({ ...form, show_in_home: checked })}
                  />
                </div>
              </div>
            </>
          )}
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
