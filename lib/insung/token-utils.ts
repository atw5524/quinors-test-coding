import { getLatestActiveToken, logTokenAction } from "@/lib/mongodb"

/**
 * MongoDB에서 최신 토큰을 가져오는 함수
 * @returns 토큰 문자열 또는 null
 */
export async function getStoredToken(): Promise<string | null> {
  try {
    // MongoDB에서 최신 활성 토큰 가져오기
    const tokenDoc = await getLatestActiveToken()

    if (!tokenDoc) {
      console.warn("No active token found in database")
      return null
    }

    // 현재 시간과 만료 시간 비교
    const now = Date.now()
    if (tokenDoc.expiryTime < now) {
      console.warn("Token has expired")
      return null
    }

    // 토큰 사용 로그 기록
    await logTokenAction({
      tokenId: tokenDoc._id.toString(),
      action: "used",
      performedBy: "system",
      details: { purpose: "API request" },
    })

    return tokenDoc.token
  } catch (error) {
    console.error("Error getting stored token:", error)
    return null
  }
}

/**
 * 토큰 캐시를 무효화하는 함수 (기존 코드와의 호환성을 위해 유지)
 */
export function invalidateTokenCache(): void {
  console.log("Token cache invalidation requested (no-op in DB-based implementation)")
  // DB 기반 구현에서는 실제로 아무 작업도 수행하지 않음
}

/**
 * 토큰을 가져오는 함수 (기존 코드와의 호환성을 위해 유지)
 * @param forceRefresh 강제 갱신 여부
 * @returns 토큰 문자열
 */
export async function getToken(forceRefresh = false): Promise<string> {
  const token = await getStoredToken()

  if (!token) {
    throw new Error("유효한 토큰이 없습니다. 관리자에게 문의하세요.")
  }

  return token
}
