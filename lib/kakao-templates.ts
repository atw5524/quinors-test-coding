// 템플릿 타입 정의
export type TemplateType =
  | "LEAVE_REQUEST_ADMIN"
  | "LEAVE_REQUEST_USER"
  | "HALF_DAY_REQUEST_ADMIN"
  | "HALF_DAY_REQUEST_USER"
  | "HALF_DAY_APPROVAL_USER"
  | "HALF_DAY_REJECTION_USER"
  | "LEAVE_APPROVAL_USER"
  | "LEAVE_REJECTION_USER"
  | "LEAVE_REQUEST_APPROVED" // 추가
  | "LEAVE_REQUEST_REJECTED" // 추가

// 템플릿 코드 매핑
const TEMPLATE_CODES: Partial<Record<TemplateType, string>> = {
  LEAVE_REQUEST_ADMIN: process.env.KAKAO_TEMPLATE_LEAVE_REQUEST_ADMIN || "",
  LEAVE_REQUEST_USER: process.env.KAKAO_TEMPLATE_LEAVE_REQUEST_USER || "",
  HALF_DAY_REQUEST_ADMIN: "025020000741", // 반차 신청 접수 (관리자용)
  HALF_DAY_REQUEST_USER: process.env.KAKAO_TEMPLATE_HALF_DAY_REQUEST_USER || "",
  HALF_DAY_APPROVAL_USER: "025020000719", // 반차 승인 완료 (사용자용)
  HALF_DAY_REJECTION_USER: process.env.KAKAO_TEMPLATE_HALF_DAY_REJECTION_USER || "",
  LEAVE_APPROVAL_USER: process.env.KAKAO_TEMPLATE_LEAVE_APPROVAL_USER || "",
  LEAVE_REJECTION_USER: process.env.KAKAO_TEMPLATE_LEAVE_REJECTION_USER || "",
}

// 템플릿 코드 가져오기 함수
export function getTemplateCode(type: TemplateType): string {
  const code = TEMPLATE_CODES[type]
  if (!code) {
    console.warn(`Template code not found for type: ${type}`)
    return ""
  }
  return code
}

// 템플릿 코드 유효성 검사
export function validateTemplateCode(code: string): boolean {
  return code.length > 0 && /^\d+$/.test(code)
}

// 환경 변수 검증
export function validateTemplateEnvironment(): void {
  const missingTemplates: string[] = []

  Object.entries(TEMPLATE_CODES).forEach(([type, code]) => {
    if (!code) {
      missingTemplates.push(`KAKAO_TEMPLATE_${type}`)
    }
  })

  if (missingTemplates.length > 0) {
    console.warn("Missing template codes in environment variables:", missingTemplates)
  }
}

// 초기화 시 환경 변수 검증
validateTemplateEnvironment()

