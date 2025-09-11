// lib/insung/auth.ts

// 토큰 캐시 및 만료 시간 관리를 위한 변수
let cachedToken: string | null = null
let tokenExpiry = 0
const TOKEN_VALIDITY_PERIOD = 3600 * 1000 // 1시간 (밀리초)

/**
 * 인성데이터 API 토큰을 가져오는 함수
 * @param forceRefresh 강제로 토큰을 새로 발급할지 여부
 * @returns 토큰
 */
export async function getToken(forceRefresh = false): Promise<string> {
  try {
    // 캐시된 토큰이 있고 유효하고 강제 갱신이 아니면 그대로 사용
    if (cachedToken && tokenExpiry > Date.now() && !forceRefresh) {
      console.log("Using cached token")
      return cachedToken
    }

    console.log("Requesting new token from server")

    // 서버 측 프록시 API 호출
    const response = await fetch("/api/proxy/insung-token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(forceRefresh ? { "x-force-refresh": "true" } : {}),
        // 캐시 방지 헤더 추가
        "Cache-Control": "no-cache, no-store, must-revalidate",
        Pragma: "no-cache",
        Expires: "0",
      },
      // 타임아웃 설정
      signal: AbortSignal.timeout(15000), // 15초 타임아웃으로 증가
    })

    if (!response.ok) {
      throw new Error(`Token request failed with status: ${response.status}`)
    }

    // 응답 텍스트 가져오기
    const responseText = await response.text()
    console.log("Raw token response from auth.ts:", responseText)

    // 응답이 비어있는지 확인
    if (!responseText || responseText.trim() === "") {
      throw new Error("Empty response from token API")
    }

    // 응답 형식 확인
    const contentType = response.headers.get("content-type") || ""

    // XML 응답인 경우
    if (contentType.includes("xml") || contentType.includes("text/xml") || responseText.trim().startsWith("<?xml")) {
      console.log("Received XML response:", responseText)

      // XML에서 토큰 추출 (정규식 사용)
      const tokenMatch =
        responseText.match(/<token>(?:\s*<!\[CDATA\[)?\s*(.*?)\s*(?:\]\]>)?\s*<\/token>/) ||
        responseText.match(/<token>(.*?)<\/token>/)

      if (tokenMatch && tokenMatch[1]) {
        const token = tokenMatch[1].trim()
        console.log("Extracted token from XML:", token)

        // 토큰 캐시 및 만료 시간 설정
        cachedToken = token
        tokenExpiry = Date.now() + TOKEN_VALIDITY_PERIOD

        return token
      }

      throw new Error("Failed to extract token from XML response")
    }

    // JSON 파싱 시도
    try {
      const data = JSON.parse(responseText)

      if (!data.token) {
        console.error("Token not found in response:", data)
        throw new Error("Token not found in response")
      }

      // 토큰 캐시 및 만료 시간 설정
      cachedToken = data.token
      tokenExpiry = Date.now() + TOKEN_VALIDITY_PERIOD
      console.log("New token obtained:", cachedToken)

      return data.token
    } catch (jsonError) {
      console.error("Error parsing JSON response:", jsonError)

      // 정규식으로 토큰 추출 시도 (JSON 파싱 실패 시)
      const tokenMatch = responseText.match(/["']token["']\s*:\s*["']([^"']+)["']/)
      if (tokenMatch && tokenMatch[1]) {
        const token = tokenMatch[1].trim()
        console.log("Extracted token using regex from response:", token)

        // 토큰 캐시 및 만료 시간 설정
        cachedToken = token
        tokenExpiry = Date.now() + TOKEN_VALIDITY_PERIOD

        return token
      }

      throw new Error(`Failed to parse token response: ${responseText}`)
    }
  } catch (error) {
    console.error("Error getting token:", error)
    // 토큰 캐시 무효화
    invalidateTokenCache()
    throw error
  }
}

/**
 * 토큰 캐시를 무효화하는 함수
 */
export function invalidateTokenCache(): void {
  cachedToken = null
  tokenExpiry = 0
  console.log("Token cache invalidated")
}
