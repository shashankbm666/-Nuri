import React, { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toDateKey(isoOrDate) {
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatVisitDate(isoOrDate) {
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return String(isoOrDate);
  return d.toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" });
}

export default function VisitHistory({ visits = [], onViewReport, cardClass }) {
  const [view, setView] = useState("list"); // "list" | "calendar"

  const sortedVisits = [...visits].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  const initialMonth = sortedVisits[0] ? new Date(sortedVisits[0].date) : new Date();
  const [monthCursor, setMonthCursor] = useState(
    new Date(initialMonth.getFullYear(), initialMonth.getMonth(), 1)
  );
  const [selectedDayKey, setSelectedDayKey] = useState(
    sortedVisits[0] ? toDateKey(sortedVisits[0].date) : null
  );

  if (sortedVisits.length === 0) {
    return (
      <div className={`${cardClass} p-6`}>
        <h3 className="text-sm font-semibold text-[#172334] dark:text-[#F2F5FA]">
          Visit history
        </h3>
        <p className="text-xs text-[#465569] dark:text-[#AAB7C8] mt-1.5">
          Your past visits will appear here after your first visit.
        </p>
      </div>
    );
  }

  // Group visits by YYYY-MM-DD for calendar lookup
  const visitsByDay = sortedVisits.reduce((acc, v) => {
    const key = toDateKey(v.date);
    if (key) {
      acc[key] = acc[key] || [];
      acc[key].push(v);
    }
    return acc;
  }, {});

  const year = monthCursor.getFullYear();
  const month = monthCursor.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = monthCursor.toLocaleDateString([], { month: "long", year: "numeric" });
  const selectedDayVisits = selectedDayKey ? visitsByDay[selectedDayKey] || [] : [];

  return (
    <div className={`${cardClass} p-5 sm:p-6 space-y-4`}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-[#172334] dark:text-[#F2F5FA]">
          Visit history
        </h3>

        <div
          role="tablist"
          aria-label="Visit history view"
          className="inline-flex rounded-lg p-0.5 bg-[#F5F7FA] dark:bg-[#101722] border border-[#E2E8F0] dark:border-[#253247]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === "list"}
            onClick={() => setView("list")}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              view === "list"
                ? "bg-white dark:bg-[#182231] text-[#172334] dark:text-[#F2F5FA] shadow-2xs"
                : "text-[#465569] dark:text-[#AAB7C8]"
            }`}
          >
            List
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === "calendar"}
            onClick={() => setView("calendar")}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              view === "calendar"
                ? "bg-white dark:bg-[#182231] text-[#172334] dark:text-[#F2F5FA] shadow-2xs"
                : "text-[#465569] dark:text-[#AAB7C8]"
            }`}
          >
            Calendar
          </button>
        </div>
      </div>

      {view === "list" ? (
        <div className="divide-y divide-[#E2E8F0] dark:divide-[#253247]">
          {sortedVisits.map((v) => (
            <div key={v.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-medium text-[#172334] dark:text-[#F2F5FA]">
                  {formatVisitDate(v.date)}
                </p>
                {v.summary && (
                  <p className="text-xs text-[#465569] dark:text-[#AAB7C8] truncate mt-0.5">
                    {v.summary}
                  </p>
                )}
              </div>
              {v.hasReport && (
                <button
                  type="button"
                  onClick={() => onViewReport(v)}
                  className="text-xs font-semibold text-[#1854CF] dark:text-[#8AB4FF] hover:underline shrink-0 cursor-pointer"
                >
                  View report
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#465569] dark:text-[#AAB7C8]">
              Visit calendar
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setMonthCursor(new Date(year, month - 1, 1))}
                className="p-1 rounded-md border border-[#E2E8F0] dark:border-[#253247] text-[#465569] dark:text-[#AAB7C8] hover:bg-[#F5F7FA] dark:hover:bg-[#101722] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold text-[#172334] dark:text-[#F2F5FA] min-w-[110px] text-center">
                {monthLabel}
              </span>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setMonthCursor(new Date(year, month + 1, 1))}
                className="p-1 rounded-md border border-[#E2E8F0] dark:border-[#253247] text-[#465569] dark:text-[#AAB7C8] hover:bg-[#F5F7FA] dark:hover:bg-[#101722] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((day) => (
              <div key={day} className="text-[11px] font-medium text-[#465569] dark:text-[#AAB7C8] py-1">
                {day}
              </div>
            ))}

            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}

            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const dayNum = idx + 1;
              const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
              const hasVisit = Boolean(visitsByDay[key]?.length);
              const isSelected = selectedDayKey === key;

              return (
                <button
                  key={key}
                  type="button"
                  disabled={!hasVisit}
                  onClick={() => hasVisit && setSelectedDayKey(key)}
                  className={`h-9 rounded-lg flex flex-col items-center justify-center text-xs transition-colors ${
                    isSelected
                      ? "bg-[#1854CF]/12 text-[#1854CF] dark:bg-[#8AB4FF]/15 dark:text-[#8AB4FF] font-semibold"
                      : hasVisit
                        ? "text-[#172334] dark:text-[#F2F5FA] hover:bg-[#F5F7FA] dark:hover:bg-[#101722] font-medium cursor-pointer"
                        : "text-[#465569]/60 dark:text-[#AAB7C8]/50 cursor-default"
                  }`}
                >
                  <span>{dayNum}</span>
                  {hasVisit && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#1854CF] dark:bg-[#8AB4FF] mt-0.5" />
                  )}
                </button>
              );
            })}
          </div>

          {selectedDayVisits.length > 0 && (
            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#253247] space-y-2">
              {selectedDayVisits.map((v) => (
                <div key={v.id} className="flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="font-semibold text-[#172334] dark:text-[#F2F5FA]">
                      {formatVisitDate(v.date)}
                    </span>
                    {v.summary && (
                      <span className="text-[#465569] dark:text-[#AAB7C8] ml-2">
                        {v.summary}
                      </span>
                    )}
                  </div>
                  {v.hasReport && (
                    <button
                      type="button"
                      onClick={() => onViewReport(v)}
                      className="font-semibold text-[#1854CF] dark:text-[#8AB4FF] hover:underline shrink-0 cursor-pointer"
                    >
                      View report
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
