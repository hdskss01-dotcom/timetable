"use client";

import React, { useState, useEffect } from "react";
import Sidebar from "@/app/components/Sidebar";
import Dashboard from "@/app/components/Dashboard";

interface TimetableRow {
  "대학(원)": string;
  "학과(부)": string;
  "이수구분": string;
  "정원": string;
  "수강": string;
  "원어강의": string;
  "수업방법": string | null;
  "학점": string;
  "시간표(시간)": string | null;
  "시간표(교시)": string | null;
  "교과목명": string;
  "담당교수": string | null;
}

export default function Home() {
  const [selection, setSelection] = useState<{ college: string; department: string | null }>({
    college: "전체",
    department: null,
  });

  const [timetableData, setTimetableData] = useState<TimetableRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    async function loadTimetable() {
      try {
        console.log("Loading timetable from local API route...");
        const res = await fetch("/api/timetable");
        
        if (!res.ok) {
          const errData = await res.json();
          throw new Error(errData.error || `HTTP error! status: ${res.status}`);
        }

        const data = await res.json();
        console.log("Successfully fetched total rows:", data.length);
        setTimetableData(data);
      } catch (err: any) {
        console.error("Failed to load timetable data:", err);
        setErrorMsg(err.message || String(err));
      } finally {
        setLoading(false);
      }
    }

    loadTimetable();
  }, []);

  const handleSelectDepartment = (college: string, department: string | null) => {
    setSelection({ college, department });
  };

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* Left Sidebar */}
      <Sidebar onSelectDepartment={handleSelectDepartment} />

      {/* Right Dashboard Content */}
      <div className="flex-grow flex flex-col h-full overflow-hidden">
        {errorMsg && (
          <div className="bg-red-50 border-b border-red-100 p-4 text-xs font-semibold text-red-600 flex justify-between items-center">
            <span>⚠️ 데이터 로드 실패: {errorMsg}</span>
            <button onClick={() => window.location.reload()} className="underline hover:text-red-800">
              다시 시도
            </button>
          </div>
        )}
        <Dashboard
          data={timetableData}
          selectedCollege={selection.college}
          selectedDepartment={selection.department}
          loading={loading}
        />
      </div>
    </div>
  );
}
