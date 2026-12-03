import { useState, useRef, useEffect } from "react";
import DatePicker, { DatePickerRef } from "react-multi-date-picker";

import DateObject from "react-date-object";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import TimePicker from "react-multi-date-picker/plugins/time_picker";
import gregorian from "react-date-object/calendars/gregorian";
import "react-multi-date-picker/styles/colors/purple.css";

type PickerMode = "datetime" | "date" | "time";

const OUTPUT_FORMAT: Record<PickerMode, string> = {
  datetime: "YYYY-MM-DD HH:mm:ss",
  date: "YYYY-MM-DD",
  time: "HH:mm:ss",
};

const DISPLAY_FORMAT: Record<PickerMode, string> = {
  datetime: "YYYY/MM/DD-HH:mm:ss",
  date: "YYYY/MM/DD",
  time: "HH:mm",
};

function toDateObject(value: string | undefined, mode: PickerMode) {
  if (!value) return null;

  if (mode === "time") {
    const match = value.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if (!match) return null;
    const [, hour, minute, second = "00"] = match;
    const today = new DateObject().format("YYYY-MM-DD");
    const parsed = new DateObject({
      date: `${today} ${hour.padStart(2, "0")}:${minute}:${second}`,
      format: "YYYY-MM-DD HH:mm:ss",
    });
    return parsed.isValid ? parsed : null;
  }

  const parsed = new DateObject({
    date: value,
    format: OUTPUT_FORMAT[mode],
  });
  return parsed.isValid ? parsed : null;
}

type PropsType = {
  id: string;
  onChange?: (value: string | null) => void;
  defaultValue?: string;
  placeholder?: string;
  mode?: PickerMode;
};

export default function PersianDateTimePicker({
  id,
  defaultValue,
  onChange,
  placeholder,
  mode = "datetime",
}: PropsType) {
  const outputFormat = OUTPUT_FORMAT[mode];
  const datePickerRef = useRef<DatePickerRef | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [date, setDate] = useState<DateObject | null>(() => toDateObject(defaultValue, mode));

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        datePickerRef.current?.closeCalendar();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleChange = (d: DateObject | null) => {
    setDate(d);

    if (!d) {
      onChange?.(null);
      return;
    }

    const gregorianDate = d.convert(gregorian).format(outputFormat);
    onChange?.(gregorianDate);
  };

  return (
    <div
      ref={containerRef}
      style={{ direction: "rtl" }}
      className="relative block w-full"
    >
      <DatePicker
        ref={datePickerRef}
        id={id}
        value={date}
        // تنظیم اعداد به انگلیسی
        digits={["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]}
        inputClass="w-full border border-2 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-300 text-center text-gray-800 placeholder:text-gray-300 text-right"
        className="blue w-full"
        containerClassName="w-full rounded-xl"
        calendar={persian}
        locale={persian_fa}
        format={DISPLAY_FORMAT[mode]}
        disableDayPicker={mode === "time"}
        onChange={handleChange}
        placeholder={placeholder}
        plugins={
          mode === "date"
            ? []
            : [
                <TimePicker
                  key="time-picker"
                  position="bottom"
                  hideSeconds={mode === "time"}
                />,
              ]
        }
      />

      {date && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => handleChange(null)}
          className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-300 text-2xl hover:text-gray-500"
        >
          ×
        </button>
      )}
    </div>
  );
}
