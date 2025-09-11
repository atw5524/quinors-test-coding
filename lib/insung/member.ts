import { XMLParser } from "fast-xml-parser"
import { getToken } from "./auth"

// XML 파서 옵션
const parserOptions = {
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  allowBooleanAttributes: true,
  parseAttributeValue: true,
}

// 회원 상세 정보 조회 함수
export async function getMemberDetail(userId: string): Promise<any> {
  console.log(`getMemberDetail: Fetching details for user: ${userId}`)

  const parser = new XMLParser(parserOptions)

  // 모의 응답 사용 여부 확인
  if (process.env.MOCK_INSUNG_API === "true") {
    console.log("Using mock member detail response")

    // 모의 응답 생성 - 테스트용 거래처 코드 설정
    // 사용자 ID에 따라 다른 거래처 코드 반환 (테스트용)
    let compNo = "10001"
    if (userId.includes("company2")) {
      compNo = "10002"
    } else if (userId.includes("company3")) {
      compNo = "10003"
    }

    const mockResponse = `<?xml version="1.0" encoding="UTF-8"?>
    <Result>
      <code>1000</code>
      <msg>Success</msg>
      <user_id>${userId}</user_id>
      <user_name>${userId}</user_name>
      <comp_no>${compNo}</comp_no>
      <company_name>거래처 ${compNo}</company_name>
      <auth_level>1</auth_level>
      <email>${userId}@example.com</email>
      <phone>010-1234-5678</phone>
      <status>active</status>
    </Result>`

    try {
      const result = parser.parse(mockResponse)
      return {
        success: true,
        data: result.Result,
        rawResponse: mockResponse,
      }
    } catch (parseError) {
      console.error("Failed to parse XML member detail response:", parseError)
      return {
        success: false,
        error: `Failed to parse mock member detail response: ${parseError}`,
        rawResponse: mockResponse,
      }
    }
  }

  try {
    // 토큰 발급
    const token = await getToken()

    const m_code = process.env.INSUNG_M_CODE
    const cc_code = process.env.INSUNG_CC_CODE

    if (!m_code || !cc_code) {
      throw new Error("인성데이터 회원사 코드 또는 클라이언트 코드가 설정되지 않았습니다.")
    }

    const detailUrl = "http://quick.api.insungdata.com/api/member_detail/"
    console.log("Sending member detail request to:", detailUrl)

    const detailParams = new URLSearchParams()
    detailParams.append("m_code", m_code)
    detailParams.append("cc_code", cc_code)
    detailParams.append("token", token)
    detailParams.append("user_id", userId)
    detailParams.append("type", "xml")

    console.log("Member detail request params:", {
      m_code: m_code.substring(0, 3) + "...",
      cc_code: cc_code.substring(0, 3) + "...",
      token: token.substring(0, 4) + "...",
      user_id: userId,
      type: "xml",
    })

    const response = await fetch(detailUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: detailParams.toString(),
      cache: "no-store",
    })

    console.log(`Member detail response received, status:`, response.status)

    if (!response.ok) {
      const errorText = await response.text()
      console.error("Member detail request failed:", errorText)
      const error = new Error(`인성데이터 회원 정보 조회 실패: ${response.status}, message: ${errorText}`)
      throw error
    }

    const responseText = await response.text()
    console.log("Raw member detail response:", responseText)

    // XML 응답이 비어있는지 확인
    if (!responseText || responseText.trim() === "") {
      throw new Error("Empty response from member detail API")
    }

    try {
      const result = parser.parse(responseText)

      console.log("Parsed member detail response:", JSON.stringify(result, null, 2))

      if (!result.Result) {
        throw new Error("Invalid response format: Result object not found")
      }

      // 회원 정보 조회 성공 여부 확인
      if (result.Result?.code === 1000) {
        return {
          success: true,
          data: result.Result,
          rawResponse: responseText,
        }
      } else {
        return {
          success: false,
          error: result.Result?.msg || "회원 정보 조회에 실패했습니다.",
          code: result.Result?.code,
          details: result.Result,
          rawResponse: responseText,
        }
      }
    } catch (parseError) {
      console.error("Failed to parse XML member detail response:", parseError)
      console.error("Raw response:", responseText)
      const error = new Error(`Failed to parse member detail response: ${parseError}`)
      throw error
    }
  } catch (error) {
    console.error("인성데이터 회원 정보 조회 실패:", error)
    throw error
  }
}

