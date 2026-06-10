"use client";

import React, { useState } from "react";
import { COLLEGES_MENU, College } from "@/lib/menu";

interface SidebarProps {
  onSelectDepartment?: (college: string, department: string | null) => void;
}

export default function Sidebar({ onSelectDepartment }: SidebarProps) {
  const [expandedColleges, setExpandedColleges] = useState<Record<string, boolean>>({
    // By default, expand nothing or some default
  });
  const [selectedCollege, setSelectedCollege] = useState<string | null>(null);
  const [selectedDepartment, setSelectedDepartment] = useState<string | null>(null);

  const toggleCollege = (collegeName: string) => {
    setExpandedColleges((prev) => ({
      ...prev,
      [collegeName]: !prev[collegeName],
    }));
  };

  const handleSelectCollege = (collegeName: string) => {
    setSelectedCollege(collegeName);
    setSelectedDepartment(null);
    if (onSelectDepartment) {
      onSelectDepartment(collegeName, null);
    }
  };

  const handleSelectDepartment = (collegeName: string, deptName: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent toggling the college
    setSelectedCollege(collegeName);
    setSelectedDepartment(deptName);
    if (onSelectDepartment) {
      onSelectDepartment(collegeName, deptName);
    }
  };

  const handleSelectAll = () => {
    setSelectedCollege("전체");
    setSelectedDepartment(null);
    if (onSelectDepartment) {
      onSelectDepartment("전체", null);
    }
  };

  return (
    <aside className="w-80 h-screen bg-slate-50/50 border-r border-slate-100 flex flex-col flex-shrink-0 font-sans select-none">
      {/* Header Info */}
      <div className="p-8 pb-6">
        <h1 className="text-xl font-bold tracking-tight text-slate-800 leading-tight">
          Incheon National<br />University
        </h1>
        <p className="text-xs font-semibold text-slate-400 mt-1.5 uppercase tracking-wider">
          2026-1 Course Dashboard
        </p>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 overflow-y-auto px-4 pb-8 space-y-1 scrollbar-thin scrollbar-thumb-slate-200">
        {/* Overall Dashboard Option */}
        <button
          onClick={handleSelectAll}
          className={`w-full text-left px-4 py-3.5 rounded-xl text-sm font-semibold transition-all duration-200 flex items-center justify-between ${
            selectedCollege === "전체"
              ? "bg-indigo-50/70 text-indigo-600 shadow-sm shadow-indigo-100/30"
              : "text-slate-600 hover:bg-slate-100/60 hover:text-slate-900"
          }`}
        >
          <span>전체 대시보드</span>
        </button>

        {/* Colleges Accordion List */}
        {COLLEGES_MENU.map((college) => {
          const isExpanded = !!expandedColleges[college.name];
          const isSelected = selectedCollege === college.name;

          return (
            <div key={college.name} className="flex flex-col">
              {/* College Header */}
              <button
                onClick={() => {
                  toggleCollege(college.name);
                  handleSelectCollege(college.name);
                }}
                className={`w-full text-left px-4 py-3.5 rounded-xl text-sm font-semibold transition-all duration-200 flex items-center justify-between ${
                  isSelected
                    ? "bg-indigo-50/70 text-indigo-600 shadow-sm shadow-indigo-100/30"
                    : "text-slate-600 hover:bg-slate-100/60 hover:text-slate-900"
                }`}
              >
                <span className="truncate">{college.name}</span>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                  stroke="currentColor"
                  className={`w-4 h-4 text-slate-400 transition-transform duration-300 ${
                    isExpanded ? "transform rotate-180 text-indigo-500" : ""
                  }`}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                </svg>
              </button>

              {/* College Departments (Accordion Content) */}
              <div
                className={`overflow-hidden transition-all duration-300 ease-in-out ${
                  isExpanded ? "max-h-[500px] opacity-100 mt-1 mb-2" : "max-h-0 opacity-0"
                }`}
              >
                <div className="pl-6 pr-2 py-1 space-y-1 border-l-2 border-slate-100/80 ml-6">
                  {college.departments.map((dept) => {
                    const isDeptSelected = selectedDepartment === dept;
                    return (
                      <button
                        key={dept}
                        onClick={(e) => handleSelectDepartment(college.name, dept, e)}
                        className={`w-full text-left px-3 py-2 rounded-lg text-[13px] font-medium transition-all duration-150 flex items-center ${
                          isDeptSelected
                            ? "text-indigo-600 bg-indigo-50/40 font-semibold"
                            : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full mr-2.5 transition-all duration-200 ${
                          isDeptSelected ? "bg-indigo-500 scale-110" : "bg-slate-300"
                        }`} />
                        <span className="truncate">{dept}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
