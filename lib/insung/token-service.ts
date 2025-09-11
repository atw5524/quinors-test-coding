import { getLatestActiveToken, logTokenAction } from "@/lib/mongodb"

/**
 * 인성데이터 API 요청에 사용할 토큰을 가져오는 함수
 * @returns 토큰 문자열 또는 null
 */
export async function getInsungToken(): Promise<string | null> {
  try {
    // MongoDB에서 최신 활성 토큰 가져오기
    const tokenDoc = await getLatestActiveToken()

    if (!tokenDoc) {
      console.warn("No active token found in database")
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
    console.error("Error getting Insung token:", error)
    return null
  }
}

/**
 * 인성데이터 API 요청 헤더에 토큰을 추가하는 함수
 * @param headers 기존 헤더 객체
 * @returns 토큰이 추가된 헤더 객체
 */
export async function addTokenToHeaders(headers: HeadersInit = {}): Promise<HeadersInit> {
  const token = await getInsungToken()

  if (!token) {
    console.warn("No token available for API request")
    return headers
  }

  return {
    ...headers,
    Authorization: `Bearer ${token}`,
  }
}
