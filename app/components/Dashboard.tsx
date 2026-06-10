"use client";

import React, { useState, useMemo, useEffect } from "react";
import { COLLEGES_MENU } from "@/lib/menu";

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

interface ChartItem {
  label: string;
  value: number;
}

interface DashboardProps {
  data: TimetableRow[];
  selectedCollege: string;
  selectedDepartment: string | null;
  loading: boolean;
}

// Map UI college names to DB college keys
function getDbColleges(uiCollegeName: string): string[] {
  if (uiCollegeName === "전체") return [];
  if (uiCollegeName === "기초교육원") {
    return ["교양", "교직", "일선", "군사학", "기타"];
  }
  if (uiCollegeName === "동북아국제통상물류학부") {
    return ["단과대구분없음"];
  }
  if (uiCollegeName === "법학부") {
    return ["단과대구분없음(법학)"];
  }
  return [uiCollegeName];
}

const PALETTE = [
  "#4f46e5", // Indigo
  "#10b981", // Emerald
  "#f59e0b", // Amber
  "#f43f5e", // Rose
  "#06b6d4", // Cyan
  "#8b5cf6", // Violet
  "#64748b", // Slate
];

export default function Dashboard({ data, selectedCollege, selectedDepartment, loading }: DashboardProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiReport, setAiReport] = useState("");
  const [aiError, setAiError] = useState<string | null>(null);

  // Reset page number on filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCollege, selectedDepartment]);

  const handleTriggerAiAnalysis = async () => {
    setShowAiModal(true);
    setAiLoading(true);
    setAiError(null);
    setAiReport("");

    const targetName = selectedDepartment
      ? selectedDepartment
      : selectedCollege === "전체"
      ? "전체 교과목 대시보드"
      : `${selectedCollege} 대시보드`;

    try {
      const response = await fetch("/api/ai-analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          targetName,
          metrics,
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || `HTTP error! status: ${response.status}`);
      }

      const resData = await response.json();
      setAiReport(resData.report || "보고서가 생성되지 않았습니다.");
    } catch (err: any) {
      console.error("AI Analysis failed:", err);
      setAiError(err.message || String(err));
    } finally {
      setAiLoading(false);
    }
  };

  const handleDownloadReport = () => {
    if (!aiReport) return;
    const targetName = selectedDepartment
      ? selectedDepartment
      : selectedCollege === "전체"
      ? "전체_교과목"
      : selectedCollege;
      
    const blob = new Blob([aiReport], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `AI_강의_분석_보고서_${targetName}.md`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // 1. Filter data based on selection
  const filteredData = useMemo(() => {
    if (loading) return [];
    
    let result = data;

    // Filter by college
    const dbColleges = getDbColleges(selectedCollege);
    if (dbColleges.length > 0) {
      result = result.filter((row) => dbColleges.includes(row["대학(원)"]));
    }

    // Filter by department
    if (selectedDepartment) {
      result = result.filter((row) => row["학과(부)"] === selectedDepartment);
    }

    return result;
  }, [data, selectedCollege, selectedDepartment, loading]);

  // 2. Calculate metrics
  const metrics = useMemo(() => {
    const totalCourses = filteredData.length;
    let totalEnrolled = 0;
    let totalCapacity = 0;
    let foreignCount = 0;

    // KPI Counters
    const divisionCounts: Record<string, number> = {};
    const divisionEnrolled: Record<string, number> = {};

    // 1) 수업방법 (Class Methods)
    const methodCounts: Record<string, number> = {};

    // 2) 학점 (Credits)
    const creditCounts: Record<string, number> = {};

    // 3) 요일별 강좌 수 (Days of Week)
    const dayCounts: Record<string, number> = {
      "월": 0,
      "화": 0,
      "수": 0,
      "목": 0,
      "금": 0,
      "토": 0,
    };

    // 4) 수업 시간별 강좌 수 (Time Slots)
    const timeSlotCounts: Record<string, number> = {
      "오전 9-12시": 0,
      "12-15시": 0,
      "15-18시": 0,
    };

    filteredData.forEach((row) => {
      const enrolled = parseInt(row["수강"] || "0", 10);
      const capacity = parseInt(row["정원"] || "0", 10);
      const isForeign = row["원어강의"] === "Y";
      const division = row["이수구분"] || "기타";

      totalEnrolled += enrolled;
      totalCapacity += capacity;
      if (isForeign) foreignCount++;

      // Count by division
      divisionCounts[division] = (divisionCounts[division] || 0) + 1;
      divisionEnrolled[division] = (divisionEnrolled[division] || 0) + enrolled;

      // Count by Class Method
      let method = row["수업방법"]?.trim();
      if (!method || method === "") {
        method = "대면수업";
      }
      methodCounts[method] = (methodCounts[method] || 0) + 1;

      // Count by Credit
      const credit = row["학점"] ? `${row["학점"]}학점` : "미지정";
      creditCounts[credit] = (creditCounts[credit] || 0) + 1;

      // Count Days & Times
      const timeStr = row["시간표(시간)"];
      if (timeStr) {
        ["월", "화", "수", "목", "금", "토"].forEach((day) => {
          if (timeStr.includes(day)) {
            dayCounts[day]++;
          }
        });

        const matches = timeStr.match(/(\d{2}):(\d{2})~/g);
        if (matches) {
          matches.forEach((m) => {
            const hour = parseInt(m.substring(0, 2), 10);
            if (hour >= 9 && hour < 12) {
              timeSlotCounts["오전 9-12시"]++;
            } else if (hour >= 12 && hour < 15) {
              timeSlotCounts["12-15시"]++;
            } else if (hour >= 15 && hour < 18) {
              timeSlotCounts["15-18시"]++;
            }
          });
        }
      }
    });

    const averageEnrollmentRate = totalCapacity > 0 ? (totalEnrolled / totalCapacity) * 100 : 0;
    const foreignLectureRatio = totalCourses > 0 ? (foreignCount / totalCourses) * 100 : 0;

    // Format division data for charts
    const courseCountByDivision = Object.entries(divisionCounts)
      .map(([label, count]) => ({ label, value: count }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);

    const avgStudentsByDivision = Object.entries(divisionCounts)
      .map(([label, count]) => {
        const total = divisionEnrolled[label] || 0;
        return { label, value: count > 0 ? Math.round((total / count) * 10) / 10 : 0 };
      })
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);

    // Format Class Methods
    const classMethodsList = Object.entries(methodCounts)
      .map(([label, count]) => ({
        label,
        count,
        percentage: totalCourses > 0 ? (count / totalCourses) * 100 : 0,
      }))
      .sort((a, b) => b.count - a.count);

    // Format Credits
    const creditsList = Object.entries(creditCounts)
      .map(([label, count]) => ({
        label,
        count,
        percentage: totalCourses > 0 ? (count / totalCourses) * 100 : 0,
      }))
      .sort((a, b) => b.count - a.count);

    // Format Days
    const daysList = Object.entries(dayCounts).map(([label, value]) => ({
      label,
      value,
    }));

    // Format Time Slots
    const timeSlotsList = Object.entries(timeSlotCounts).map(([label, value]) => ({
      label,
      value,
    }));

    return {
      totalCourses,
      totalEnrolled,
      averageEnrollmentRate,
      foreignLectureRatio,
      courseCountByDivision,
      avgStudentsByDivision,
      classMethodsList,
      creditsList,
      daysList,
      timeSlotsList,
    };
  }, [filteredData]);

  // 3. Summarize College Data (Only for Overall/전체 Dashboard)
  const collegeSummary = useMemo(() => {
    if (selectedCollege !== "전체" || loading) return [];

    const summary = COLLEGES_MENU.map((college) => {
      const dbColleges = getDbColleges(college.name);
      const collegeRows = data.filter((row) => dbColleges.includes(row["대학(원)"]));
      
      let enrolledSum = 0;
      let capacitySum = 0;
      collegeRows.forEach((row) => {
        enrolledSum += parseInt(row["수강"] || "0", 10);
        capacitySum += parseInt(row["정원"] || "0", 10);
      });

      const avgRate = capacitySum > 0 ? (enrolledSum / capacitySum) * 100 : 0;

      return {
        name: college.name,
        courseCount: collegeRows.length,
        totalEnrolled: enrolledSum,
        avgEnrollmentRate: avgRate,
      };
    });

    return summary.sort((a, b) => b.courseCount - a.courseCount);
  }, [data, selectedCollege, loading]);

  // 4. Summarize Department Data (Only for College view when no department is selected)
  const departmentSummary = useMemo(() => {
    if (selectedCollege === "전체" || selectedDepartment || loading) return [];

    const dbColleges = getDbColleges(selectedCollege);
    const collegeRows = data.filter((row) => dbColleges.includes(row["대학(원)"]));

    // Group by 학과(부)
    const groups: Record<string, TimetableRow[]> = {};
    collegeRows.forEach((row) => {
      const dept = row["학과(부)"] || "기타";
      if (!groups[dept]) groups[dept] = [];
      groups[dept].push(row);
    });

    const summary = Object.entries(groups).map(([deptName, rows]) => {
      let enrolledSum = 0;
      let capacitySum = 0;
      rows.forEach((row) => {
        enrolledSum += parseInt(row["수강"] || "0", 10);
        capacitySum += parseInt(row["정원"] || "0", 10);
      });

      const avgRate = capacitySum > 0 ? (enrolledSum / capacitySum) * 100 : 0;

      return {
        name: deptName,
        courseCount: rows.length,
        totalEnrolled: enrolledSum,
        avgEnrollmentRate: avgRate,
      };
    });

    return summary.sort((a, b) => b.courseCount - a.courseCount);
  }, [data, selectedCollege, selectedDepartment, loading]);

  // 5. Pagination calculation for Detailed Course Info
  const itemsPerPage = 10;
  const totalCourses = filteredData.length;
  const totalPages = Math.ceil(totalCourses / itemsPerPage);
  
  const currentCourses = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredData.slice(start, start + itemsPerPage);
  }, [filteredData, currentPage]);

  const rangeStart = totalCourses > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0;
  const rangeEnd = Math.min(currentPage * itemsPerPage, totalCourses);

  // Generate pagination buttons
  const paginationRange = useMemo(() => {
    const pages: (number | string)[] = [];
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      if (currentPage <= 3) {
        pages.push(1, 2, 3, "...", totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1, "...", totalPages - 2, totalPages - 1, totalPages);
      } else {
        pages.push(1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages);
      }
    }
    return pages;
  }, [currentPage, totalPages]);

  if (loading) {
    return (
      <div className="flex-grow flex flex-col justify-center items-center bg-slate-50/50">
        <div className="animate-spin rounded-full h-10 w-10 border-2 border-indigo-500 border-t-transparent"></div>
        <p className="text-sm font-semibold text-slate-500 mt-4">데이터를 불러오는 중입니다...</p>
      </div>
    );
  }

  return (
    <div className="flex-grow overflow-y-auto bg-slate-50/40 p-10 font-sans space-y-8 flex flex-col justify-between h-full">
      <div className="space-y-8">
        {/* Header Info */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center text-xs font-semibold text-slate-400 space-x-1 mb-2">
              <span>🏠 홈</span>
              {selectedCollege !== "전체" && (
                <>
                  <span>&gt;</span>
                  <span>{selectedCollege}</span>
                </>
              )}
              {selectedDepartment && (
                <>
                  <span>&gt;</span>
                  <span>{selectedDepartment}</span>
                </>
              )}
            </div>

            <h2 className="text-2xl font-bold text-slate-800 tracking-tight leading-none">
              {selectedDepartment
                ? `${selectedDepartment} 대시보드`
                : selectedCollege === "전체"
                ? "전체 교과목 대시보드"
                : `${selectedCollege} 대시보드`}
            </h2>
            <p className="text-sm font-medium text-slate-400 mt-2">
              {selectedDepartment ? selectedDepartment : selectedCollege === "전체" ? "전체" : selectedCollege} |{" "}
              <span className="text-indigo-600 font-semibold">{metrics.totalCourses.toLocaleString()}</span>개 강좌
            </p>
          </div>

          {/* ⚡ AI Course Analysis Button */}
          <button
            onClick={handleTriggerAiAnalysis}
            className="relative p-[1.5px] rounded-2xl transition-all duration-200 shadow-sm cursor-pointer hover:scale-[1.03] active:scale-[0.98] bg-gradient-to-r from-pink-500 via-yellow-500 to-emerald-500"
          >
            <div className="px-5 py-2.5 rounded-[14px] font-bold text-sm flex items-center space-x-2 bg-white text-indigo-500 hover:bg-slate-50 transition-colors">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
                className="w-4 h-4 text-indigo-500"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
              </svg>
              <span>AI 강의 분석</span>
            </div>
          </button>
        </div>

        {/* ----------------------------------------------------
            TAB 1: Dashboard View
           ---------------------------------------------------- */}
        {/* KPI Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white rounded-2xl p-6 border border-slate-100/60 shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-400">총 강좌 수</p>
              <p className="text-2xl font-extrabold text-slate-800 tracking-tight">
                {metrics.totalCourses.toLocaleString()}
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-slate-50 flex items-center justify-center text-slate-500">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
              </svg>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-slate-100/60 shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-400">총 수강인원</p>
              <p className="text-2xl font-extrabold text-slate-800 tracking-tight">
                {metrics.totalEnrolled.toLocaleString()}
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-slate-50 flex items-center justify-center text-slate-500">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.97 5.97 0 00-.75-2.906m-.173-.404a5.964 5.964 0 00-3.488-2.614M16.35 15.14a9.01 9.01 0 00-3.71-.479c-2.207 0-4.248.788-5.83 2.126M6 18.719m3-12.182a3 3 0 11-6 0 3 3 0 016 0zm12.75 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zM12 11.25a3 3 0 100-6 3 3 0 000 6z" />
              </svg>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-slate-100/60 shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-400">평균 수강율</p>
              <p className="text-2xl font-extrabold text-slate-800 tracking-tight">
                {metrics.averageEnrollmentRate.toFixed(1)}%
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-slate-50 flex items-center justify-center text-slate-500">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6a7.5 7.5 0 107.5 7.5h-7.5V6z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 10.5H21A7.5 7.5 0 0013.5 3v7.5z" />
              </svg>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-slate-100/60 shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-400">원어강의 비율</p>
              <p className="text-2xl font-extrabold text-slate-800 tracking-tight">
                {metrics.foreignLectureRatio.toFixed(1)}%
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-slate-50 flex items-center justify-center text-slate-500">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-.778.099-1.533.284-2.253m0 0L12 10.5l8.716-2.253" />
              </svg>
            </div>
          </div>
        </div>

        {/* Row 1 Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white rounded-3xl p-8 border border-slate-100/60 shadow-sm space-y-6">
            <h3 className="text-base font-bold text-slate-800 flex items-center">
              <span className="w-2.5 h-2.5 bg-slate-800 rounded-full mr-2"></span>
              이수구분별 강좌 수
            </h3>
            <HorizontalBarChart
              data={metrics.courseCountByDivision}
              isCount={true}
            />
          </div>

          <div className="bg-white rounded-3xl p-8 border border-slate-100/60 shadow-sm space-y-6">
            <h3 className="text-base font-bold text-slate-800 flex items-center">
              <span className="w-2.5 h-2.5 bg-slate-800 rounded-full mr-2"></span>
              이수구분별 평균 수강인원
            </h3>
            <HorizontalBarChart
              data={metrics.avgStudentsByDivision}
              isCount={false}
            />
          </div>
        </div>

        {/* Row 2 Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white rounded-3xl p-8 border border-slate-100/60 shadow-sm space-y-6">
            <h3 className="text-base font-bold text-slate-800 flex items-center">
              <span className="w-2.5 h-2.5 bg-slate-800 rounded-full mr-2"></span>
              수업방법 유형 분포
            </h3>
            <DonutChart
              data={metrics.classMethodsList}
              centerLabel="TOTAL"
              totalValue={metrics.totalCourses}
            />
          </div>

          <div className="bg-white rounded-3xl p-8 border border-slate-100/60 shadow-sm space-y-6">
            <h3 className="text-base font-bold text-slate-800 flex items-center">
              <span className="w-2.5 h-2.5 bg-slate-800 rounded-full mr-2"></span>
              학점 구성 비율
            </h3>
            <DonutChart
              data={metrics.creditsList}
              centerLabel="COURSES"
              totalValue={metrics.totalCourses}
            />
          </div>
        </div>

        {/* Row 3 Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white rounded-3xl p-8 border border-slate-100/60 shadow-sm space-y-6">
            <h3 className="text-base font-bold text-slate-800 flex items-center">
              <span className="w-2.5 h-2.5 bg-slate-800 rounded-full mr-2"></span>
              요일별 수업 강좌 수
            </h3>
            <HorizontalBarChart
              data={metrics.daysList}
              isCount={true}
            />
          </div>

          <div className="bg-white rounded-3xl p-8 border border-slate-100/60 shadow-sm space-y-6">
            <h3 className="text-base font-bold text-slate-800 flex items-center">
              <span className="w-2.5 h-2.5 bg-slate-800 rounded-full mr-2"></span>
              수업 시간별 강좌 수
            </h3>
            <HorizontalBarChart
              data={metrics.timeSlotsList}
              isCount={true}
            />
          </div>
        </div>

        {/* Row 4: Summary Table */}
        {selectedCollege === "전체" && (
          <div className="bg-white rounded-3xl p-8 border border-slate-100/60 shadow-sm space-y-6">
            <h3 className="text-base font-bold text-slate-800 flex items-center">
              <span className="w-2.5 h-2.5 bg-slate-800 rounded-full mr-2"></span>
              대학(원)별 강좌 분석 요약
            </h3>
            <SummaryTable data={collegeSummary} type="college" />
          </div>
        )}

        {selectedCollege !== "전체" && !selectedDepartment && (
          <div className="bg-white rounded-3xl p-8 border border-slate-100/60 shadow-sm space-y-6">
            <h3 className="text-base font-bold text-slate-800 flex items-center">
              <span className="w-2.5 h-2.5 bg-slate-800 rounded-full mr-2"></span>
              {selectedCollege} 강좌 수 상위 학과
            </h3>
            <SummaryTable data={departmentSummary} type="department" />
          </div>
        )}

        {/* Row 5: Detailed Course Info Table */}
        <div className="bg-white rounded-3xl p-8 border border-slate-100/60 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-800 flex items-center">
              <span className="w-2.5 h-2.5 bg-slate-800 rounded-full mr-2"></span>
              상세 강좌 정보
            </h3>
            <span className="text-[11px] font-semibold text-slate-400">
              총 {totalCourses.toLocaleString()}개 중 {rangeStart}-{rangeEnd}번째 표시
            </span>
          </div>

          {/* Detailed Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-100 shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/70 text-slate-400 text-xs font-bold border-b border-slate-100">
                  <th className="py-4 px-6 w-[20%]">교과목명</th>
                  <th className="py-4 px-4 w-[15%]">이수구분</th>
                  <th className="py-4 px-4 w-[10%]">학점</th>
                  <th className="py-4 px-4 w-[12%]">담당교수</th>
                  <th className="py-4 px-4 w-[25%]">시간표(교시)</th>
                  <th className="py-4 px-4 text-right w-[10%]">수강 / 정원</th>
                  <th className="py-4 px-6 text-right w-[12%]">수강율</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-slate-700 text-xs">
                {currentCourses.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400 font-medium">
                      개설된 강좌 정보가 존재하지 않습니다.
                    </td>
                  </tr>
                ) : (
                  currentCourses.map((row, idx) => {
                    const enrolled = parseInt(row["수강"] || "0", 10);
                    const capacity = parseInt(row["정원"] || "0", 10);
                    const rate = capacity > 0 ? (enrolled / capacity) * 100 : 0;
                    
                    return (
                      <tr key={idx} className="hover:bg-slate-50/30 transition-colors duration-150">
                        <td className="py-4 px-6 font-bold text-slate-800 truncate max-w-[150px]" title={row["교과목명"]}>
                          {row["교과목명"]}
                        </td>
                        <td className="py-4 px-4 text-slate-500 font-semibold">
                          {row["이수구분"]}
                        </td>
                        <td className="py-4 px-4 text-slate-500 font-semibold">
                          {row["학점"] ? `${row["학점"]}학점` : "미지정"}
                        </td>
                        <td className="py-4 px-4 text-slate-600 font-semibold">
                          {row["담당교수"] || "미지정"}
                        </td>
                        <td className="py-4 px-4 text-slate-400 font-medium font-mono truncate max-w-[200px]" title={row["시간표(교시)"] || "시간표 없음"}>
                          {row["시간표(교시)"] || "시간표 없음"}
                        </td>
                        <td className="py-4 px-4 text-right font-semibold text-slate-500 font-mono">
                          {enrolled} / {capacity}
                        </td>
                        <td className="py-4 px-6 text-right font-extrabold text-slate-900 text-sm font-mono">
                          {rate.toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex justify-center items-center space-x-1.5 pt-4 text-xs select-none">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                className={`px-3 py-2 rounded-lg font-bold transition-all duration-150 ${
                  currentPage === 1
                    ? "text-slate-300 cursor-not-allowed"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                }`}
              >
                이전
              </button>

              {paginationRange.map((page, index) => {
                if (page === "...") {
                  return (
                    <span key={`ellipsis-${index}`} className="px-3 py-2 text-slate-400 font-semibold">
                      ...
                    </span>
                  );
                }

                const isSelected = currentPage === page;

                return (
                  <button
                    key={`page-${page}`}
                    onClick={() => setCurrentPage(Number(page))}
                    className={`w-9 h-9 rounded-lg font-extrabold flex items-center justify-center transition-all duration-150 ${
                      isSelected
                        ? "bg-slate-900 text-white shadow-sm"
                        : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                    }`}
                  >
                    {page}
                  </button>
                );
              })}

              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                className={`px-3 py-2 rounded-lg font-bold transition-all duration-150 ${
                  currentPage === totalPages
                    ? "text-slate-300 cursor-not-allowed"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                }`}
              >
                다음
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 🔮 AI Analysis Modal */}
      {showAiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-4 animate-fade-in">
          <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden max-h-[85vh] border border-slate-100">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center space-x-2 text-slate-800">
                <span className="text-purple-500 text-lg">💡</span>
                <span className="font-extrabold text-slate-800 text-base">AI 강의 데이터 종합 분석</span>
              </div>
              <button
                onClick={() => setShowAiModal(false)}
                className="text-slate-400 hover:text-slate-600 transition-colors p-1 rounded-full hover:bg-slate-100"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 min-h-[300px] flex flex-col">
              {aiLoading ? (
                <div className="flex-1 flex flex-col justify-center items-center py-12">
                  {/* Loading Spinner */}
                  <div className="relative w-16 h-16 mb-6">
                    <div className="absolute inset-0 rounded-full border-4 border-slate-100"></div>
                    <div className="absolute inset-0 rounded-full border-4 border-indigo-600 border-t-transparent animate-spin"></div>
                  </div>
                  <h4 className="text-base font-extrabold text-slate-800 mb-2">
                    Gemini 3.1 Flash-Lite 모델이 통계를 분석 중입니다...
                  </h4>
                  <p className="text-xs font-semibold text-slate-400">
                    대시보드 데이터를 종합적으로 해석하여 보고서를 작성하고 있습니다.
                  </p>
                </div>
              ) : aiError ? (
                <div className="flex-1 flex flex-col justify-center items-center py-12 text-center">
                  <span className="text-red-500 text-3xl mb-4">⚠️</span>
                  <h4 className="text-base font-extrabold text-slate-800 mb-2">분석 오류 발생</h4>
                  <p className="text-xs font-semibold text-red-500 max-w-md mb-6">{aiError}</p>
                  <button
                    onClick={handleTriggerAiAnalysis}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl transition-all shadow-sm"
                  >
                    다시 시도
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Metadata Header Banner */}
                  <div className="bg-slate-100/70 rounded-xl p-4 flex flex-col sm:flex-row justify-between text-xs font-bold text-slate-500 border border-slate-200/40 gap-2">
                    <span>분석 대상: {selectedDepartment ? selectedDepartment : selectedCollege === "전체" ? "전체 교과목 대시보드" : `${selectedCollege} 대시보드`}</span>
                    <span>일자: 2026년 6월 8일</span>
                  </div>
                  
                  {/* Markdown Report Content */}
                  <div className="prose prose-slate max-w-none">
                    {renderMarkdown(aiReport)}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex justify-between items-center">
              <div>
                {!aiLoading && !aiError && aiReport && (
                  <button
                    onClick={handleDownloadReport}
                    className="px-4 py-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-extrabold text-xs rounded-xl flex items-center space-x-1.5 transition-all shadow-sm"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                    </svg>
                    <span>보고서 다운로드 (.md)</span>
                  </button>
                )}
              </div>
              <button
                onClick={() => setShowAiModal(false)}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs rounded-xl transition-all shadow-sm"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 📁 Footer Section */}
      <footer className="pt-8 mt-12 border-t border-slate-200/60 text-xs text-slate-400 select-none flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-2">
        {/* Left Side */}
        <div className="flex items-center space-x-2">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 text-slate-400">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
          </svg>
          <span className="font-semibold text-slate-500">Incheon National University Course Dashboard</span>
        </div>

        {/* Right Side */}
        <div className="flex flex-col items-end gap-2 text-right">
          {/* External Links */}
          <div className="flex items-center space-x-4 font-semibold text-slate-500">
            <a href="https://www.inu.ac.kr" target="_blank" rel="noopener noreferrer" className="hover:text-slate-800 hover:underline transition-colors">
              인천대학교 홈페이지
            </a>
            <span className="text-slate-300">&middot;</span>
            <a href="https://portal.inu.ac.kr" target="_blank" rel="noopener noreferrer" className="hover:text-slate-800 hover:underline transition-colors">
              INU 포털
            </a>
            <span className="text-slate-300">&middot;</span>
            <a href="https://cyber.inu.ac.kr" target="_blank" rel="noopener noreferrer" className="hover:text-slate-800 hover:underline transition-colors">
              이러닝
            </a>
          </div>

          {/* Credits */}
          <div className="space-y-0.5 text-[10px] text-slate-400">
            <p>Designed & Developed by <span className="font-semibold text-slate-500">Hyobin Kim</span></p>
            <p>© 2026 Incheon National University.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

// ----------------------------------------------------
// Horizontal Bar Chart Component
// ----------------------------------------------------
interface HorizontalBarChartProps {
  data: ChartItem[];
  isCount: boolean;
}

function HorizontalBarChart({ data, isCount }: HorizontalBarChartProps) {
  const maxVal = useMemo(() => {
    return Math.max(...data.map((d) => d.value), 1);
  }, [data]);

  const ticks = useMemo(() => {
    const tickCount = 5;
    const rawTicks = Array.from({ length: tickCount }, (_, i) => (maxVal / (tickCount - 1)) * i);
    return rawTicks.map((val) => (isCount ? Math.round(val) : Math.round(val * 10) / 10));
  }, [maxVal, isCount]);

  if (data.length === 0) {
    return (
      <div className="h-64 flex justify-center items-center text-slate-400 text-sm font-medium">
        데이터가 없습니다.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {data.map((item, idx) => {
          const percentage = (item.value / maxVal) * 100;
          const isTop = idx === 0;

          return (
            <div key={item.label} className="flex items-center text-xs">
              <div className="w-24 text-right pr-4 text-slate-500 font-semibold truncate">
                {item.label}
              </div>

              <div className="flex-1 h-6 relative bg-slate-50/50 rounded-md overflow-hidden flex items-center">
                <div
                  style={{ width: `${Math.max(percentage, 1)}%` }}
                  className={`h-full rounded-md transition-all duration-700 ease-out ${
                    isTop
                      ? "bg-gradient-to-r from-amber-400 to-amber-500 shadow-sm shadow-amber-100"
                      : "bg-gradient-to-r from-indigo-300 to-indigo-100"
                  }`}
                />
              </div>

              <div className="w-16 pl-3 text-slate-600 font-bold text-left">
                {isCount ? item.value.toLocaleString() : item.value.toFixed(1)}
              </div>
            </div>
          );
        })}
      </div>

      <div className="pt-2 pl-24 flex justify-between text-[10px] font-semibold text-slate-300 relative">
        <div className="absolute top-0 left-24 right-16 h-px bg-slate-100" />
        {ticks.map((tick, index) => {
          const leftPercent = (index / (ticks.length - 1)) * 100;
          return (
            <div
              key={index}
              style={{
                left: `calc(6rem + ${leftPercent}% * (100% - 10rem)/100)`,
              }}
              className="flex flex-col items-center"
            >
              <span className="mt-1">{tick.toLocaleString()}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ----------------------------------------------------
// Donut Chart Component
// ----------------------------------------------------
interface DonutItem {
  label: string;
  count: number;
  percentage: number;
}

interface DonutChartProps {
  data: DonutItem[];
  centerLabel: string;
  totalValue: number;
}

function DonutChart({ data, centerLabel, totalValue }: DonutChartProps) {
  const conicGradientStyle = useMemo(() => {
    let accumulatedPercent = 0;
    const gradientSectors = data.map((item, index) => {
      const start = accumulatedPercent;
      const end = accumulatedPercent + item.percentage;
      accumulatedPercent = end;
      const color = PALETTE[index % PALETTE.length];
      return `${color} ${start.toFixed(2)}% ${end.toFixed(2)}%`;
    });

    if (gradientSectors.length === 0) return "bg-slate-100";
    return `conic-gradient(from 0deg, ${gradientSectors.join(", ")})`;
  }, [data]);

  if (data.length === 0) {
    return (
      <div className="h-64 flex justify-center items-center text-slate-400 text-sm font-medium">
        데이터가 없습니다.
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row items-center justify-around gap-6 py-4">
      <div
        style={{ background: conicGradientStyle }}
        className="w-36 h-36 rounded-full relative flex items-center justify-center flex-shrink-0 shadow-inner"
      >
        <div className="w-26 h-26 rounded-full bg-white flex flex-col items-center justify-center shadow-md">
          <span className="text-[10px] font-bold text-slate-400 tracking-wider">
            {centerLabel}
          </span>
          <span className="text-lg font-extrabold text-slate-800 tracking-tight mt-0.5">
            {totalValue.toLocaleString()}
          </span>
        </div>
      </div>

      <div className="flex-1 space-y-2 max-w-xs w-full">
        {data.map((item, idx) => {
          const color = PALETTE[idx % PALETTE.length];
          return (
            <div key={item.label} className="flex items-center justify-between text-xs">
              <div className="flex items-center space-x-2 truncate">
                <span
                  style={{ backgroundColor: color }}
                  className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                />
                <span className="text-slate-500 font-semibold truncate">
                  {item.label}
                </span>
              </div>
              <span className="text-slate-700 font-extrabold pl-4">
                {item.percentage.toFixed(1)}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ----------------------------------------------------
// Summary Table Component
// ----------------------------------------------------
interface TableItem {
  name: string;
  courseCount: number;
  totalEnrolled: number;
  avgEnrollmentRate: number;
}

interface SummaryTableProps {
  data: TableItem[];
  type: "college" | "department";
}

function SummaryTable({ data, type }: SummaryTableProps) {
  if (data.length === 0) {
    return (
      <div className="text-slate-400 text-sm py-4 text-center">
        데이터가 존재하지 않습니다.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-100 shadow-sm">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-slate-50/70 text-slate-400 text-xs font-bold border-b border-slate-100">
            <th className="py-4 px-6 w-20 text-center">순위</th>
            <th className="py-4 px-4">{type === "college" ? "대학(원)" : "학과(부)"}</th>
            <th className="py-4 px-4 text-right w-36">강좌 수</th>
            <th className="py-4 px-4 text-right w-44">수강인원 합계</th>
            <th className="py-4 px-6 text-right w-40">평균 수강율(%)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50 text-slate-700 text-xs">
          {data.map((item, index) => {
            const isTop3 = index < 3;
            return (
              <tr key={item.name} className="hover:bg-slate-50/30 transition-colors duration-150">
                {/* Index badge */}
                <td className="py-4 px-6 text-center">
                  <span className={`inline-flex items-center justify-center w-5 h-5 rounded-md font-bold text-[10px] ${
                    isTop3 
                      ? "bg-indigo-50 text-indigo-600" 
                      : "bg-slate-100 text-slate-500"
                  }`}>
                    {index + 1}
                  </span>
                </td>
                
                {/* College / Dept Name */}
                <td className="py-4 px-4 font-semibold text-slate-800">
                  {item.name}
                </td>
                
                {/* Course Count */}
                <td className="py-4 px-4 text-right font-medium text-slate-500">
                  {item.courseCount.toLocaleString()}개
                </td>
                
                {/* Total Enrolled */}
                <td className="py-4 px-4 text-right font-medium text-slate-500">
                  {item.totalEnrolled.toLocaleString()}명
                </td>
                
                {/* Avg Enrollment Rate */}
                <td className="py-4 px-6 text-right font-extrabold text-slate-900 text-sm">
                  {item.avgEnrollmentRate.toFixed(1)}%
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ----------------------------------------------------
// Markdown Parser Helpers
// ----------------------------------------------------
function renderMarkdown(text: string) {
  if (!text) return null;

  // Cleanup code block wrapper if present
  let cleanText = text;
  if (cleanText.startsWith("```markdown")) {
    cleanText = cleanText.substring(11);
  } else if (cleanText.startsWith("```")) {
    cleanText = cleanText.substring(3);
  }
  if (cleanText.endsWith("```")) {
    cleanText = cleanText.substring(0, cleanText.length - 3);
  }

  const lines = cleanText.split("\n");
  return lines.map((line, index) => {
    const trimmed = line.trim();

    // Horizontal Rule
    if (trimmed === "---") {
      return <hr key={index} className="my-4 border-slate-200" />;
    }

    // Title / Report Heading
    if (trimmed.startsWith("[분석 보고서]")) {
      return (
        <h3 key={index} className="text-base font-extrabold text-blue-600 mb-4 mt-2">
          {parseBoldText(trimmed)}
        </h3>
      );
    }

    // Headers
    if (trimmed.startsWith("###")) {
      return (
        <h4 key={index} className="text-xs font-extrabold text-slate-800 mt-4 mb-2">
          {parseBoldText(trimmed.replace(/^###\s*/, ""))}
        </h4>
      );
    }
    if (trimmed.startsWith("##")) {
      return (
        <h3 key={index} className="text-sm font-extrabold text-slate-800 mt-5 mb-2 border-b border-slate-100 pb-1">
          {parseBoldText(trimmed.replace(/^##\s*/, ""))}
        </h3>
      );
    }
    if (trimmed.startsWith("#")) {
      return (
        <h2 key={index} className="text-base font-extrabold text-slate-800 mt-6 mb-3">
          {parseBoldText(trimmed.replace(/^#\s*/, ""))}
        </h2>
      );
    }

    // Bullet List Items
    if (trimmed.startsWith("-") || trimmed.startsWith("*")) {
      const content = trimmed.replace(/^[-*]\s*/, "");
      return (
        <li key={index} className="ml-4 list-disc text-xs text-slate-600 font-medium leading-relaxed mb-1.5">
          {parseBoldText(content)}
        </li>
      );
    }

    // Empty Line
    if (trimmed === "") {
      return <div key={index} className="h-2" />;
    }

    // Paragraph
    return (
      <p key={index} className="text-xs text-slate-600 font-medium leading-relaxed mb-2">
        {parseBoldText(trimmed)}
      </p>
    );
  });
}

function parseBoldText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-extrabold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}
