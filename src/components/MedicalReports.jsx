import React, { useState } from "react";

function formatReportDate(raw) {
  if (!raw) return "Today";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" });
}

export default function MedicalReports({
  latestReport = null,
  olderReports = [],
  onViewTodayVisit,
  cardClass,
  primaryBtnClass,
}) {
  const [openReportId, setOpenReportId] = useState(null);

  if (!latestReport && olderReports.length === 0) {
    return (
      <div className={`${cardClass} p-6 sm:p-8`}>
        <h3 className="text-base font-semibold text-[#172334] dark:text-[#F2F5FA]">
          Medical Reports
        </h3>
        <p className="text-xs sm:text-sm text-[#465569] dark:text-[#AAB7C8] mt-1.5">
          No reports yet. Your vitals will appear here when they’re available.
        </p>
        <button
          type="button"
          onClick={onViewTodayVisit}
          className={`${primaryBtnClass} mt-4`}
        >
          View today’s visit
        </button>
      </div>
    );
  }

  const allReports = [latestReport, ...olderReports].filter(Boolean);
  const activeReport = allReports.find((r) => r.id === openReportId) || null;

  const renderReportDetail = (report) => {
    const rows = [
      { label: "Heart Rate", value: report.hr != null ? `${report.hr} bpm` : "Not recorded" },
      { label: "Blood Oxygen", value: report.spo2 != null ? `${report.spo2}%` : "Not recorded" },
      { label: "Temperature", value: report.temp != null ? `${report.temp} °C` : "Not recorded" },
      { label: "Blood Pressure", value: report.bp || "Not recorded" },
    ];

    return (
      <div className="mt-4 pt-4 border-t border-[#E2E8F0] dark:border-[#253247] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[#465569] dark:text-[#AAB7C8]">
            Measured: {report.measuredAt || "Time not recorded"}
          </span>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#253247] text-xs font-semibold text-[#172334] dark:text-[#F2F5FA] hover:bg-[#F5F7FA] dark:hover:bg-[#101722] cursor-pointer"
          >
            Download PDF
          </button>
        </div>

        <div className="divide-y divide-[#E2E8F0] dark:divide-[#253247] rounded-xl border border-[#E2E8F0] dark:border-[#253247] bg-[#F5F7FA] dark:bg-[#101722] px-4">
          {rows.map((row) => (
            <div key={row.label} className="py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm">
              <span className="text-[#465569] dark:text-[#AAB7C8]">{row.label}</span>
              <span className="font-semibold text-[#172334] dark:text-[#F2F5FA]">{row.value}</span>
            </div>
          ))}
        </div>

        {report.doctorNotes && (
          <div className="p-3.5 rounded-xl bg-[#F5F7FA] dark:bg-[#101722] border border-[#E2E8F0] dark:border-[#253247] text-xs space-y-1">
            <p className="font-semibold text-[#172334] dark:text-[#F2F5FA]">Notes from your doctor</p>
            <p className="text-[#465569] dark:text-[#AAB7C8] leading-relaxed">{report.doctorNotes}</p>
          </div>
        )}

        {report.nextSteps && (
          <div className="p-3.5 rounded-xl bg-[#F5F7FA] dark:bg-[#101722] border border-[#E2E8F0] dark:border-[#253247] text-xs space-y-1">
            <p className="font-semibold text-[#172334] dark:text-[#F2F5FA]">Next steps</p>
            <p className="text-[#465569] dark:text-[#AAB7C8] leading-relaxed">{report.nextSteps}</p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Latest Vitals Report */}
      {latestReport && (
        <div className={`${cardClass} p-5 sm:p-6`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wide text-[#465569] dark:text-[#AAB7C8]">
                Latest vitals report
              </span>
              <h3 className="text-base font-semibold text-[#172334] dark:text-[#F2F5FA] mt-1">
                {formatReportDate(latestReport.date)}
              </h3>
            </div>
            <button
              type="button"
              onClick={() =>
                setOpenReportId((id) => (id === latestReport.id ? null : latestReport.id))
              }
              className={`${primaryBtnClass} shrink-0`}
            >
              {openReportId === latestReport.id ? "Hide report" : "View report"}
            </button>
          </div>

          {activeReport?.id === latestReport.id && renderReportDetail(latestReport)}
        </div>
      )}

      {/* Older Reports */}
      {olderReports.length > 0 && (
        <div className={`${cardClass} p-5 sm:p-6 space-y-3`}>
          <h3 className="text-sm font-semibold text-[#172334] dark:text-[#F2F5FA]">
            Previous reports
          </h3>
          <div className="divide-y divide-[#E2E8F0] dark:divide-[#253247]">
            {olderReports.map((rep) => (
              <div key={rep.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs sm:text-sm font-medium text-[#172334] dark:text-[#F2F5FA]">
                      {formatReportDate(rep.date)}
                    </p>
                    <p className="text-xs text-[#465569] dark:text-[#AAB7C8]">
                      {rep.measuredAt || "Vitals recorded"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpenReportId((id) => (id === rep.id ? null : rep.id))}
                    className="text-xs font-semibold text-[#1854CF] dark:text-[#8AB4FF] hover:underline cursor-pointer"
                  >
                    {openReportId === rep.id ? "Hide report" : "View report"}
                  </button>
                </div>
                {activeReport?.id === rep.id && renderReportDetail(rep)}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
