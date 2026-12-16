import { useMemo, useRef, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import PageBreadcrumb from "../../components/common/PageBreadCrumb.tsx";
import PageMeta from "../../components/common/PageMeta";
import ConfirmationDialog from "../../components/Modals/ConfirmationDialog.tsx";
import Label from "../../components/form/Label";
import FileInput from "../../components/form/input/FileInput";
import Input from "../../components/form/input/InputField";
import TableComp, { ActionButtonType, TableColumnType } from "../../components/tables/TableComp.tsx";
import Button from "../../components/ui/button/Button.tsx";
import { Modal } from "../../components/ui/modal";
import { PlusIcon, TableActionButtonDeleteIcon, TableActionButtonEditIcon } from "../../icons/index.ts";
import ApiRequest, { ApiResponse } from "../../classes/ApiRequest";
import ToastrNotification from "../../classes/ToastrNotification";
import { Permission } from "../../classes/Permission.ts";
import { ROUTES } from "../../routes.ts";
import { MediaDisplay, mediaUrl, submitAdminResource } from "../../utils/adminForm";

type GalleryItemRow = {
  id: number;
  image?: MediaDisplay | null;
  alt?: string | null;
  priority?: number;
};

const emptyForm = {
  alt: "",
  priority: 1,
  image: null as MediaDisplay | null,
};

function GalleryItemImage({ item }: { item: GalleryItemRow }) {
  const url = item.image?.url || item.image?.conversions?.sm;
  if (!url) return <span className="text-gray-400">—</span>;
  return <img src={url} alt={item.alt ?? ""} className="mx-auto h-10 w-16 rounded object-cover" />;
}

export default function GalleryItemIndex() {
  const navigate = useNavigate();
  if (Permission.check(["super_admin"]) === false) return <Navigate to={ROUTES.home} replace />;

  const { id: galleryId } = useParams();
  const tableReloader = useRef<(() => void) | null>(null);
  const [galleryTitle, setGalleryTitle] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<{ id: number } | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editing, setEditing] = useState<GalleryItemRow | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [formKey, setFormKey] = useState(0);

  const columns: TableColumnType[] = [
    { name: "id", label: "شناسه", type: "number", notNumberFormat: true },
    { name: "image", label: "تصویر", type: "customComponent", customComponent: GalleryItemImage, notSortable: true },
    { name: "alt", label: "alt", type: "text", textLimit: 40 },
    { name: "priority", label: "اولویت", type: "number", notNumberFormat: true },
    { name: "created_at", label: "تاریخ ثبت", type: "datetime" },
  ];

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setImageFile(null);
    setFormKey((key) => key + 1);
    setIsOpen(true);
  };

  const openEdit = (item: GalleryItemRow) => {
    setEditing(item);
    setForm({
      alt: item.alt ?? "",
      priority: item.priority ?? 1,
      image: item.image ?? null,
    });
    setImageFile(null);
    setFormKey((key) => key + 1);
    setIsOpen(true);
  };

  const actionButtons: ActionButtonType[] = [
    {
      name: "edit",
      label: "ویرایش",
      icon: <TableActionButtonEditIcon />,
      onClick: openEdit,
      className: "hover:text-gray-800 dark:text-gray-400 dark:hover:text-white/90",
    },
    {
      name: "delete",
      label: "حذف",
      icon: <TableActionButtonDeleteIcon />,
      className: "hover:text-gray-800 dark:text-gray-400 dark:hover:text-white/90",
      onClick: (item) => setDeleteTarget(item),
    },
  ];

  const closeModal = () => {
    if (isSubmitting) return;
    setIsOpen(false);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;
    if (!editing && !imageFile) {
      ToastrNotification.error("تصویر الزامی است");
      return;
    }
    setIsSubmitting(true);
    try {
      const payload: Record<string, any> = {
        alt: form.alt,
        priority: form.priority,
      };
      if (imageFile) payload.image = imageFile;
      const response = await submitAdminResource(
        editing
          ? `api/admin/galleries/${galleryId}/items/${editing.id}`
          : `api/admin/galleries/${galleryId}/items`,
        Boolean(editing),
        payload,
        Boolean(imageFile)
      );
      if (response.success) {
        setIsOpen(false);
        tableReloader.current?.();
      } else {
        ToastrNotification.error(response.message || "خطا در ذخیره تصویر");
      }
    } catch (error) {
      console.log("error in GalleryItem modal", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentImageUrl = useMemo(
    () => (imageFile ? URL.createObjectURL(imageFile) : mediaUrl(form.image)),
    [imageFile, form.image]
  );

  const pageTitle = galleryTitle ? `تصاویر گالری ${galleryTitle}` : "تصاویر گالری";

  return (
    <>
      <PageMeta title={pageTitle} />
      <Button className="mb-3" variant="success" size="sm" startIcon={<PlusIcon />} onClick={openCreate}>
        تصویر جدید
      </Button>
      <PageBreadcrumb pageTitle={pageTitle} onBack={() => navigate(ROUTES.galleryIndex)} />
      <div className="space-y-6">
        <TableComp
          apiRequestUrl={`api/admin/galleries/${galleryId}/items`}
          columns={columns}
          dataPathInApiRequest="data.items"
          actionButtons={actionButtons}
          wantPagination={false}
          apiResponseReleaser={(response: ApiResponse) => {
            const title = response.data?.gallery?.title;
            if (title) setGalleryTitle(title);
          }}
          tableReloader={(fn) => {
            tableReloader.current = fn;
          }}
        />
      </div>

      <ConfirmationDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        text="آیا از حذف این تصویر مطمئن هستید؟"
        onConfirm={() => {
          if (!deleteTarget) return;
          ApiRequest.call(
            `api/admin/galleries/${galleryId}/items/${deleteTarget.id}`,
            "DELETE",
            null,
            null,
            true,
            true
          ).then((response) => {
            if (response.success) tableReloader.current?.();
          });
        }}
      />

      <Modal isOpen={isOpen} onClose={closeModal} className="m-4 max-w-[640px]" showCloseButton>
        <div className="w-full rounded-3xl bg-white p-4 lg:p-8 dark:bg-gray-900">
          <div className="px-2">
            <h4 className="mb-6 text-2xl font-semibold text-gray-800 dark:text-white/90">
              {editing ? "ویرایش تصویر گالری" : "تصویر جدید گالری"}
            </h4>
          </div>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 px-2 md:grid-cols-2">
            <div>
              <Label>alt</Label>
              <Input value={form.alt} onChange={(e) => setForm({ ...form, alt: e.target.value })} />
            </div>
            <div>
              <Label>اولویت</Label>
              <Input
                type="number"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: parseInt(e.target.value) || 1 })}
              />
            </div>
            <div className="md:col-span-2">
              <Label>{editing ? "تصویر (اختیاری)" : "تصویر"}</Label>
              {currentImageUrl && (
                <img src={currentImageUrl} alt="" className="mb-3 h-20 w-32 rounded-lg object-cover" />
              )}
              <FileInput
                key={formKey}
                accept="image/jpeg,image/png,image/jpg,image/webp"
                onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <div className="mt-2 flex items-center justify-end gap-3 md:col-span-2">
              <Button variant="outline" size="sm" type="button" onClick={closeModal} disabled={isSubmitting}>
                انصراف
              </Button>
              <Button variant="success" size="sm" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "در حال ذخیره..." : "ذخیره"}
              </Button>
            </div>
          </form>
        </div>
      </Modal>
    </>
  );
}
