import { useEffect, useRef } from "react";

type RichTextEditorProps = {
  value: string;
  onChange: (value: string) => void;
};

const commands: { label: string; command: string; arg?: string }[] = [
  { label: "B", command: "bold" },
  { label: "I", command: "italic" },
  { label: "U", command: "underline" },
  { label: "H2", command: "formatBlock", arg: "H2" },
  { label: "H3", command: "formatBlock", arg: "H3" },
  { label: "پاراگراف", command: "formatBlock", arg: "P" },
  { label: "لیست", command: "insertUnorderedList" },
  { label: "شماره‌دار", command: "insertOrderedList" },
];

export default function RichTextEditor({ value, onChange }: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    if (document.activeElement === editor) return;
    if (editor.innerHTML !== (value || "")) editor.innerHTML = value || "";
  }, [value]);

  const sync = () => {
    onChange(editorRef.current?.innerHTML ?? "");
  };

  const run = (command: string, arg?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, arg);
    sync();
  };

  return (
    <div className="overflow-hidden rounded-lg border border-gray-300 dark:border-gray-700">
      <div className="flex flex-wrap gap-1 border-b border-gray-200 bg-gray-50 p-2 dark:border-gray-800 dark:bg-white/[0.03]">
        {commands.map((item) => (
          <button
            key={item.label}
            type="button"
            className="rounded-md border border-gray-200 bg-white px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-white/[0.06]"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => run(item.command, item.arg)}
          >
            {item.label}
          </button>
        ))}
        <button
          type="button"
          className="rounded-md border border-gray-200 bg-white px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-white/[0.06]"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            const url = window.prompt("آدرس لینک");
            if (url) run("createLink", url);
          }}
        >
          لینک
        </button>
      </div>
      <div
        ref={editorRef}
        contentEditable
        dir="rtl"
        className="min-h-48 bg-transparent px-4 py-3 text-sm text-gray-800 outline-none dark:bg-gray-900 dark:text-white/90 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:text-base [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pr-5 [&_ul]:list-disc [&_ul]:pr-5"
        onInput={sync}
      />
    </div>
  );
}
