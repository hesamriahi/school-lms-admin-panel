import { useRef, useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import PageBreadcrumb from "../../components/common/PageBreadCrumb.tsx";
import PageMeta from "../../components/common/PageMeta";
import SearchableDropDownList from "../../components/common/SearchableDropDownList";
import Label from "../../components/form/Label.tsx";
import FileInput from "../../components/form/input/FileInput";
import Input from "../../components/form/input/InputField";
import TextArea from "../../components/form/input/TextArea";
import TableComp, { ActionButtonType, TableColumnType } from "../../components/tables/TableComp.tsx";
import Button from "../../components/ui/button/Button.tsx";
import { Modal } from "../../components/ui/modal";
import { EyeIcon, PlusIcon } from "../../icons/index.ts";
import ApiRequest, { ApiResponse } from "../../classes/ApiRequest";
import { Permission } from "../../classes/Permission.ts";
import { ROUTES } from "../../routes.ts";

type UserSummery = {
  open_tickets_count: number;
  in_progress_tickets_count: number;
  done_tickets_count: number;
  cancelled_tickets_count: number;
};

const emptySummery: UserSummery = {
  open_tickets_count: 0,
  in_progress_tickets_count: 0,
  done_tickets_count: 0,
  cancelled_tickets_count: 0,
};

function readSummery(response: ApiResponse): UserSummery {
  const summary = response?.data?.userSummery;
  if (!summary || typeof summary !== "object") return emptySummery;
  return {
    open_tickets_count: Number(summary.open_tickets_count) || 0,
    in_progress_tickets_count: Number(summary.in_progress_tickets_count) || 0,
    done_tickets_count: Number(summary.done_tickets_count) || 0,
    cancelled_tickets_count: Number(summary.cancelled_tickets_count) || 0,
  };
}

const summaryCards: {
  key: keyof UserSummery;
  label: string;
  iconWrap: string;
  icon: ReactNode;
}[] = [
  {
    key: "open_tickets_count",
    label: "ثبت شده",
    iconWrap: "bg-blue-light-50 text-blue-light-500 dark:bg-blue-light-500/15",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M7 3.5h7.2L19 8.3V20a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 6 20V5A1.5 1.5 0 0 1 7.5 3.5H7Z" stroke="currentColor" strokeWidth="1.6" />
        <path d="M14 3.5V8h4.5" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M9 12.5h6M9 16h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    key: "in_progress_tickets_count",
    label: "در حال بررسی",
    iconWrap: "bg-warning-50 text-warning-600 dark:bg-warning-500/15",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.6" />
        <path d="M12 8v4.2l2.6 1.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    key: "done_tickets_count",
    label: "تکمیل شده",
    iconWrap: "bg-success-50 text-success-600 dark:bg-success-500/15",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.6" />
        <path d="M8.5 12.2 11 14.6l4.6-5.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    key: "cancelled_tickets_count",
    label: "لغو شده",
    iconWrap: "bg-error-50 text-error-600 dark:bg-error-500/15",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.6" />
        <path d="M9.2 9.2 14.8 14.8M14.8 9.2 9.2 14.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
  },
];

export default function TicketIndex() {
  if (Permission.check(["super_admin"]) === false) return <Navigate to={ROUTES.home} replace />;

  const tableReloader = useRef<(() => void) | null>(null);
  const [summary, setSummary] = useState<UserSummery>(emptySummery);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [courseId, setCourseId] = useState<string | number | null>(null);
  const [userId, setUserId] = useState<string | number | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);

  const columns: TableColumnType[] = [
    { name: "id", label: "شناسه", type: "number", notNumberFormat: true },
    { name: "title", label: "عنوان", type: "text", textLimit: 40 },
    {
      name: "status",
      label: "وضعیت",
      type: "enum",
      notSortable: true,
      enumValues: [
        { key: "open", color: "info", label: "ثبت شده" },
        { key: "in_progress", color: "warning", label: "در حال بررسی" },
        { key: "done", color: "success", label: "تکمیل شده" },
        { key: "cancelled", color: "error", label: "لغو شده" },
      ],
    },
    { name: "teacher.name", label: "مدرس", type: "text", notSortable: true },
    { name: "course.title", label: "دوره", type: "text", textLimit: 30, notSortable: true },
  ];

  const actionButtons: ActionButtonType[] = [
    {
      name: "show",
      label: "نمایش جزئیات",
      icon: <EyeIcon />,
      url: ROUTES.ticketShow,
      className: "hover:text-gray-800 dark:text-gray-400 dark:hover:text-white/90",
    },
  ];

  const resetForm = () => {
    setTitle("");
    setBody("");
    setFile(null);
    setCourseId(null);
    setUserId(null);
    setFileInputKey((key) => key + 1);
  };

  const closeModal = () => {
    if (isSubmitting) return;
    setIsCreateOpen(false);
    resetForm();
  };

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        title,
        body,
        course_id: courseId,
        user_id: userId,
      };
      if (file) payload.file = file;
      const response = await ApiRequest.call(
        "api/admin/tickets",
        "POST",
        payload,
        null,
        true,
        true,
        Boolean(file)
      );
      if (response.success) {
        setIsCreateOpen(false);
        resetForm();
        tableReloader.current?.();
      }
    } catch (error) {
      console.log(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <PageMeta title="تیکت ها" />
      <Button
        className="mb-3"
        variant="success"
        size="sm"
        startIcon={<PlusIcon />}
        onClick={() => setIsCreateOpen(true)}
      >
        تیکت جدید
      </Button>
      <PageBreadcrumb pageTitle="تیکت ها" />
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map((card) => (
            <div
              key={card.key}
              className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]"
            >
              <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${card.iconWrap}`}>
                {card.icon}
              </div>
              <div className="min-w-0">
                <p className="text-sm text-gray-500 dark:text-gray-400">{card.label}</p>
                <p className="mt-1 text-title-sm font-bold text-gray-800 dark:text-white/90">
                  {summary[card.key].toLocaleString("fa-IR")}
                </p>
              </div>
            </div>
          ))}
        </div>

        <TableComp
          apiRequestUrl="api/admin/tickets"
          columns={columns}
          dataPathInApiRequest="data.tickets.data"
          actionButtons={actionButtons}
          wantPagination={true}
          paginationPathInApiRequest="data.tickets"
          apiResponseReleaser={(response) => setSummary(readSummery(response))}
          tableReloader={(fn) => {
            tableReloader.current = fn;
          }}
        />
      </div>

      <Modal isOpen={isCreateOpen} onClose={closeModal} className="m-4 max-w-[640px]" showCloseButton>
        <div className="w-full rounded-3xl bg-white p-4 lg:p-8 dark:bg-gray-900">
          <div className="px-2">
            <h4 className="mb-2 text-2xl font-semibold text-gray-800 dark:text-white/90">تیکت جدید</h4>
            <p className="mb-6 text-sm text-gray-500 dark:text-gray-400">اطلاعات تیکت را وارد کنید.</p>
          </div>
          <form onSubmit={handleCreate} className="flex flex-col gap-4 px-2">
            <div>
              <Label htmlFor="ticket-title">عنوان</Label>
              <Input
                id="ticket-title"
                type="text"
                value={title}
                placeholder="عنوان تیکت"
                onChange={(event) => setTitle(event.target.value)}
              />
            </div>
            <div>
              <Label>متن پیام</Label>
              <TextArea
                rows={4}
                value={body}
                placeholder="متن پیام را بنویسید"
                onChange={setBody}
              />
            </div>
            <SearchableDropDownList
              label="دوره"
              apiUrl="api/admin/courses-search"
              searchParamName="q"
              dataPath="data.courses"
              valueKey="id"
              labelKey="title"
              placeholder="جستجوی دوره"
              onChange={(option) => setCourseId(option?.value ?? null)}
            />
            <SearchableDropDownList
              label="کاربر"
              apiUrl="api/admin/user-search"
              searchParamName="q"
              dataPath="data.users"
              valueKey="id"
              labelKey="full_name"
              placeholder="جستجوی کاربر"
              onChange={(option) => setUserId(option?.value ?? null)}
            />
            <div>
              <Label>فایل پیوست</Label>
              <FileInput
                key={fileInputKey}
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
            </div>
            <div className="mt-2 flex items-center justify-end gap-3">
              <Button variant="outline" size="sm" type="button" onClick={closeModal} disabled={isSubmitting}>
                انصراف
              </Button>
              <Button size="sm" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "در حال ارسال..." : "ثبت تیکت"}
              </Button>
            </div>
          </form>
        </div>
      </Modal>
    </>
  );
}
