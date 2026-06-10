import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET() {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim().replace(/\/rest\/v1\/?$/, "");
    // Server-side only key, safe to use here
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();
    
    const supabase = createClient(supabaseUrl, supabaseKey);

    let allData: any[] = [];
    let offset = 0;
    const limit = 1000;
    let hasMore = true;

    while (hasMore) {
      const { data, error } = await supabase
        .from("timetable")
        .select(`"대학(원)", "학과(부)", "이수구분", "정원", "수강", "원어강의", "수업방법", "학점", "시간표(시간)", "시간표(교시)", "교과목명", "담당교수"`)
        .range(offset, offset + limit - 1);

      if (error) {
        console.error("Supabase API query error:", error);
        throw error;
      }
      
      if (!data || data.length === 0) {
        hasMore = false;
        break;
      }

      allData = [...allData, ...data];
      if (data.length < limit) {
        hasMore = false;
      } else {
        offset += limit;
      }
    }

    return NextResponse.json(allData);
  } catch (err: any) {
    console.error("Error in /api/timetable route:", err);
    return NextResponse.json({ error: err.message || String(err) }, { status: 500 });
  }
}
