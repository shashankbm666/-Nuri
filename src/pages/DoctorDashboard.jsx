import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Stethoscope,
  Users,
  Heart,
  Activity,
  Thermometer,
  ArrowLeft,
  Search,
  X,
  AlertTriangle,
  Inbox,
  UserCheck,
  Loader2,
  MapPin,
  SlidersHorizontal,
  RefreshCw,
  CheckCircle2,
  WifiOff,
  User,
  ChevronDown,
  Wrench
} from "lucide-react";
import ThemeToggle from "../components/ThemeToggle";
import PatientTriageDetailCard from "../components/PatientTriageDetailCard";
import { useOpd } from "../context/OpdContext";
import { useDoctorAuth } from "../auth/DoctorAuthContext";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";
const READING_POLL_INTERVAL = 10000;
const CONFIGURED_SEATS = ["R2", "R1", "L1", "L2"];

const PRIORITY_WEIGHTS = { red: 5, orange: 4, yellow: 3, green: 2, blue: 1 };
const PRIORITY_MARKER = {
  red: { label: "RED · Immediate", dot: "bg-rose-600", pill: "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800" },
  orange: { label: "ORANGE · Very Urgent", dot: "bg-amber-500", pill: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800" },
  yellow: { label: "YELLOW · Urgent", dot: "bg-yellow-500", pill: "bg-yellow-50 text-yellow-800 border-yellow-200 dark:bg-yellow-950/50 dark:text-yellow-300 dark:border-yellow-800" },
  green: { label: "GREEN · Standard", dot: "bg-emerald-600", pill: "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800" },
  blue: { label: "BLUE · Non-urgent", dot: "bg-slate-500", pill: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700" },
};
const OVERRIDES_STORAGE_KEY = "nuri_doctor_visit_overrides";

const STATUS_BADGE = {
  "Waiting for vitals": "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  "Ready to see": "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  "In consultation": "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300",
  "Complete": "bg-slate-200 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300",
};

// shortcut: demo test visits for local review without backend; remove or gate behind DEV once live DB is wired
const DEMO_VISITS = [
  {
    id: "VST-1042",
    auth0Sub: "demo|ananya",
    name: "Ananya Rao",
    age: 34,
    gender: "Female",
    seat: "R1",
    timeWaiting: "6 min",
    timeWaitingMinutes: 6,
    inQueue: true,
    isToday: true,
    visitStatus: "Ready to see",
    priorityReason: "Fever & persistent cough",
    priorityConfirmed: false,
    triage: {
      patientId: "VST-1042",
      chiefComplaint: "Fever and dry cough for 3 days",
      redFlags: { chestPain: false, shortnessOfBreath: false },
      severityRating: 3,
      additionalSymptoms: ["Fatigue", "Sore throat"],
      computedPriority: "yellow",
      submittedAt: new Date().toISOString(),
    },
    readings: {
      hr: { value: 88, unit: "bpm", state: "measured", source: "Measured by Nuri", takenAt: "12:18 PM" },
      spo2: { value: 98, unit: "%", state: "measured", source: "Measured by Nuri", takenAt: "12:18 PM" },
      temp: { value: 38.1, unit: "°C", state: "measured", source: "Measured by Nuri", takenAt: "12:18 PM" },
      bp: { value: null, unit: "mmHg", state: "not_measured", source: "Manual entry only", takenAt: null },
    },
    previousVisits: [
      { date: "18 Nov 2026", hr: "76 bpm", spo2: "99%", temp: "36.8 °C", bp: "118/76 mmHg", source: "Measured by Nuri + Manual BP" },
      { date: "02 Oct 2026", hr: "74 bpm", spo2: "98%", temp: "36.6 °C", bp: null, source: "Measured by Nuri" },
    ],
  },
  {
    id: "VST-1043",
    auth0Sub: "demo|rohan",
    name: "Rohan Mehta",
    age: 52,
    gender: "Male",
    seat: "L1",
    timeWaiting: "14 min",
    timeWaitingMinutes: 14,
    inQueue: true,
    isToday: true,
    visitStatus: "Waiting for vitals",
    priorityReason: "Reported dizziness on standing",
    priorityConfirmed: false,
    scanIssue: "SpO₂ sensor lost finger contact during Nuri scan.",
    triage: {
      patientId: "VST-1043",
      chiefComplaint: "Dizziness and mild headache since morning",
      redFlags: { chestPain: false, shortnessOfBreath: false },
      severityRating: 4,
      additionalSymptoms: ["Lightheadedness"],
      computedPriority: "orange",
      submittedAt: new Date().toISOString(),
    },
    readings: {
      hr: { value: 74, unit: "bpm", state: "previous_visit", source: "Previous visit", takenAt: "Yesterday, 4:10 PM" },
      spo2: { value: null, unit: "%", state: "failed", source: "Nuri scan failed", takenAt: "12:12 PM" },
      temp: { value: null, unit: "°C", state: "not_measured", source: "Not recorded", takenAt: null },
      bp: { value: null, unit: "mmHg", state: "not_measured", source: "Manual entry only", takenAt: null },
    },
    previousVisits: [
      { date: "03 Dec 2026", hr: "74 bpm", spo2: "97%", temp: "36.9 °C", bp: "128/84 mmHg", source: "Measured by Nuri + Manual BP" },
    ],
  },
  {
    id: "VST-1044",
    auth0Sub: "demo|kavita",
    name: "Kavita Iyer",
    age: 29,
    gender: "Female",
    seat: "R2",
    timeWaiting: "22 min",
    timeWaitingMinutes: 22,
    inQueue: true,
    isToday: true,
    visitStatus: "In consultation",
    priorityReason: "Routine follow-up",
    priorityConfirmed: true,
    triage: {
      patientId: "VST-1044",
      chiefComplaint: "Follow-up for blood pressure check",
      redFlags: {},
      severityRating: 2,
      additionalSymptoms: [],
      computedPriority: "green",
      submittedAt: new Date().toISOString(),
    },
    readings: {
      hr: { value: 76, unit: "bpm", state: "measured", source: "Entered manually", takenAt: "12:04 PM" },
      spo2: { value: 99, unit: "%", state: "measured", source: "Measured by Nuri", takenAt: "12:02 PM" },
      temp: { value: 36.8, unit: "°C", state: "measured", source: "Entered manually", takenAt: "12:04 PM" },
      bp: { value: null, unit: "mmHg", state: "not_measured", source: "Manual entry only", takenAt: null },
    },
    previousVisits: [
      { date: "20 Nov 2026", hr: "78 bpm", spo2: "99%", temp: "36.7 °C", bp: "134/86 mmHg", source: "Entered manually" },
      { date: "19 Oct 2026", hr: "75 bpm", spo2: "98%", temp: "36.6 °C", bp: "138/88 mmHg", source: "Entered manually" },
      { date: "15 Sep 2026", hr: "79 bpm", spo2: "99%", temp: "36.8 °C", bp: "142/90 mmHg", source: "Entered manually" },
    ],
  },
];

export default function DoctorDashboard({ darkMode, setDarkMode }) {
  const navigate = useNavigate();
  const { patients: allPatients, queueLoading, dischargePatient } = useOpd();
  const { logout: doctorLogout } = useDoctorAuth();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPatientId, setSelectedPatientId] = useState(null);
  const [opsOpen, setOpsOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [devMenuOpen, setDevMenuOpen] = useState(false);
  const [reviewPriorityOpen, setReviewPriorityOpen] = useState(false);
  const [draftPriority, setDraftPriority] = useState("green");

  // Local test-mode & workflow overrides
  // shortcut: visit overrides (including priorityConfirmed) persist in localStorage until backed by an API endpoint
  const [demoMode, setDemoMode] = useState(false);
  const [simulateOffline, setSimulateOffline] = useState(false);
  const [visitOverrides, setVisitOverrides] = useState(() => {
    try {
      const saved = localStorage.getItem(OVERRIDES_STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [showManualForm, setShowManualForm] = useState(false);
  const [showPreviousReadings, setShowPreviousReadings] = useState(false);
  const [manualInput, setManualInput] = useState({ hr: "", spo2: "", temp: "", bp: "" });
  const [repeatMessage, setRepeatMessage] = useState("");

  // Backend polling & connection state
  const [backendReadings, setBackendReadings] = useState([]);
  const [unassignedReadings, setUnassignedReadings] = useState([]);
  const [visitInsight, setVisitInsight] = useState(null);
  const insightCacheRef = useRef(new Map());
  const [seats, setSeats] = useState(null);
  const [queueOnline, setQueueOnline] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const pollRef = useRef(null);

  const handleSwitchRole = () => {
    doctorLogout();
    navigate("/");
  };

  // Merge live OPD patients or demo visits with local doctor workflow overrides
  const sourceList = demoMode ? DEMO_VISITS : allPatients;
  const normalizedVisits = sourceList.map((p) => {
    const ov = visitOverrides[p.id] || {};
    const hasLiveVitals = Boolean(p.vitals && (p.vitals.heartRate != null || p.vitals.spO2 != null || p.vitals.temperature != null));
    const defaultStatus = p.visitStatus || (hasLiveVitals ? "Ready to see" : "Waiting for vitals");
    const triage = p.triage && ov.computedPriority
      ? { ...p.triage, computedPriority: ov.computedPriority }
      : p.triage;
    return {
      ...p,
      triage,
      isToday: p.isToday ?? true,
      visitStatus: ov.visitStatus || defaultStatus,
      priorityConfirmed: ov.priorityConfirmed ?? p.priorityConfirmed ?? false,
      readings: ov.readings || p.readings || null,
      scanIssue: ov.scanIssue !== undefined ? ov.scanIssue : p.scanIssue,
    };
  });

  // Default to today's active visits in queue
  const todaysQueue = normalizedVisits.filter((p) => p.inQueue && p.isToday);
  const sortedQueue = [...todaysQueue].sort((a, b) => {
    const weightDiff =
      (PRIORITY_WEIGHTS[b.triage?.computedPriority || "blue"] || 1) -
      (PRIORITY_WEIGHTS[a.triage?.computedPriority || "blue"] || 1);
    if (weightDiff !== 0) return weightDiff;
    return (b.timeWaitingMinutes ?? -1) - (a.timeWaitingMinutes ?? -1);
  });

  // Compact search inside queue
  const visibleQueue = searchQuery.trim()
    ? sortedQueue.filter(
        (p) =>
          p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (p.triage?.chiefComplaint || "").toLowerCase().includes(searchQuery.toLowerCase())
      )
    : sortedQueue;

  const selectedPatient = selectedPatientId
    ? normalizedVisits.find((p) => p.id === selectedPatientId) || null
    : null;

  // Backend fetchers
  const fetchReadings = useCallback(async (auth0Sub) => {
    if (!auth0Sub || demoMode) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/patients/${encodeURIComponent(auth0Sub)}/readings?limit=5`);
      if (res.ok) {
        const json = await res.json();
        setBackendReadings(json.data || []);
        setQueueOnline(true);
        setLastUpdated(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      }
    } catch {
      setQueueOnline(false);
    }
  }, [demoMode]);

  const fetchUnassignedReadings = useCallback(async () => {
    if (demoMode) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/readings/unassigned`);
      if (res.ok) {
        const json = await res.json();
        setUnassignedReadings(json.data || []);
        setQueueOnline(true);
        setLastUpdated(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      } else {
        setQueueOnline(false);
      }
    } catch {
      setQueueOnline(false);
    }
  }, [demoMode]);

  const fetchSeats = useCallback(async () => {
    if (demoMode) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/seats`);
      if (res.ok) {
        const json = await res.json();
        setSeats(Array.isArray(json.data) ? json.data : null);
      } else {
        setSeats(null);
      }
    } catch {
      setSeats(null);
    }
  }, [demoMode]);

  const releaseSeat = async (seatName) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/seats/${seatName}/release`, { method: "PATCH" });
      if (res.ok) fetchSeats();
    } catch (err) {
      console.error("Failed to release seat", err);
    }
  };

  const assignReading = async (readingId, auth0Sub) => {
    try {
      const patRes = await fetch(`${BACKEND_URL}/api/patients/${encodeURIComponent(auth0Sub)}`);
      if (!patRes.ok) return;
      const patJson = await patRes.json();
      const postgresPatientId = patJson.data?.id;
      if (!postgresPatientId) return;

      const res = await fetch(`${BACKEND_URL}/api/readings/${readingId}/assign`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patient_id: postgresPatientId }),
      });
      if (res.ok) {
        setUnassignedReadings((prev) => prev.filter((r) => r.id !== readingId));
        if (selectedPatient?.auth0Sub === auth0Sub) fetchReadings(auth0Sub);
      }
    } catch (err) {
      console.error("Failed to assign reading", err);
    }
  };

  useEffect(() => {
    clearInterval(pollRef.current);
    setBackendReadings([]);
    setShowManualForm(false);
    setShowPreviousReadings(false);
    setReviewPriorityOpen(false);
    setRepeatMessage("");

    if (demoMode) return;

    fetchUnassignedReadings();
    fetchSeats();
    if (selectedPatient?.auth0Sub) fetchReadings(selectedPatient.auth0Sub);

    pollRef.current = setInterval(() => {
      if (selectedPatient?.auth0Sub) fetchReadings(selectedPatient.auth0Sub);
      fetchUnassignedReadings();
      fetchSeats();
    }, READING_POLL_INTERVAL);

    return () => clearInterval(pollRef.current);
  }, [demoMode, selectedPatient?.auth0Sub, fetchReadings, fetchUnassignedReadings, fetchSeats]);

  // Effective connection state (allows testing offline state in demo mode)
  const isEffectiveOnline = demoMode ? !simulateOffline : queueOnline;

  // Build normalized reading slots for the selected patient (never show missing as 0)
  const resolveVitals = () => {
    if (!selectedPatient) return null;
    if (selectedPatient.readings) return selectedPatient.readings;

    const latest = backendReadings[0];
    if (latest) {
      const takenAt = new Date(latest.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      return {
        hr: { value: latest.heart_rate ?? null, unit: "bpm", state: latest.heart_rate != null ? "measured" : "not_measured", source: "Measured by Nuri", takenAt },
        spo2: { value: latest.spo2 ?? null, unit: "%", state: latest.spo2 != null ? "measured" : "not_measured", source: "Measured by Nuri", takenAt },
        temp: { value: latest.temperature ?? null, unit: "°C", state: latest.temperature != null ? "measured" : "not_measured", source: "Measured by Nuri", takenAt },
        bp: { value: null, unit: "mmHg", state: "not_measured", source: "Manual entry only", takenAt: null },
      };
    }

    if (selectedPatient.vitals) {
      const takenAt = selectedPatient.vitals.recordedAt || "Today";
      return {
        hr: { value: selectedPatient.vitals.heartRate ?? null, unit: "bpm", state: selectedPatient.vitals.heartRate != null ? "measured" : "not_measured", source: "Measured by Nuri", takenAt },
        spo2: { value: selectedPatient.vitals.spO2 ?? null, unit: "%", state: selectedPatient.vitals.spO2 != null ? "measured" : "not_measured", source: "Measured by Nuri", takenAt },
        temp: { value: selectedPatient.vitals.temperature ?? null, unit: "°C", state: selectedPatient.vitals.temperature != null ? "measured" : "not_measured", source: "Measured by Nuri", takenAt },
        bp: { value: null, unit: "mmHg", state: "not_measured", source: "Manual entry only", takenAt: null },
      };
    }

    return {
      hr: { value: null, unit: "bpm", state: "not_measured", source: "Not recorded", takenAt: null },
      spo2: { value: null, unit: "%", state: "not_measured", source: "Not recorded", takenAt: null },
      temp: { value: null, unit: "°C", state: "not_measured", source: "Not recorded", takenAt: null },
      bp: { value: null, unit: "mmHg", state: "not_measured", source: "Manual entry only", takenAt: null },
    };
  };

  const vitals = resolveVitals();
  const hasMissingVital = vitals && ["hr", "spo2", "temp"].some((k) => vitals[k]?.state !== "measured");

  // Non-blocking background visit insight (cached by visitId + dataVersion)
  const insightVersion = selectedPatient
    ? JSON.stringify({
        hr: vitals?.hr?.value ?? null,
        spo2: vitals?.spo2?.value ?? null,
        temp: vitals?.temp?.value ?? null,
        bp: vitals?.bp?.value ?? null,
        cc: selectedPatient.triage?.chiefComplaint || "",
      })
    : null;

  useEffect(() => {
    if (!selectedPatient || !insightVersion) {
      setVisitInsight(null);
      return;
    }

    const cacheKey = `${selectedPatient.id}::${insightVersion}`;
    if (insightCacheRef.current.has(cacheKey)) {
      setVisitInsight(insightCacheRef.current.get(cacheKey));
      return;
    }

    const prevList = selectedPatient.previousVisits
      || backendReadings.slice(1, 4).map((r) => ({
        date: new Date(r.timestamp).toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" }),
        hr: r.heart_rate,
        spo2: r.spo2,
        temp: r.temperature,
      }));

    const buildPlainFallback = () => {
      const recorded = ["hr", "spo2", "temp", "bp"]
        .filter((k) => vitals?.[k]?.value != null && vitals?.[k]?.state !== "failed")
        .map((k) => `${k.toUpperCase()} ${vitals[k].value} ${vitals[k].unit}`);
      const missing = ["hr", "spo2", "temp", "bp"]
        .filter((k) => vitals?.[k]?.value == null || vitals?.[k]?.state === "failed")
        .map((k) => k.toUpperCase());
      const parts = [];
      if (recorded.length) parts.push(`Recorded: ${recorded.join(", ")}.`);
      if (missing.length) parts.push(`Not recorded: ${missing.join(", ")}.`);
      return {
        summary: parts.join(" ") || "No vitals recorded for this visit yet.",
        source: "plain",
      };
    };

    const controller = new AbortController();
    fetch(`${BACKEND_URL}/api/visits/${encodeURIComponent(selectedPatient.id)}/insight`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        dataVersion: insightVersion,
        visit: {
          chiefComplaint: selectedPatient.triage?.chiefComplaint || null,
          readings: vitals,
          previousVisits: prevList,
        },
      }),
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Insight unavailable"))))
      .then((json) => {
        if (json?.data) {
          insightCacheRef.current.set(cacheKey, json.data);
          setVisitInsight(json.data);
        }
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        const fallback = buildPlainFallback();
        insightCacheRef.current.set(cacheKey, fallback);
        setVisitInsight(fallback);
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPatient?.id, insightVersion]);

  // Doctor workflow actions
  const updateVisit = (patientId, patch) => {
    setVisitOverrides((prev) => {
      const next = {
        ...prev,
        [patientId]: { ...(prev[patientId] || {}), ...patch },
      };
      if (!demoMode) {
        try {
          localStorage.setItem(OVERRIDES_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
      }
      return next;
    });
  };

  const handleSaveManualVitals = (e) => {
    e.preventDefault();
    if (!selectedPatient) return;
    const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const nextReadings = {
      hr: manualInput.hr.trim() !== ""
        ? { value: Number(manualInput.hr), unit: "bpm", state: "measured", source: "Entered manually", takenAt: now }
        : vitals.hr,
      spo2: manualInput.spo2.trim() !== ""
        ? { value: Number(manualInput.spo2), unit: "%", state: "measured", source: "Entered manually", takenAt: now }
        : vitals.spo2,
      temp: manualInput.temp.trim() !== ""
        ? { value: Number(manualInput.temp), unit: "°C", state: "measured", source: "Entered manually", takenAt: now }
        : vitals.temp,
      bp: manualInput.bp.trim() !== ""
        ? { value: manualInput.bp.trim(), unit: "mmHg", state: "measured", source: "Entered manually", takenAt: now }
        : vitals.bp,
    };
    const allMeasured = ["hr", "spo2", "temp"].every((k) => nextReadings[k]?.state === "measured");
    updateVisit(selectedPatient.id, {
      readings: nextReadings,
      scanIssue: null,
      visitStatus: allMeasured && selectedPatient.visitStatus === "Waiting for vitals" ? "Ready to see" : selectedPatient.visitStatus,
    });
    setManualInput({ hr: "", spo2: "", temp: "", bp: "" });
    setShowManualForm(false);
  };

  const handleRequestRepeat = () => {
    if (!selectedPatient) return;
    setRepeatMessage(`Repeat vitals scan requested for ${selectedPatient.name}${selectedPatient.seat ? ` (Seat ${selectedPatient.seat})` : ""}.`);
  };

  // Seat status summary for Operations Drawer
  const seatDataAvailable = !simulateOffline && Array.isArray(seats) && seats.length > 0;
  const occupiedCount = seatDataAvailable ? seats.filter((s) => s.status === "occupied").length : 0;

  return (
    <div className={`min-h-screen transition-colors flex flex-col ${
      darkMode ? "dark bg-[#101722] text-[#F2F5FA]" : "bg-[#F5F7FA] text-[#172334]"
    }`}>
      {/* Header */}
      <header className={`sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b ${
        darkMode ? "bg-[#101722] border-[#253247]" : "bg-[#F5F7FA] border-[#E2E8F0]"
      }`}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#1854CF] dark:bg-[#8AB4FF] text-white dark:text-[#101722] flex items-center justify-center">
            <Stethoscope className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-bold text-[#172334] dark:text-[#F2F5FA] leading-tight">
                Doctor Queue
              </h1>
              {demoMode && (
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-white dark:bg-[#182231] border border-[#E2E8F0] dark:border-[#253247] text-[#465569] dark:text-[#AAB7C8]">
                  Demo mode
                </span>
              )}
            </div>
            <p className="text-xs text-[#465569] dark:text-[#AAB7C8]">
              Today’s OPD visits &amp; pre-consultation vitals
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Staff Operations Drawer Trigger (closed by default) */}
          <button
            type="button"
            onClick={() => setOpsOpen(true)}
            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
              darkMode
                ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Operations</span>
          </button>

          {/* Developer-only menu (demo visits + offline simulation) */}
          {import.meta.env.DEV && (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setDevMenuOpen((v) => !v);
                  setAccountMenuOpen(false);
                }}
                aria-expanded={devMenuOpen}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1 transition cursor-pointer ${
                  darkMode
                    ? "border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                    : "border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Dev</span>
              </button>

              {devMenuOpen && (
                <div className={`absolute right-0 mt-1.5 w-48 rounded-xl border shadow-lg p-1.5 z-40 space-y-1 ${
                  darkMode ? "bg-slate-900 border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
                }`}>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !demoMode;
                      setDemoMode(next);
                      setSelectedPatientId(next ? DEMO_VISITS[0].id : null);
                      setSimulateOffline(false);
                      setDevMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {demoMode ? "Exit Demo Mode" : "Load 3 Test Visits"}
                  </button>
                  {demoMode && (
                    <button
                      type="button"
                      onClick={() => {
                        setSimulateOffline((v) => !v);
                        setDevMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {simulateOffline ? "Restore Connection" : "Simulate Drop"}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Account Menu (Theme & Switch Role) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setAccountMenuOpen((v) => !v);
                setDevMenuOpen(false);
              }}
              aria-expanded={accountMenuOpen}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                darkMode
                  ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Account</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {accountMenuOpen && (
              <div className={`absolute right-0 mt-1.5 w-44 rounded-xl border shadow-lg p-1.5 z-40 space-y-1 ${
                darkMode ? "bg-slate-900 border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
              }`}>
                <button
                  type="button"
                  onClick={handleSwitchRole}
                  className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-slate-500" />
                  <span>Switch Role</span>
                </button>
              </div>
            )}
          </div>

          <ThemeToggle darkMode={darkMode} setDarkMode={setDarkMode} variant="button" />
        </div>
      </header>

      {/* Queue Connection Warning Banner */}
      {!isEffectiveOnline && (
        <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800/60 px-6 py-2.5 flex items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2 font-medium">
            <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>Queue not updating — live connection lost.</span>
            <span className="text-amber-700 dark:text-amber-300">
              {lastUpdated ? `Last successful update: ${lastUpdated}` : "Last successful update: unavailable"}
            </span>
          </div>
        </div>
      )}

      {/* Main 2-Column Doctor Workspace */}
      <main className="p-4 sm:p-6 max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 items-start">
        {/* Left Column: Today's Queue + Compact Search Inside */}
        <section className="lg:col-span-5">
          <div className={`rounded-2xl p-4 sm:p-5 border ${
            darkMode ? "bg-[#182231] border-[#253247]" : "bg-white border-[#E2E8F0] shadow-2xs"
          }`}>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-slate-700 dark:text-slate-300" />
                <h2 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white">
                  Today’s Queue
                </h2>
              </div>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {visibleQueue.length} {visibleQueue.length === 1 ? "visit" : "visits"}
              </span>
            </div>

            {/* Compact search inside queue */}
            <div className="relative mb-4">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search today’s visits by name, ID, or symptom"
                aria-label="Search today’s visits"
                className={`w-full pl-9 pr-8 py-2 text-xs rounded-xl border outline-none transition-colors ${
                  darkMode
                    ? "bg-slate-800 border-slate-700 text-slate-100 placeholder-slate-400 focus:border-blue-500"
                    : "bg-slate-50 border-slate-200 text-slate-800 placeholder-slate-500 focus:border-blue-500"
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {queueLoading && !demoMode ? (
              <div className="py-10 text-center space-y-2">
                <Loader2 className="w-5 h-5 animate-spin text-slate-500 mx-auto" />
                <p className="text-xs text-slate-600 dark:text-slate-400">Loading today’s queue…</p>
              </div>
            ) : !isEffectiveOnline && visibleQueue.length === 0 ? (
              <div className="py-10 px-4 text-center space-y-1.5 rounded-xl border border-dashed border-amber-300 dark:border-amber-800">
                <WifiOff className="w-5 h-5 text-amber-600 mx-auto" />
                <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Queue not updating
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {lastUpdated ? `Last successful update: ${lastUpdated}` : "Unable to reach the OPD server."}
                </p>
              </div>
            ) : visibleQueue.length === 0 ? (
              <div className="py-10 px-4 text-center space-y-1.5 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                <Inbox className="w-5 h-5 text-slate-500 mx-auto" />
                <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {searchQuery ? "No matching visits today" : "No patients waiting"}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {searchQuery ? "Try another name or visit ID." : "Queue is connected and clear."}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleQueue.map((pat) => {
                  const isSelected = selectedPatient?.id === pat.id;
                  const priority = (pat.triage?.computedPriority || "blue").toUpperCase();
                  return (
                    <button
                      key={pat.id}
                      type="button"
                      onClick={() => setSelectedPatientId(pat.id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? "bg-[#1854CF]/8 dark:bg-[#8AB4FF]/12 border-[#1854CF] dark:border-[#8AB4FF]"
                          : "bg-[#F5F7FA] dark:bg-[#101722]/60 border-[#E2E8F0] dark:border-[#253247] hover:bg-slate-100/80 dark:hover:bg-[#101722]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                              {pat.name}
                            </span>
                            <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400 shrink-0">
                              {pat.id}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-300 truncate mt-0.5">
                            {pat.triage?.chiefComplaint || "No complaint recorded"}
                          </p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                          STATUS_BADGE[pat.visitStatus] || STATUS_BADGE["Waiting for vitals"]
                        }`}>
                          {pat.visitStatus}
                        </span>
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-slate-600 dark:text-slate-400">
                          {pat.timeWaiting ? (
                            <>Waiting: <strong className="text-slate-800 dark:text-slate-200">{pat.timeWaiting}</strong></>
                          ) : (
                            "Wait time unavailable"
                          )}
                        </span>
                        <span className="text-slate-700 dark:text-slate-300 truncate">
                          {priority} • {pat.priorityConfirmed ? "Staff confirmed" : "Survey flag (unconfirmed)"}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Right Column: One-Screen Patient Summary */}
        <section className="lg:col-span-7 space-y-4">
          {selectedPatient ? (
            <>
              {/* Pinned Patient Identity + Visit ID + Primary Step Action */}
              <div className={`rounded-2xl p-5 border ${
                darkMode ? "bg-[#182231] border-[#253247]" : "bg-white border-[#E2E8F0] shadow-2xs"
              }`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                        {selectedPatient.name}
                      </h2>
                      <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {selectedPatient.id}
                      </span>
                      {selectedPatient.seat && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                          <MapPin className="w-3 h-3" /> Seat {selectedPatient.seat}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                      {selectedPatient.gender} • {selectedPatient.age} yrs • {selectedPatient.visitStatus}
                    </p>
                  </div>

                  {/* Single Filled Primary Workflow Action */}
                  <div className="flex items-center gap-2 shrink-0">
                    {selectedPatient.visitStatus === "Ready to see" && (
                      <button
                        type="button"
                        onClick={() => updateVisit(selectedPatient.id, { visitStatus: "In consultation" })}
                        className="px-4 py-2 rounded-xl bg-[#1854CF] hover:bg-[#1446B0] text-white dark:bg-[#8AB4FF] dark:hover:bg-[#76A5FB] dark:text-[#101722] text-xs font-semibold transition cursor-pointer"
                      >
                        Start consultation
                      </button>
                    )}

                    {selectedPatient.visitStatus === "In consultation" && (
                      <button
                        type="button"
                        onClick={() => updateVisit(selectedPatient.id, { visitStatus: "Complete" })}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer"
                      >
                        Complete visit
                      </button>
                    )}

                    {selectedPatient.visitStatus === "Complete" && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        Visit complete
                      </span>
                    )}
                  </div>
                </div>

                {/* Priority Marker & Review (separate from status and Start consultation) */}
                {(() => {
                  const priorityKey = selectedPatient.triage?.computedPriority || "blue";
                  const marker = PRIORITY_MARKER[priorityKey] || PRIORITY_MARKER.blue;
                  return (
                    <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-[11px] font-semibold ${marker.pill}`}>
                          <span className={`w-2 h-2 rounded-full ${marker.dot}`} aria-hidden="true" />
                          Priority: {marker.label}
                        </span>
                        <span className="text-slate-600 dark:text-slate-400">
                          {selectedPatient.priorityReason || selectedPatient.triage?.chiefComplaint || "Reported symptoms"}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                          selectedPatient.priorityConfirmed
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        }`}>
                          {selectedPatient.priorityConfirmed ? "Staff confirmed" : "Survey flag (unconfirmed)"}
                        </span>
                        {!selectedPatient.priorityConfirmed && (
                          <button
                            type="button"
                            onClick={() => {
                              setDraftPriority(priorityKey);
                              setReviewPriorityOpen((v) => !v);
                            }}
                            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                          >
                            {reviewPriorityOpen ? "Close review" : "Review priority"}
                          </button>
                        )}
                      </div>

                      {reviewPriorityOpen && !selectedPatient.priorityConfirmed && (
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <label htmlFor="priority-review-select" className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                              Set priority:
                            </label>
                            <select
                              id="priority-review-select"
                              value={draftPriority}
                              onChange={(e) => setDraftPriority(e.target.value)}
                              className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs"
                            >
                              {Object.entries(PRIORITY_MARKER).map(([key, cfg]) => (
                                <option key={key} value={key}>{cfg.label}</option>
                              ))}
                            </select>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setReviewPriorityOpen(false)}
                              className="px-2.5 py-1 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                updateVisit(selectedPatient.id, {
                                  priorityConfirmed: true,
                                  computedPriority: draftPriority,
                                });
                                setReviewPriorityOpen(false);
                              }}
                              className="px-3 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                            >
                              Confirm priority
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Reported Symptoms (priority shown once in header above) */}
              <PatientTriageDetailCard surveyData={selectedPatient.triage} darkMode={darkMode} hidePriority />

              {/* Non-blocking Visit Summary (Node facts + optional server summary) */}
              {visitInsight && (
                <div className={`rounded-2xl px-5 py-3.5 border flex flex-wrap items-center justify-between gap-2 text-xs ${
                  darkMode ? "bg-[#182231] border-[#253247]" : "bg-white border-[#E2E8F0] shadow-2xs"
                }`}>
                  <p className="text-[#172334] dark:text-[#F2F5FA] leading-relaxed">
                    <span className="font-semibold mr-1.5">Visit summary:</span>
                    <span className="text-[#465569] dark:text-[#AAB7C8]">{visitInsight.summary}</span>
                  </p>
                  <span className="text-[11px] text-[#465569] dark:text-[#AAB7C8] shrink-0">
                    {visitInsight.source === "flash-lite" ? "AI summary (verify)" : "Fact summary"}
                  </span>
                </div>
              )}

              {/* This visit's vitals + Previous readings link */}
              <div className={`rounded-2xl p-5 border space-y-4 ${
                darkMode ? "bg-[#182231] border-[#253247]" : "bg-white border-[#E2E8F0] shadow-2xs"
              }`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">This visit’s vitals</h3>
                    <button
                      type="button"
                      onClick={() => setShowPreviousReadings((v) => !v)}
                      className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      {showPreviousReadings ? "Hide previous readings" : "Previous readings"}
                    </button>
                  </div>
                  {hasMissingVital && (
                    <button
                      type="button"
                      onClick={handleRequestRepeat}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Request repeat scan
                    </button>
                  )}
                </div>

                {selectedPatient.scanIssue && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>{selectedPatient.scanIssue}</span>
                  </div>
                )}

                {repeatMessage && (
                  <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 text-xs text-blue-800 dark:text-blue-200">
                    {repeatMessage}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {[
                    { key: "hr", label: "Heart Rate", icon: Heart, color: "text-rose-500" },
                    { key: "spo2", label: "Oxygen SpO₂", icon: Activity, color: "text-sky-500" },
                    { key: "temp", label: "Temperature", icon: Thermometer, color: "text-amber-500" },
                    { key: "bp", label: "Blood Pressure", icon: Activity, color: "text-indigo-500" },
                  ].map(({ key, label, icon: Icon, color }) => {
                    const item = vitals[key] || { value: null, unit: "mmHg", state: "not_measured", source: "Manual entry only", takenAt: null };
                    const isFailed = item.state === "failed";
                    const isPrev = item.state === "previous_visit";
                    const isMissing = item.state === "not_measured";
                    return (
                      <div
                        key={key}
                        className={`rounded-xl p-4 border ${
                          isFailed
                            ? "border-rose-200 dark:border-rose-800/60 bg-rose-50/40 dark:bg-rose-950/20"
                            : "border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{label}</span>
                          <Icon className={`w-4 h-4 ${color}`} />
                        </div>

                        {item.value !== null && item.value !== undefined ? (
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-2xl font-bold text-slate-900 dark:text-white">
                              {item.value}
                            </span>
                            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                              {item.unit}
                            </span>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-baseline justify-between gap-2 py-1">
                            <span className={`text-sm font-semibold ${
                              isFailed ? "text-rose-700 dark:text-rose-300" : "text-slate-600 dark:text-slate-400"
                            }`}>
                              {isFailed ? "Measurement failed" : "Not recorded"}
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowManualForm(true)}
                              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                            >
                              {key === "bp" ? "Add BP" : "Add manually"}
                            </button>
                          </div>
                        )}

                        <div className="mt-2 space-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                          <p className={isPrev ? "font-semibold text-amber-700 dark:text-amber-300" : ""}>
                            {isPrev ? "Previous visit" : item.source}
                          </p>
                          <p>{item.takenAt || (isMissing ? "—" : "—")}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Previous Readings Panel (1-3 dated past visits, clearly separated from today) */}
                {showPreviousReadings && (() => {
                  const prevList = selectedPatient.previousVisits
                    || backendReadings.slice(1, 4).map((r) => ({
                      date: new Date(r.timestamp).toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" }),
                      hr: r.heart_rate != null ? `${r.heart_rate} bpm` : "Not recorded",
                      spo2: r.spo2 != null ? `${r.spo2}%` : "Not recorded",
                      temp: r.temperature != null ? `${r.temperature} °C` : "Not recorded",
                      bp: null,
                      source: "Measured by Nuri",
                    }));

                  return (
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                          Previous visits (separate from today)
                        </h4>
                      </div>
                      {prevList.length === 0 ? (
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          No previous visit readings on file.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {prevList.slice(0, 3).map((pv, idx) => (
                            <div
                              key={`${pv.date}-${idx}`}
                              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <span className="font-semibold text-slate-900 dark:text-white">{pv.date}</span>
                                <span className="text-slate-500 dark:text-slate-400 ml-2 text-[11px]">{pv.source}</span>
                              </div>
                              <div className="flex flex-wrap gap-3 font-medium text-slate-700 dark:text-slate-200">
                                <span>HR: {pv.hr || "Not recorded"}</span>
                                <span>SpO₂: {pv.spo2 || "Not recorded"}</span>
                                <span>Temp: {pv.temp || "Not recorded"}</span>
                                {pv.bp && <span>BP: {pv.bp}</span>}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Inline Manual Reading Entry */}
                {showManualForm && (
                  <form onSubmit={handleSaveManualVitals} className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Heart Rate (bpm)
                      </label>
                      <input
                        type="number"
                        step="1"
                        placeholder="e.g. 78"
                        value={manualInput.hr}
                        onChange={(e) => setManualInput((p) => ({ ...p, hr: e.target.value }))}
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        SpO₂ (%)
                      </label>
                      <input
                        type="number"
                        step="1"
                        placeholder="e.g. 98"
                        value={manualInput.spo2}
                        onChange={(e) => setManualInput((p) => ({ ...p, spo2: e.target.value }))}
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Temp (°C)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        placeholder="e.g. 36.8"
                        value={manualInput.temp}
                        onChange={(e) => setManualInput((p) => ({ ...p, temp: e.target.value }))}
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        BP (mmHg)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 124/82"
                        value={manualInput.bp}
                        onChange={(e) => setManualInput((p) => ({ ...p, bp: e.target.value }))}
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      Save manual reading
                    </button>
                  </form>
                )}
              </div>
            </>
          ) : (
            <div className={`rounded-2xl p-12 border text-center space-y-2 ${
              darkMode ? "bg-[#182231] border-[#253247]" : "bg-white border-[#E2E8F0] shadow-2xs"
            }`}>
              <UserCheck className="w-8 h-8 text-slate-500 mx-auto" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Select a patient to review their visit
              </h3>
            </div>
          )}
        </section>
      </main>

      {/* Staff Operations Drawer (closed by default) */}
      {opsOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setOpsOpen(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Staff Operations"
            className={`relative z-10 w-full max-w-sm h-full overflow-y-auto p-6 border-l space-y-6 ${
              darkMode ? "bg-slate-900 border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-800"
            }`}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Staff Operations</h2>
              <button
                type="button"
                onClick={() => setOpsOpen(false)}
                aria-label="Close operations drawer"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Seat Map */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Seat Map
                </h3>
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {seatDataAvailable
                    ? `${occupiedCount} of ${seats.length} occupied`
                    : "Seat status unavailable"}
                </span>
              </div>

              <div className="text-center text-[11px] font-medium py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                Robot Base
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {CONFIGURED_SEATS.map((name) => {
                  const seat = seatDataAvailable ? seats.find((s) => s.name === name) : null;
                  const occupied = seat?.status === "occupied";
                  return (
                    <div
                      key={name}
                      className={`p-3 rounded-xl border text-center ${
                        occupied
                          ? "bg-blue-600 border-blue-600 text-white"
                          : "bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      <div className="text-sm font-bold">{name}</div>
                      <div className="text-[11px] mt-0.5">
                        {!seatDataAvailable ? "Unavailable" : occupied ? seat.patient_name || "Occupied" : "Free"}
                      </div>
                      {occupied && (
                        <button
                          type="button"
                          onClick={() => window.confirm(`Force-release seat ${name}?`) && releaseSeat(name)}
                          className="mt-1.5 text-[10px] underline cursor-pointer"
                        >
                          Release seat
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Unassigned Readings */}
            {unassignedReadings.length > 0 && (
              <div className="space-y-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Unassigned Readings ({unassignedReadings.length})
                </h3>
                {unassignedReadings.map((r) => (
                  <div key={r.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-2">
                    <div className="font-semibold">
                      HR {r.heart_rate} bpm • SpO₂ {r.spo2}% • {r.temperature}°C
                    </div>
                    <select
                      defaultValue=""
                      onChange={(e) => e.target.value && assignReading(r.id, e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    >
                      <option value="">Assign to patient…</option>
                      {allPatients.map((p) => (
                        <option key={p.id} value={p.auth0Sub}>{p.name} ({p.id})</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}

            {/* Quick Discharge if patient selected */}
            {selectedPatient && !demoMode && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    dischargePatient(selectedPatient.id);
                    setSelectedPatientId(null);
                    setOpsOpen(false);
                  }}
                  className="w-full py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                >
                  Remove {selectedPatient.name} from queue
                </button>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
