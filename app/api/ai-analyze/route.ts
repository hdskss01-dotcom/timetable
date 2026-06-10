import { NextResponse } from "next/server";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText } from "ai";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { targetName, metrics } = body;

    if (!targetName || !metrics) {
      return NextResponse.json({ error: "Missing targetName or metrics in request body" }, { status: 400 });
    }

    const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "GOOGLE_GENERATIVE_AI_API_KEY not configured" }, { status: 500 });
    }

    const google = createGoogleGenerativeAI({
      apiKey: apiKey,
    });

    // We format the statistical metrics into a readable string for the model
    const classMethodsStr = metrics.classMethodsList
      ? metrics.classMethodsList.map((m: any) => `- ${m.label}: ${m.count}개 (${m.percentage.toFixed(1)}%)`).join("\n")
      : "";
    const creditsStr = metrics.creditsList
      ? metrics.creditsList.map((m: any) => `- ${m.label}: ${m.count}개 (${m.percentage.toFixed(1)}%)`).join("\n")
      : "";
    const courseCountByDivisionStr = metrics.courseCountByDivision
      ? metrics.courseCountByDivision.map((m: any) => `- ${m.label}: ${m.value}개`).join("\n")
      : "";
    const avgStudentsByDivisionStr = metrics.avgStudentsByDivision
      ? metrics.avgStudentsByDivision.map((m: any) => `- ${m.label}: 평균 ${m.value}명`).join("\n")
      : "";
    const daysStr = metrics.daysList
      ? metrics.daysList.map((m: any) => `- ${m.label}요일: ${m.value}개 강좌`).join("\n")
      : "";
    const timeSlotsStr = metrics.timeSlotsList
      ? metrics.timeSlotsList.map((m: any) => `- ${m.label}: ${m.value}개 강좌`).join("\n")
      : "";

    const prompt = `당신은 대학 교육과정 및 강좌 운영 분석 전문가입니다. 다음 제공되는 대시보드 통계 데이터를 바탕으로 **2026학년도 1학기 인천대학교 교육과정 및 강좌 운영 현황 분석 보고서**를 작성해 주세요.

분석 대상: ${targetName}
일자: 2026년 6월 8일 (오늘 날짜)

통계 데이터 요약:
1. 기본 규모
- 총 개설 강좌 수: ${metrics.totalCourses.toLocaleString()}개
- 총 수강인원: ${metrics.totalEnrolled.toLocaleString()}명
- 평균 수강율 (정원 대비 수강 인원 비율): ${metrics.averageEnrollmentRate.toFixed(1)}%
- 원어(영어) 강의 비율: ${metrics.foreignLectureRatio.toFixed(1)}%

2. 이수구분별 강좌 수 분포
${courseCountByDivisionStr}

3. 이수구분별 평균 수강인원
${avgStudentsByDivisionStr}

4. 수업방법 유형 분포
${classMethodsStr}

5. 학점 구성 비율
${creditsStr}

6. 요일별 수업 강좌 수
${daysStr}

7. 수업 시간별 강좌 수
${timeSlotsStr}

위 데이터를 기반으로 전문적이고 깊이 있는 분석 보고서를 작성해 주세요. 아래 예시 포맷과 구조를 엄격히 준수하여 마크다운(Markdown) 형식으로 작성해 주시기 바랍니다.

[보고서 작성 규칙]
1. 출력 형식: 마크다운(Markdown) 텍스트 자체로만 리턴해 주세요. 백틱 세 개로 감싼 코드 블록(\`\`\`markdown ... \`\`\`)을 사용하지 말고, 원시 마크다운 문자열로 리턴하십시오.
2. 어조: 정중하고 격식 있는 신뢰도 높은 전문가적 보고서체(~습니다, ~입니다).
3. 구성 항목:
   - 제목: [분석 보고서] 2026학년도 1학기 인천대학교 교육과정 및 강좌 운영 현황 분석 (선택된 분석 대상에 맞게 타이틀을 상세히 구성할 수 있습니다)
   - 메타 데이터: 작성일자, 분석대상, 분석자 표시
   - "---" 구분선
   - 1. 데이터 요약 (강좌 규모, 수강인원, 수강율, 원어강의 등 핵심 요약)
   - "---" 구분선
   - 2. 주요 특징 및 트렌드 분석 (이수구분 및 학점 구성 특성, 요일/시간대 배치 특성 등 입체적 해석 포함)

실제 데이터의 값(예: 총 ${metrics.totalCourses}개 강좌, 평균 수강율 ${metrics.averageEnrollmentRate.toFixed(1)}% 등)이 보고서 텍스트 곳곳에 정확하게 볼드(**) 처리되어 포함되도록 하십시오.`;

    const { text } = await generateText({
      model: google("gemini-2.5-flash"),
      prompt: prompt,
    });

    return NextResponse.json({ report: text });
  } catch (err: any) {
    console.error("Error in /api/ai-analyze route:", err);
    return NextResponse.json({ error: err.message || String(err) }, { status: 500 });
  }
}
