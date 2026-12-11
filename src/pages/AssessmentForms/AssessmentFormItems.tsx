import { useCallback, useEffect, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import PageBreadcrumb from "../../components/common/PageBreadCrumb.tsx";
import PageMeta from "../../components/common/PageMeta";
import ComponentCard from "../../components/common/ComponentCard.tsx";
import Label from "../../components/form/Label.tsx";
import Input from "../../components/form/input/InputField";
// import TextArea from "../../components/form/input/TextArea";
import Checkbox from "../../components/form/input/Checkbox";
import ConfirmationDialog from "../../components/Modals/ConfirmationDialog.tsx";
import Button from "../../components/ui/button/Button.tsx";
import { TrashBinIcon } from "../../icons/index.ts";
import ApiRequest from "../../classes/ApiRequest";
import { Permission } from "../../classes/Permission.ts";
import { ROUTES } from "../../routes.ts";
import { useNavigate } from "react-router-dom";

type AssessmentForm = {
  id: number;
  title?: string;
  description?: string;
};

type ItemDraft = {
  clientKey: string;
  id: number | null;
  question: string;
  helpDescription: string;
  type: string;
  priority: string;
  isRequired: boolean;
  canShowUser: boolean;
  options: string[];
  baseline: string;
};

const TYPE_OPTIONS = [
  { value: "descriptive", label: "تشریحی" },
  { value: "four_option", label: "چهارگزینه‌ای" },
  { value: "two_option", label: "دوگزینه‌ای" },
  { value: "multiple_option", label: "چند گزینه‌ چند انتخاب" },
];

function isChecked(value: boolean | number | undefined) {
  return value === true || value === 1;
}

function snapshot(item: Pick<ItemDraft, "question" | "helpDescription" | "type" | "priority" | "isRequired" | "canShowUser" | "options">) {
  return JSON.stringify({
    question: item.question,
    helpDescription: item.helpDescription,
    type: item.type,
    priority: item.priority,
    isRequired: item.isRequired,
    canShowUser: item.canShowUser,
    options: item.type === "descriptive" ? [] : item.options,
  });
}

function createDraft(partial: Partial<ItemDraft> & { clientKey: string }): ItemDraft {
  const draft: ItemDraft = {
    clientKey: partial.clientKey,
    id: partial.id ?? null,
    question: partial.question ?? "",
    helpDescription: partial.helpDescription ?? "",
    type: partial.type ?? "descriptive",
    priority: partial.priority ?? "1",
    isRequired: partial.isRequired ?? false,
    canShowUser: partial.canShowUser ?? false,
    options: partial.options ?? [],
    baseline: "",
  };
  draft.baseline = partial.baseline ?? snapshot(draft);
  return draft;
}

function mapServerItem(raw: Record<string, unknown>): ItemDraft {
  return createDraft({
    clientKey: `item-${String(raw.id)}`,
    id: Number(raw.id),
    question: String(raw.question ?? ""),
    helpDescription: String(raw.help_description ?? ""),
    type: String(raw.type ?? "descriptive"),
    priority: String(raw.priority ?? 1),
    isRequired: isChecked(raw.is_required as boolean | number | undefined),
    canShowUser: isChecked(raw.can_show_user as boolean | number | undefined),
    options: Array.isArray(raw.options) ? raw.options.map((option) => String(option)) : [],
  });
}

export default function AssessmentFormItems() {
  const navigate = useNavigate();
  if (Permission.check(["super_admin"]) === false) return <Navigate to={ROUTES.home} replace />;

  const { id: assessmentFormId } = useParams();
  const [form, setForm] = useState<AssessmentForm | null>(null);
  const [items, setItems] = useState<ItemDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ItemDraft | null>(null);

  const loadItems = useCallback(async () => {
    if (!assessmentFormId) return;
    const response = await ApiRequest.call(
      `api/admin/assessment-forms/${assessmentFormId}/items`,
      "GET",
      null,
      null,
      false,
      true
    );
    if (!response.success) return;
    const assessmentForm = response.data?.assessmentForm ?? null;
    const rawItems = Array.isArray(response.data?.items) ? response.data.items : [];
    setForm(assessmentForm);
    setItems(rawItems.map((item: Record<string, unknown>) => mapServerItem(item)));
  }, [assessmentFormId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadItems()
      .catch((error) => console.log(error))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadItems]);

  const updateItem = (clientKey: string, patch: Partial<ItemDraft>) => {
    setItems((current) => current.map((item) => (item.clientKey === clientKey ? { ...item, ...patch } : item)));
  };

  const changeType = (clientKey: string, type: string) => {
    setItems((current) =>
      current.map((item) => {
        if (item.clientKey !== clientKey) return item;
        const options = type !== "descriptive" && item.options.length === 0 ? [""] : item.options;
        return { ...item, type, options };
      })
    );
  };

  const updateOption = (clientKey: string, optionIndex: number, value: string) => {
    setItems((current) =>
      current.map((item) => {
        if (item.clientKey !== clientKey) return item;
        const options = item.options.map((option, index) => (index === optionIndex ? value : option));
        return { ...item, options };
      })
    );
  };

  const addOption = (clientKey: string) => {
    setItems((current) =>
      current.map((item) => (item.clientKey === clientKey ? { ...item, options: [...item.options, ""] } : item))
    );
  };

  const removeOption = (clientKey: string, optionIndex: number) => {
    setItems((current) =>
      current.map((item) => {
        if (item.clientKey !== clientKey) return item;
        return { ...item, options: item.options.filter((_, index) => index !== optionIndex) };
      })
    );
  };

  const addBelow = (index: number) => {
    setItems((current) => {
      const source = current[index];
      const nextPriority = Number(source?.priority || 0) + 1;
      const created = createDraft({
        clientKey: `new-${Date.now()}-${index}`,
        id: null,
        priority: String(Number.isFinite(nextPriority) ? nextPriority : 1),
        baseline: "",
      });
      created.baseline = "";
      const next = [...current];
      next.splice(index + 1, 0, created);
      return next;
    });
  };

  const saveItem = async (item: ItemDraft) => {
    if (!assessmentFormId || savingKey) return;
    setSavingKey(item.clientKey);
    try {
      const payload = {
        question: item.question,
        type: item.type,
        options: item.type === "descriptive" ? [] : item.options,
        priority: item.priority === "" ? 1 : Number(item.priority),
        help_description: item.helpDescription,
        is_required: item.isRequired,
        can_show_user: item.canShowUser,
      };
      const response = await ApiRequest.call(
        item.id
          ? `api/admin/assessment-forms/${assessmentFormId}/items/${item.id}`
          : `api/admin/assessment-forms/${assessmentFormId}/items`,
        item.id ? "PUT" : "POST",
        payload,
        null,
        true,
        true
      );
      if (response.success) {
        await loadItems();
      }
    } catch (error) {
      console.log(error);
    } finally {
      setSavingKey(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || !assessmentFormId) return;
    if (deleteTarget.id === null) {
      setItems((current) => current.filter((item) => item.clientKey !== deleteTarget.clientKey));
      return;
    }
    try {
      const response = await ApiRequest.call(
        `api/admin/assessment-forms/${assessmentFormId}/items/${deleteTarget.id}`,
        "DELETE",
        null,
        null,
        true,
        true
      );
      if (response.success) {
        await loadItems();
      }
    } catch (error) {
      console.log(error);
    }
  };

  const pageTitle = form?.title || "آیتم‌های فرم ارزیابی";

  return (
    <>
      <PageMeta title={pageTitle} />
      <PageBreadcrumb pageTitle={pageTitle} onBack={() => navigate(ROUTES.assessmentFormIndex)} />
      {form?.description ? (
        <p className="mb-4 text-xs text-gray-500 dark:text-gray-400">{form.description}</p>
      ) : null}

      {loading ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">در حال بارگذاری...</p>
      ) : (
        <div className="space-y-2">
          {items.length === 0 ? (
            <Button
              variant="outline"
              size="xs"
              type="button"
              onClick={() =>
                setItems([
                  createDraft({
                    clientKey: `new-${Date.now()}`,
                    id: null,
                    priority: "1",
                    baseline: "",
                  }),
                ])
              }
            >
              +
            </Button>
          ) : null}

          {items.map((item, index) => {
            const dirty = item.id === null || snapshot(item) !== item.baseline;
            return (
              <ComponentCard key={item.clientKey} className="shadow-md">
                <div className="flex w-full justify-start" dir="ltr">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="افزودن سوال"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-gray-300 text-sm leading-none text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/[0.03]"
                      onClick={() => addBelow(index)}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      aria-label="حذف سوال"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-error-500 text-white hover:bg-error-600"
                      onClick={() => setDeleteTarget(item)}
                    >
                      <TrashBinIcon className="h-4 w-4" />
                    </button>
                    {dirty ? (
                      <button
                        type="button"
                        aria-label="ثبت"
                        disabled={savingKey === item.clientKey}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-success-500 text-sm leading-none text-white hover:bg-success-600 disabled:cursor-not-allowed disabled:opacity-50"
                        onClick={() => saveItem(item)}
                      >
                        {savingKey === item.clientKey ? "…" : "✓"}
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Label className="mb-0 shrink-0 sm:w-36">عنوان سوال</Label>
                  <div className="min-w-0 flex-1">
                    <Input
                      type="text"
                      value={item.question}
                      placeholder="سوال"
                      onChange={(event) => updateItem(item.clientKey, { question: event.target.value })}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
                  <Label className="mb-0 shrink-0 sm:w-36 sm:pt-2">توضیحات کمکی درمانگر</Label>
                  <div className="min-w-0 flex-1">
                    <Input
                      type="text"
                      value={item.helpDescription}
                      placeholder="راهنمای پاسخ"
                      onChange={(event) => updateItem(item.clientKey, { helpDescription: event.target.value })}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center lg:gap-4">
                  <div className="flex min-w-0 items-center gap-2">
                    <Label className="mb-0 shrink-0 whitespace-nowrap">نوع پاسخ</Label>
                    <select
                      className="shadow-theme-xs focus:border-brand-300 focus:ring-brand-500/10 dark:focus:border-brand-800 h-11 min-w-0 flex-1 appearance-none rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm text-gray-800 focus:ring-3 focus:outline-hidden sm:w-44 sm:flex-none dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                      value={item.type}
                      onChange={(event) => changeType(item.clientKey, event.target.value)}
                    >
                      {TYPE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                    <div className="flex items-center gap-2">
                      <Label htmlFor={`priority-${item.clientKey}`} className="mb-0 shrink-0 whitespace-nowrap">
                        اولویت
                      </Label>
                      <div className="w-50">
                        <Input
                          id={`priority-${item.clientKey}`}
                          type="number"
                          value={item.priority}
                          onChange={(event) => updateItem(item.clientKey, { priority: event.target.value })}
                        />
                      </div>
                    </div>

                  <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-2 lg:ms-auto">
                    <Checkbox
                      id={`required-${item.clientKey}`}
                      label="پاسخ دادن الزامی است"
                      checked={item.isRequired}
                      onChange={(checked) => updateItem(item.clientKey, { isRequired: checked })}
                    />
                    <Checkbox
                      id={`show-user-${item.clientKey}`}
                      label="نمایش پاسخ درمانگر به کاربر"
                      checked={item.canShowUser}
                      onChange={(checked) => updateItem(item.clientKey, { canShowUser: checked })}
                    />
                  </div>
                </div>

                {item.type !== "descriptive" ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      <Label className="mb-0">گزینه‌ها</Label>
                      <button
                        type="button"
                        aria-label="افزودن گزینه"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-gray-300 text-sm leading-none text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/[0.03]"
                        onClick={() => addOption(item.clientKey)}
                      >
                        +
                      </button>
                    </div>
                    {item.options.length > 0 ? (
                      <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                        {item.options.map((option, optionIndex) => (
                          <div key={`${item.clientKey}-option-${optionIndex}`} className="flex min-w-0 items-center gap-2">
                            <div className="min-w-0 flex-1">
                              <Input
                                type="text"
                                value={option}
                                placeholder="گزینه"
                                onChange={(event) => updateOption(item.clientKey, optionIndex, event.target.value)}
                              />
                            </div>
                            <button
                              type="button"
                              aria-label="حذف گزینه"
                              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-error-400 text-white hover:bg-error-500"
                              onClick={() => removeOption(item.clientKey, optionIndex)}
                            >
                              <TrashBinIcon className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </ComponentCard>
            );
          })}
        </div>
      )}

      <ConfirmationDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        text="آیا از حذف این سوال مطمئن هستید؟"
        onConfirm={confirmDelete}
      />
    </>
  );
}
