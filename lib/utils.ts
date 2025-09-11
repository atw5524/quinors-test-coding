import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * 날짜 값을 YYYY-MM-DD 형식의 문자열로 변환합니다.
 * @param date 변환할 날짜 (Date 객체, 문자열, 또는 기타 날짜 형식)
 * @returns YYYY-MM-DD 형식의 문자열
 */
export function formatDateToYYYYMMDD(date: Date | string | unknown): string {
  if (!date) return ""

  try {
    const dateObj = date instanceof Date ? date : new Date(date as string)

    // 날짜를 YYYY-MM-DD 형식으로 변환 (시간대 오프셋 고려)
    const year = dateObj.getFullYear()
    const month = String(dateObj.getMonth() + 1).padStart(2, "0")
    const day = String(dateObj.getDate()).padStart(2, "0")

    return `${year}-${month}-${day}`
  } catch (error) {
    console.error("날짜 변환 오류:", error)
    return ""
  }
}

/**
 * MongoDB 문서에서 안전하게 타입 필드를 추출합니다.
 * @param doc MongoDB 문서
 * @returns 문자열 배열
 */
export function extractTypesFromDocument(doc: any): string[] {
  if (doc.types && Array.isArray(doc.types) && doc.types.length > 0) {
    return [...doc.types]
  }

  if (doc.type && typeof doc.type === "string") {
    return [doc.type]
  }

  return []
}
