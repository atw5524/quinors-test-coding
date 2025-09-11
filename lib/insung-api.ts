// lib/insung-api.ts

// 🎯 토큰 캐시 관리 (강화됨)
let cachedToken: string | null = null
let tokenExpireTime: number = 0
const TOKEN_CACHE_DURATION = 40 * 60 * 1000 // 40분으로 단축 (더 안전)

// 🎯 글로벌 토큰 락 시스템 강화
let isTokenRefreshing = false
let tokenRefreshPromise: Promise<string> | null = null
const pendingRequests: Array<(token: string) => void> = []

// 🎯 토큰 발급 실패 카운터 추가
let tokenFailureCount = 0
const MAX_TOKEN_FAILURES = 3

// 🎯 대량접수 전용 순차 처리 큐
let isProcessingBulkOrder = false
const bulkOrderQueue: Array<() => Promise<any>> = []

// 🎯 안전한 null/undefined 체크 함수
function safeGet(obj: any, path: string, defaultValue: any = null): any {
  try {
    const keys = path.split('.')
    let current = obj
    
    for (const key of keys) {
      if (current === null || current === undefined) {
        return defaultValue
      }
      current = current[key]
    }
    
    return current === undefined ? defaultValue : current
  } catch (error) {
    return defaultValue
  }
}

// 🎯 완전히 안전한 응답 데이터 검사 함수
function safeCheckResponse(data: any): { isValid: boolean; hasError: boolean; errorCode?: string } {
  try {
    console.log('🔍 응답 검사 시작:', JSON.stringify(data, null, 2))
    
    // null 또는 undefined 체크
    if (data === null || data === undefined) {
      console.log('🔍 응답 검사: NULL_RESPONSE')
      return { isValid: true, hasError: false } // null도 유효한 응답으로 처리
    }

    // 배열 형태 응답 검사
    if (Array.isArray(data)) {
      console.log('🔍 응답 검사: 배열 형태, 길이:', data.length)
      
      if (data.length === 0) {
        console.log('🔍 응답 검사: 빈 배열 - 유효한 응답')
        return { isValid: true, hasError: false }
      }
      
      // 각 배열 항목을 안전하게 검사
      for (let i = 0; i < data.length; i++) {
        const item = data[i]
        console.log(`🔍 응답 검사: 배열 항목 ${i}:`, item)
        
        if (item === null || item === undefined) {
          console.log(`🔍 응답 검사: 배열 항목 ${i}이 null/undefined - 건너뛰기`)
          continue
        }
        
        // 1001 에러 체크 (안전한 방식)
        const code = safeGet(item, 'code')
        if (code === "1001" || code === 1001) {
          console.log('🔍 응답 검사: 1001 OAUTH 에러 감지')
          return { isValid: false, hasError: true, errorCode: '1001' }
        }
      }
      
      console.log('🔍 응답 검사: 배열 응답 유효')
      return { isValid: true, hasError: false }
    }
    
    // 객체 형태 응답 검사
    if (typeof data === 'object' && data !== null) {
      console.log('🔍 응답 검사: 객체 형태')
      
      // 1001 에러 체크 (안전한 방식)
      const code = safeGet(data, 'code')
      if (code === "1001" || code === 1001) {
        console.log('🔍 응답 검사: 1001 OAUTH 에러 감지 (객체)')
        return { isValid: false, hasError: true, errorCode: '1001' }
      }
      
      console.log('🔍 응답 검사: 객체 응답 유효')
      return { isValid: true, hasError: false }
    }
    
    // 문자열이나 숫자 등의 원시 타입
    console.log('🔍 응답 검사: 원시 타입 응답:', typeof data, data)
    return { isValid: true, hasError: false }
    
  } catch (error) {
    console.error('🔍 응답 데이터 검사 중 오류:', error)
    // 검사 중 오류가 발생해도 유효한 응답으로 처리
    return { isValid: true, hasError: false }
  }
}

// 🎯 토큰 요청 대기열 관리
function waitForToken(): Promise<string> {
  return new Promise((resolve) => {
    if (cachedToken && isTokenValid()) {
      resolve(cachedToken)
      return
    }
    
    pendingRequests.push(resolve)
  })
}

// 🎯 토큰 요청 완료 처리
function resolveAllPendingRequests(token: string) {
  while (pendingRequests.length > 0) {
    const resolve = pendingRequests.shift()
    if (resolve) resolve(token)
  }
}

// 🎯 토큰 유효성 검사 함수 (강화됨)
function isTokenValid(): boolean {
  const now = Date.now()
  // 만료 5분 전에 미리 갱신하도록 수정
  const bufferTime = 5 * 60 * 1000 // 5분
  const isValid = Boolean(cachedToken && now < (tokenExpireTime - bufferTime))
  console.log(`[토큰 유효성] ${isValid ? '유효' : '만료/만료임박'} (남은 시간: ${Math.max(0, tokenExpireTime - now)}ms)`)
  return isValid
}

// 🎯 토큰 유효성 검증 함수 (개선됨)
export async function validateToken(token: string): Promise<boolean> {
  try {
    if (!token) return false
    
    const baseUrl = typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"
    
    // 더 간단한 검증 API 호출
    const formData = new FormData()
    formData.append("m_code", process.env.NEXT_PUBLIC_INSUNG_M_CODE || "1119")
    formData.append("cc_code", process.env.NEXT_PUBLIC_INSUNG_CC_CODE || "2076")
    formData.append("token", token)
    formData.append("type", "json")
    formData.append("user_id", "validation_test")
    formData.append("limit", "1")
    formData.append("timestamp", Date.now().toString())
    
    const response = await fetch(`${baseUrl}/api/Insung/order-list`, {
      method: "POST",
      body: formData,
      cache: "no-store",
      headers: {
        "Cache-Control": "no-cache, no-store, must-revalidate",
        "Pragma": "no-cache",
        "Expires": "0"
      }
    })
    
    if (!response.ok) return false
    
    let data
    try {
      data = await response.json()
    } catch (parseError) {
      console.error('🔍 토큰 검증 JSON 파싱 오류:', parseError)
      return false
    }
    
    console.log('🔍 토큰 검증 응답:', data)
    
    // 안전한 응답 검사
    const checkResult = safeCheckResponse(data)
    if (!checkResult.isValid && checkResult.errorCode === '1001') {
      console.log('🔍 토큰 검증: 1001 에러 감지 - 토큰 무효')
      return false
    }
    
    console.log('🔍 토큰 검증: 유효한 토큰')
    return true
    
  } catch (error) {
    console.error('🔍 토큰 검증 오류:', error)
    return false
  }
}

// 🎯 토큰 캐시 초기화 함수 (강화됨)
export function clearTokenCache() {
  cachedToken = null
  tokenExpireTime = 0
  isTokenRefreshing = false
  tokenRefreshPromise = null
  tokenFailureCount = 0
  console.log('[토큰 캐시] 완전 초기화됨 + 락 해제')
}

// 🎯 MongoDB에서 토큰 조회 (무조건 우선)
async function getStoredTokenFromServer(): Promise<string | null> {
  try {
    const baseUrl = typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

    console.log('[MongoDB 토큰 조회] 서버에서 저장된 토큰 조회 중...')
    
    const response = await fetch(`${baseUrl}/api/Insung/token`, {
      method: "GET",
      headers: {
        "Cache-Control": "no-cache, no-store, must-revalidate",
        "Pragma": "no-cache",
        "Expires": "0"
      }
    })

    if (!response.ok) {
      console.log('[MongoDB 토큰 조회] 서버 응답 오류:', response.status)
      return null
    }

    let data
    try {
      data = await response.json()
    } catch (parseError) {
      console.error('[MongoDB 토큰 조회] JSON 파싱 오류:', parseError)
      return null
    }
    
    console.log('[MongoDB 토큰 조회] 서버 응답:', data)
    
    // 안전한 토큰 추출
    let token = null
    try {
      if (Array.isArray(data) && data.length > 0) {
        const firstItem = data[0]
        if (firstItem && typeof firstItem === 'object') {
          token = safeGet(firstItem, 'token')
        }
      } else if (data && typeof data === 'object') {
        token = safeGet(data, 'token')
      }
    } catch (extractError) {
      console.error('[MongoDB 토큰 조회] 토큰 추출 오류:', extractError)
      return null
    }
    
    if (token) {
      console.log('[MongoDB 토큰 조회] ✅ MongoDB에서 토큰 발견')
      return token
    } else {
      console.log('[MongoDB 토큰 조회] ❌ MongoDB에 토큰 없음')
      return null
    }
    
  } catch (error) {
    console.error('[MongoDB 토큰 조회] 오류:', error)
    return null
  }
}

// 🎯 강화된 토큰 가져오기 함수 (MongoDB 무조건 우선)
export async function getInsungToken(forceRefresh = false): Promise<string> {
  try {
    // 🎯 1. 토큰 실패 횟수 체크
    if (tokenFailureCount >= MAX_TOKEN_FAILURES) {
      console.log('[토큰 발급] 🚫 최대 실패 횟수 초과 - 캐시 완전 초기화')
      clearTokenCache()
      // 잠시 대기 후 재시도
      await new Promise(resolve => setTimeout(resolve, 2000))
    }

    // 🎯 2. 강제 새로고침이 아니면 무조건 MongoDB에서 먼저 확인
    if (!forceRefresh) {
      console.log('[토큰 조회] 🎯 MongoDB에서 토큰 우선 조회')
      const mongoToken = await getStoredTokenFromServer()
      
      if (mongoToken) {
        console.log('[토큰 조회] 📦 MongoDB 토큰 유효성 검증 중...')
        const isValid = await validateToken(mongoToken)
        
        if (isValid) {
          console.log('[토큰 조회] ✅ MongoDB 토큰 유효 - 사용')
          // 메모리 캐시에도 저장
          cachedToken = mongoToken
          tokenExpireTime = Date.now() + TOKEN_CACHE_DURATION
          return mongoToken
        } else {
          console.log('[토큰 조회] ❌ MongoDB 토큰 무효 - 새로 발급')
        }
      } else {
        console.log('[토큰 조회] ❌ MongoDB에 토큰 없음 - 새로 발급')
      }
    } else {
      console.log('[토큰 조회] 🔄 강제 새로고침 요청 - 새로 발급')
    }

    // 🎯 3. 이미 토큰 갱신 중이면 대기
    if (isTokenRefreshing && tokenRefreshPromise) {
      console.log('[토큰 대기] 다른 요청이 토큰 갱신 중... 대기')
      return await tokenRefreshPromise
    }

    // 🎯 4. 토큰 갱신 시작
    isTokenRefreshing = true
    console.log('[토큰 발급] 🔒 토큰 락 설정 후 새 토큰 요청 시작')

    // 🎯 5. 토큰 갱신 Promise 생성
    tokenRefreshPromise = performTokenRefresh()
    
    const newToken = await tokenRefreshPromise
    
    // 🎯 6. 토큰 검증
    const isValid = await validateToken(newToken)
    if (!isValid) {
      tokenFailureCount++
      throw new Error('발급받은 토큰이 유효하지 않습니다')
    }
    
    // 🎯 7. 성공 시 실패 카운터 리셋
    tokenFailureCount = 0
    
    // 🎯 8. 대기 중인 모든 요청에 토큰 전달
    resolveAllPendingRequests(newToken)
    
    // 🎯 9. 락 해제
    isTokenRefreshing = false
    tokenRefreshPromise = null
    
    console.log('[토큰 발급] 🔓 토큰 락 해제 완료')
    return newToken

  } catch (error) {
    console.error("토큰 발급 오류:", error)
    tokenFailureCount++
    // 🎯 에러 발생 시 캐시 및 락 초기화
    isTokenRefreshing = false
    tokenRefreshPromise = null
    
    if (tokenFailureCount >= MAX_TOKEN_FAILURES) {
      clearTokenCache()
    }
    
    throw error
  }
}

// 🎯 실제 토큰 갱신 로직 (개선됨)
async function performTokenRefresh(): Promise<string> {
  const baseUrl = typeof window !== "undefined"
    ? window.location.origin
    : process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

  console.log("토큰 요청 정보:", {
    url: `${baseUrl}/api/Insung/token`,
    method: "POST",
    timestamp: new Date().toISOString(),
    attempt: tokenFailureCount + 1
  })

  // 🎯 더 강력한 캐시 방지 헤더
  const params = new URLSearchParams()
  params.append("timestamp", Date.now().toString())
  params.append("nonce", Math.random().toString(36).substring(2, 15))

  const response = await fetch(`${baseUrl}/api/Insung/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "Cache-Control": "no-cache, no-store, must-revalidate, max-age=0",
      "Pragma": "no-cache",
      "Expires": "0",
      "X-Requested-With": "XMLHttpRequest"
    },
    body: params,
    cache: "no-store",
  })

  console.log("토큰 API 응답 상태:", response.status, response.statusText)

  if (!response.ok) {
    const errorText = await response.text()
    console.error(`토큰 API 오류 (${response.status}):`, errorText)
    throw new Error(`토큰 발급 실패: ${response.status} - ${errorText}`)
  }

  let data
  try {
    data = await response.json()
  } catch (parseError) {
    console.error('토큰 API JSON 파싱 오류:', parseError)
    throw new Error('토큰 API 응답 파싱 오류')
  }
  
  console.log("토큰 API 응답:", data)

  // 안전한 토큰 추출
  let newToken: string | null = null
  try {
    if (Array.isArray(data) && data.length > 0) {
      const firstItem = data[0]
      if (firstItem && typeof firstItem === 'object') {
        newToken = safeGet(firstItem, 'token')
      }
    } else if (data && typeof data === 'object') {
      newToken = safeGet(data, 'token')
    }
  } catch (extractError) {
    console.error('토큰 추출 오류:', extractError)
    throw new Error('토큰 추출 실패')
  }

  if (!newToken) {
    console.error("토큰을 찾을 수 없습니다:", data)
    throw new Error("토큰을 찾을 수 없습니다")
  }

  // 🎯 토큰 캐싱 (더 안전한 만료 시간)
  cachedToken = newToken
  tokenExpireTime = Date.now() + TOKEN_CACHE_DURATION
  
  console.log(`[토큰 캐싱] 새 토큰 저장 및 MongoDB 저장 완료 (만료: ${new Date(tokenExpireTime).toLocaleTimeString()})`)
  
  return newToken
}

// 🎯 강화된 통합 API 호출 함수 (토큰 관리 개선)
export async function callInsungOrderApi(
  endpoint: 'order-list' | 'order-detail',
  params: Record<string, string>,
  retryCount = 0
): Promise<any> {
  const maxRetries = 5
  const baseRetryDelay = 2000 // 2초로 증가

  try {
    console.log(`[${endpoint} API] 🚀 호출 시작 (시도 ${retryCount + 1}/${maxRetries})`)
    
    // 🎯 토큰 관리 개선 (무조건 MongoDB 우선)
    let token: string
    if (retryCount === 0) {
      // 첫 시도는 MongoDB 토큰 우선 사용
      token = await getInsungToken(false)
    } else {
      // 재시도 시 항상 새 토큰 발급
      console.log(`[${endpoint} API] 🔄 재시도 - 새 토큰 발급`)
      await new Promise(resolve => setTimeout(resolve, 1000)) // 1초 대기
      token = await getInsungToken(true)
    }

    const baseUrl = typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

    // 🎯 FormData 생성 (강화된 캐시 방지)
    const formData = new FormData()
    formData.append("m_code", process.env.NEXT_PUBLIC_INSUNG_M_CODE || "1119")
    formData.append("cc_code", process.env.NEXT_PUBLIC_INSUNG_CC_CODE || "2076")
    formData.append("token", token)
    formData.append("type", "json")
    formData.append("timestamp", Date.now().toString())
    formData.append("nonce", Math.random().toString(36).substring(2, 15))

    // 추가 파라미터 설정
    Object.entries(params).forEach(([key, value]) => {
      formData.append(key, value)
    })

    console.log(`[${endpoint} API] 파라미터:`, {
      m_code: process.env.NEXT_PUBLIC_INSUNG_M_CODE || "1119",
      cc_code: process.env.NEXT_PUBLIC_INSUNG_CC_CODE || "2076",
      token: `${token.substring(0, 10)}...`,
      ...params,
      attempt: retryCount + 1
    })

    const response = await fetch(`${baseUrl}/api/Insung/${endpoint}`, {
      method: "POST",
      body: formData,
      cache: "no-store",
      headers: {
        "Cache-Control": "no-cache, no-store, must-revalidate, max-age=0",
        "Pragma": "no-cache",
        "Expires": "0",
        "X-Requested-With": "XMLHttpRequest"
      },
    })

    console.log(`[${endpoint} API] HTTP 응답: ${response.status}`)

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    }

    let data
    try {
      data = await response.json()
    } catch (parseError) {
      console.error(`[${endpoint} API] JSON 파싱 오류:`, parseError)
      throw new Error('API 응답 파싱 오류')
    }
    
    console.log(`[${endpoint} API] 응답 데이터:`, data)

    // 🎯 안전한 응답 검사
    const checkResult = safeCheckResponse(data)
    if (!checkResult.isValid && checkResult.errorCode === '1001') {
      console.error(`[${endpoint} API] ⚠️ 1001 OAUTH-FAILED 감지`)
      
      if (retryCount < maxRetries - 1) {
        const delay = baseRetryDelay * Math.pow(1.5, retryCount)
        console.log(`[${endpoint} API] 🔄 토큰 재발급 후 ${delay}ms 후 재시도 (${retryCount + 1}/${maxRetries})`)
        
        // 🎯 토큰 캐시 강제 초기화
        clearTokenCache()
        await new Promise(resolve => setTimeout(resolve, delay))
        
        return callInsungOrderApi(endpoint, params, retryCount + 1)
      } else {
        throw new Error(`1001 OAUTH-FAILED 최종 실패`)
      }
    }

    console.log(`[${endpoint} API] ✅ 성공적으로 완료`)
    return data

  } catch (error) {
    console.error(`[${endpoint} API] ❌ 오류 (시도 ${retryCount + 1}):`, error)
    
    if (retryCount < maxRetries - 1) {
      const delay = baseRetryDelay * Math.pow(1.5, retryCount)
      console.log(`[${endpoint} API] 🔄 ${delay}ms 후 재시도...`)
      await new Promise(resolve => setTimeout(resolve, delay))
      
      return callInsungOrderApi(endpoint, params, retryCount + 1)
    } else {
      throw error
    }
  }
}

// 🎯 대량접수 전용 주문 접수 API (개선됨)
export async function callInsungBulkOrderSubmitApi(
  orderDataList: any[],
  onProgress?: (current: number, total: number, result: any) => void
): Promise<any[]> {
  console.log(`[대량접수 API] 🚀 시작 (총 ${orderDataList.length}건)`)
  
  const results: any[] = []
  let successCount = 0
  let failCount = 0
  
  // 🎯 대량접수 전 토큰 사전 준비 및 검증 (MongoDB 우선)
  console.log('[대량접수 API] 🔄 MongoDB 토큰 사전 준비 및 검증 중...')
  try {
    const preparedToken = await getInsungToken(false) // MongoDB 우선 조회
    const isValid = await validateToken(preparedToken)
    if (!isValid) {
      // MongoDB 토큰이 무효하면 새로 발급
      console.log('[대량접수 API] MongoDB 토큰 무효 - 새로 발급')
      const newToken = await getInsungToken(true)
      const newTokenValid = await validateToken(newToken)
      if (!newTokenValid) {
        throw new Error('새로 발급한 토큰도 유효하지 않습니다')
      }
    }
    console.log('[대량접수 API] ✅ 토큰 사전 준비 완료')
  } catch (error) {
    console.error('[대량접수 API] ❌ 토큰 사전 준비 실패:', error)
    throw new Error('대량접수 시작 전 토큰 준비 실패')
  }
  
  for (let i = 0; i < orderDataList.length; i++) {
    const orderData = orderDataList[i]
    
    try {
      console.log(`[대량접수 API] 📦 주문 ${i + 1}/${orderDataList.length} 처리 중...`)
      
      // 🎯 개별 주문 처리 (강화된 재시도 로직)
      const result = await callInsungOrderSubmitApiSingle(orderData, 0)
      
      if (result && result.success) {
        successCount++
        console.log(`[대량접수 API] ✅ 주문 ${i + 1} 성공`)
      } else {
        failCount++
        console.log(`[대량접수 API] ❌ 주문 ${i + 1} 실패:`, result?.error || '알 수 없는 오류')
      }
      
      results.push(result)
      
      // 🎯 진행 상황 콜백
      if (onProgress) {
        onProgress(i + 1, orderDataList.length, result)
      }
      
      // 🎯 각 주문 간 적절한 지연 (API 안정성 확보)
      if (i < orderDataList.length - 1) {
        const delay = (result && result.success) ? 1000 : 2000 // 실패 시 더 긴 대기
        await new Promise(resolve => setTimeout(resolve, delay))
      }
      
    } catch (error) {
      failCount++
      const errorResult = {
        success: false,
        error: error instanceof Error ? error.message : '알 수 없는 오류',
        data: null,
        rawResponse: null
      }
      
      results.push(errorResult)
      console.error(`[대량접수 API] ❌ 주문 ${i + 1} 처리 실패:`, error)
      
      if (onProgress) {
        onProgress(i + 1, orderDataList.length, errorResult)
      }
    }
  }
  
  console.log(`[대량접수 API] 🏁 완료 - 성공: ${successCount}건, 실패: ${failCount}건`)
  return results
}

// 🎯 개별 주문 접수 API 호출 함수 (대폭 개선)
async function callInsungOrderSubmitApiSingle(
  orderData: any,
  retryCount = 0
): Promise<any> {
  const maxRetries = 4
  const baseRetryDelay = 1500

  try {
    console.log(`[개별 주문 API] 🚀 호출 시작 (시도 ${retryCount + 1}/${maxRetries})`)
    
    // 🎯 토큰 관리 개선 (MongoDB 우선)
    let currentToken: string
    if (retryCount === 0) {
      currentToken = await getInsungToken(false) // MongoDB 우선
    } else {
      console.log(`[개별 주문 API] 🔄 재시도 - 새 토큰 발급`)
      await new Promise(resolve => setTimeout(resolve, 1000))
      currentToken = await getInsungToken(true)
    }
    
    // 🎯 주문 데이터에 최신 토큰 및 추가 정보 적용
    const updatedOrderData = {
      ...orderData,
      token: currentToken,
      timestamp: Date.now().toString(),
      nonce: Math.random().toString(36).substring(2, 15)
    }
    
    const baseUrl = typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

    const response = await fetch(`${baseUrl}/api/Insung/order-proxy`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-cache, no-store, must-revalidate, max-age=0",
        "Pragma": "no-cache",
        "Expires": "0",
        "X-Requested-With": "XMLHttpRequest"
      },
      body: JSON.stringify(updatedOrderData),
      cache: "no-store"
    })

    console.log(`[개별 주문 API] HTTP 응답: ${response.status}`)

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`[개별 주문 API] HTTP 에러: ${response.status} - ${errorText}`)
      throw new Error(`HTTP ${response.status}: ${errorText}`)
    }

    let result
    try {
      result = await response.json()
    } catch (parseError) {
      console.error(`[개별 주문 API] JSON 파싱 오류:`, parseError)
      throw new Error('개별 주문 API 응답 파싱 오류')
    }
    
    console.log(`[개별 주문 API] 응답 데이터:`, result)

    // 🎯 안전한 1001 에러 검사
    const has1001Error = (responseData: any): boolean => {
      try {
        if (responseData && responseData.success && responseData.data && Array.isArray(responseData.data)) {
          const statusInfo = responseData.data[0]
          if (statusInfo && typeof statusInfo === 'object') {
            const code = safeGet(statusInfo, 'code')
            return code === "1001" || code === 1001
          }
        }
        return false
      } catch (error) {
        console.error('1001 에러 검사 중 오류:', error)
        return false
      }
    }

    if (has1001Error(result)) {
      console.error(`[개별 주문 API] ⚠️ 1001 OAUTH-FAILED 감지`)
      
      if (retryCount < maxRetries - 1) {
        const delay = baseRetryDelay * Math.pow(1.5, retryCount)
        console.log(`[개별 주문 API] 🔄 토큰 재발급 후 ${delay}ms 후 재시도 (${retryCount + 1}/${maxRetries})`)
        
        // 🎯 토큰 강제 재발급
        clearTokenCache()
        await new Promise(resolve => setTimeout(resolve, delay))
        
        return callInsungOrderSubmitApiSingle(orderData, retryCount + 1)
      } else {
        throw new Error(`1001 OAUTH-FAILED 최종 실패`)
      }
    }

    return result

  } catch (error) {
    console.error(`[개별 주문 API] ❌ 오류 (시도 ${retryCount + 1}):`, error)
    
    if (retryCount < maxRetries - 1) {
      const delay = baseRetryDelay * Math.pow(1.5, retryCount)
      console.log(`[개별 주문 API] 🔄 ${delay}ms 후 재시도...`)
      await new Promise(resolve => setTimeout(resolve, delay))
      
      return callInsungOrderSubmitApiSingle(orderData, retryCount + 1)
    } else {
      throw error
    }
  }
}

// 🎯 주소 검색 API (대폭 개선)
export async function searchAddress(address: string, retryCount = 0): Promise<any> {
  const maxRetries = 3
  const baseRetryDelay = 1500

  try {
    console.log(`[주소 검색 API] 🚀 호출 시작 (시도 ${retryCount + 1}/${maxRetries})`)
    
    // 🎯 토큰 관리 개선 (MongoDB 우선)
    let token: string
    if (retryCount === 0) {
      token = await getInsungToken(false) // MongoDB 우선
    } else {
      console.log(`[주소 검색 API] 🔄 재시도 - 새 토큰 발급`)
      await new Promise(resolve => setTimeout(resolve, 1000))
      token = await getInsungToken(true)
    }

    const baseUrl = typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

    console.log("주소 검색 요청:", address)

    // 🎯 강화된 요청 데이터 구성
    const requestData = {
      address,
      token,
      m_code: process.env.NEXT_PUBLIC_INSUNG_M_CODE || "1119",
      cc_code: process.env.NEXT_PUBLIC_INSUNG_CC_CODE || "2076",
      timestamp: Date.now().toString(),
      nonce: Math.random().toString(36).substring(2, 15)
    }

    const response = await fetch(`${baseUrl}/api/Insung/address`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-cache, no-store, must-revalidate, max-age=0",
        "Pragma": "no-cache",
        "Expires": "0",
        "X-Requested-With": "XMLHttpRequest"
      },
      body: JSON.stringify(requestData),
      cache: "no-store"
    })

    console.log(`[주소 검색 API] HTTP 응답: ${response.status}`)

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`주소 검색 API 오류: ${errorText}`)
      throw new Error(`주소 검색 API 오류: ${errorText}`)
    }

    let data
    try {
      data = await response.json()
    } catch (parseError) {
      console.error('주소 검색 API JSON 파싱 오류:', parseError)
      throw new Error('주소 검색 API 응답 파싱 오류')
    }
    
    console.log("주소 API 응답 데이터:", data)

    // 🎯 안전한 응답 검사 (1001 에러만 체크)
    const checkResult = safeCheckResponse(data)
    if (!checkResult.isValid && checkResult.errorCode === '1001') {
      console.error(`[주소 검색 API] ⚠️ 1001 OAUTH-FAILED 감지`)
      
      if (retryCount < maxRetries - 1) {
        const delay = baseRetryDelay * Math.pow(1.5, retryCount)
        console.log(`[주소 검색 API] 🔄 토큰 재발급 후 ${delay}ms 후 재시도 (${retryCount + 1}/${maxRetries})`)
        
        // 🎯 토큰 캐시 강제 초기화
        clearTokenCache()
        await new Promise(resolve => setTimeout(resolve, delay))
        
        return searchAddress(address, retryCount + 1)
      } else {
        console.log(`[주소 검색 API] ❌ 1001 에러 최종 실패 - 수동 파싱으로 대체`)
        return parseAddressManually(address)
      }
    }

    // 🎯 정상 응답 처리
    if (Array.isArray(data) && data.length > 0) {
      const addressInfo = data[0]
      if (addressInfo && (safeGet(addressInfo, 'sido') || safeGet(addressInfo, 'zip_address') || safeGet(addressInfo, 'road_address'))) {
        console.log("주소 정보 확인:", addressInfo)
        return data
      }
    }

    console.log(`[주소 검색 API] ⚠️ 유효한 주소 정보 없음 - 수동 파싱으로 대체`)
    return parseAddressManually(address)

  } catch (error) {
    console.error(`[주소 검색 API] ❌ 오류 (시도 ${retryCount + 1}):`, error)
    
    if (retryCount < maxRetries - 1) {
      const delay = baseRetryDelay * Math.pow(1.5, retryCount)
      console.log(`[주소 검색 API] 🔄 ${delay}ms 후 재시도...`)
      await new Promise(resolve => setTimeout(resolve, delay))
      
      return searchAddress(address, retryCount + 1)
    } else {
      console.log(`[주소 검색 API] ❌ 최종 실패 - 수동 파싱으로 대체`)
      return parseAddressManually(address)
    }
  }
}

// 🎯 기존 단일 주문 접수 API (호환성 유지)
export async function callInsungOrderSubmitApi(
  orderData: any,
  retryCount = 0
): Promise<any> {
  return callInsungOrderSubmitApiSingle(orderData, retryCount)
}

// 🎯 개선된 수동 주소 파싱 함수
function parseAddressManually(address: string) {
  console.log(`[수동 주소 파싱] 주소: ${address}`)
  
  const result = {
    sido: "",
    gugun: "",
    dong: "",
    ri: "",
    isRoadAddress: true,
  }

  if (!address) {
    console.log(`[수동 주소 파싱] 빈 주소 - 기본값 반환`)
    return [result]
  }

  const addressParts = address.split(/\s+/)
  console.log(`[수동 주소 파싱] 주소 분할:`, addressParts)

  // 🎯 시도 파싱 (더 정확한 패턴)
  if (addressParts.length > 0) {
    const sidoPattern = /(서울특별시|서울|부산광역시|부산|대구광역시|대구|인천광역시|인천|광주광역시|광주|대전광역시|대전|울산광역시|울산|세종특별자치시|세종|경기도|경기|강원특별자치도|강원도|강원|충청북도|충북|충청남도|충남|전라북도|전북|전라남도|전남|경상북도|경북|경상남도|경남|제주특별자치도|제주도|제주)/
    const sidoMatch = addressParts[0].match(sidoPattern)
    if (sidoMatch) {
      result.sido = sidoMatch[0]
      console.log(`[수동 주소 파싱] 시도 매칭: ${result.sido}`)
    }
  }

  // 🎯 구군 파싱 (더 정확한 패턴)
  if (addressParts.length > 1) {
    const gugunPattern = /(.+[시군구])|(.+시)|(.+군)|(.+구)/
    const gugunMatch = addressParts[1].match(gugunPattern)
    if (gugunMatch) {
      result.gugun = gugunMatch[0]
      console.log(`[수동 주소 파싱] 구군 매칭: ${result.gugun}`)
    } else {
      result.gugun = addressParts[1]
      console.log(`[수동 주소 파싱] 구군 기본: ${result.gugun}`)
    }
  }

  // 🎯 동 파싱 (더 정확한 패턴 - 시/구/구 문제 해결)
  if (addressParts.length > 2) {
    const dongPattern = /(.+[동읍면])/
    const roadPattern = /(.+[로길])/
    
    // 동/읍/면 우선 검색
    for (let i = 2; i < addressParts.length; i++) {
      if (dongPattern.test(addressParts[i])) {
        result.dong = addressParts[i]
        console.log(`[수동 주소 파싱] 동 매칭: ${result.dong}`)
        break
      }
    }
    
    // 동을 찾지 못한 경우 도로명 확인
    if (!result.dong) {
      for (let i = 2; i < addressParts.length; i++) {
        if (roadPattern.test(addressParts[i])) {
          // 도로명 주소인 경우 이전 구군을 동으로 사용하지 않음
          result.dong = addressParts[i]
          console.log(`[수동 주소 파싱] 도로명 매칭: ${result.dong}`)
          break
        }
      }
    }
    
    // 여전히 찾지 못한 경우 세 번째 요소 사용 (단, 구군과 다른 경우만)
    if (!result.dong && addressParts[2] !== result.gugun) {
      result.dong = addressParts[2]
      console.log(`[수동 주소 파싱] 동 기본: ${result.dong}`)
    }
  }

  // 🎯 동이 없는 경우 구군을 동으로 사용하지 않음 (시/구/구 문제 방지)
  if (!result.dong) {
    result.dong = '동' // 기본값
    console.log(`[수동 주소 파싱] 동 기본값 사용: ${result.dong}`)
  }

  console.log(`[수동 주소 파싱] 최종 결과:`, result)
  return [result]
}

// 🎯 나머지 기존 함수들
export function getInsungApiConfig() {
  return {
    m_code: Number(process.env.INSUNG_M_CODE || process.env.NEXT_PUBLIC_INSUNG_M_CODE || "1119"),
    cc_code: process.env.INSUNG_CC_CODE || process.env.NEXT_PUBLIC_INSUNG_CC_CODE || "2076",
    ukey: process.env.INSUNG_UKEY || "",
  }
}

export async function callInsungApi<T>(url: string, options: RequestInit = {}, retryOnTokenError = true): Promise<T> {
  try {
    const token = await getInsungToken() // MongoDB 우선 조회
    console.log("API 호출에 사용할 토큰:", token)

    const response = await fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        Authorization: `Bearer ${token}`,
      },
    })

    const contentType = response.headers.get("content-type")
    if (!contentType || !contentType.includes("application/json")) {
      const text = await response.text()
      console.warn("Non-JSON response:", text)
      return {
        status: response.status,
        statusText: response.statusText,
        text,
      } as unknown as T
    }

    let data
    try {
      data = await response.json()
    } catch (parseError) {
      console.error('callInsungApi JSON 파싱 오류:', parseError)
      throw new Error('API 응답 파싱 오류')
    }
    
    console.log("API 응답 데이터:", data)

    // 🎯 안전한 응답 검사
    const checkResult = safeCheckResponse(data)
    if (!checkResult.isValid && checkResult.errorCode === '1001' && retryOnTokenError) {
      console.log("Token expired (1001 error). Refreshing token and retrying...")
      await getInsungToken(true)
      return callInsungApi(url, options, false)
    }

    return data as T

  } catch (error) {
    console.error("API call error:", error)
    throw error
  }
}