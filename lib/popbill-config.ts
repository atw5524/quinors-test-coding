import * as popbill from "popbill"

// popbill 라이브러리 구조 확인
console.log("Popbill library structure:", Object.keys(popbill))

interface KakaoService extends Omit<popbill.KakaoService, "sendATS_one"> {
  sendATS_one(
    corpNum: string,
    templateCode: string,
    snd: string,
    content: string,
    altSubject: string,
    altContent: string,
    altSendType: string,
    reserveDT: string,
    receiverNum: string,
    receiverName: string,
    userID: string,
    requestNum: string,
    btns: any[],
    templateParams: Record<string, string>,
    success: (receiptNum: string) => void,
    error: (error: any) => void,
  ): void

  // getATSTemplate 메서드를 옵셔널로 유지
  getATSTemplate?: (
    CorpNum: string,
    templateCode: string,
    success: (response: any) => void,
    error: (error: any) => void,
  ) => void
}

// SMS 서비스 인터페이스 추가
interface SmsService {
  corpNum: string
  userID: string
  linkID: string
  isTest: boolean

  // sendXMS_multi 메서드 정의
  sendXMS_multi(
    CorpNum: string,
    Sender: string,
    Subject: string,
    Content: string,
    Messages: Array<{
      receiveNum: string
      receiveName?: string
      message?: string
    }>,
    reserveDT: string,
    adsYN: string,
    UserID: string,
    requestNum: string,
    success: (receiptNum: string) => void,
    error: (error: any) => void,
  ): void

  // getSenderNumberList 메서드 추가
  getSenderNumberList(
    CorpNum: string,
    UserID: string,
    success: (response: Array<{ number: string; representYN: boolean; state: number }>) => void,
    error: (error: any) => void,
  ): void
}

// 환경 변수 로깅
console.log("Environment variables:")
console.log("POPBILL_LINK_ID:", process.env.POPBILL_LINK_ID)
console.log("POPBILL_SECRET_KEY:", process.env.POPBILL_SECRET_KEY ? "설정됨" : "설정되지 않음")
console.log("POPBILL_CORP_NUM:", process.env.POPBILL_CORP_NUM)
console.log("POPBILL_USER_ID:", process.env.POPBILL_USER_ID)
console.log("POPBILL_IS_TEST:", process.env.POPBILL_IS_TEST)

// 환경 변수 유효성 검사
if (!process.env.POPBILL_LINK_ID) {
  throw new Error("POPBILL_LINK_ID is not set in the environment variables")
}

if (!process.env.POPBILL_SECRET_KEY) {
  throw new Error("POPBILL_SECRET_KEY is not set in the environment variables")
}

if (!process.env.POPBILL_CORP_NUM) {
  throw new Error("POPBILL_CORP_NUM is not set in the environment variables")
}

if (!process.env.POPBILL_USER_ID) {
  throw new Error("POPBILL_USER_ID is not set in the environment variables")
}

// Popbill 서비스 연동환경 초기화
const popbillConfig = {
  LinkID: process.env.POPBILL_LINK_ID,
  SecretKey: process.env.POPBILL_SECRET_KEY,
  IsTest: process.env.POPBILL_IS_TEST === "true",
  IPRestrictOnOff: true,
  UseStaticIP: false,
  UseLocalTimeYN: true,
}

console.log("Popbill config:", {
  ...popbillConfig,
  SecretKey: popbillConfig.SecretKey ? "설정됨" : "설정되지 않음",
  IsTest: popbillConfig.IsTest,
})

try {
  popbill.config(popbillConfig)
  console.log("Popbill config set successfully")
} catch (error) {
  console.error("Error setting Popbill config:", error)
  throw error
}

// KakaoService 인스턴스 생성
let kakaoService: KakaoService

try {
  const originalKakaoService = new popbill.KakaoService(popbillConfig)

  kakaoService = {
    ...originalKakaoService,
    sendATS_one: (
      corpNum: string,
      templateCode: string,
      snd: string,
      content: string,
      altSubject: string,
      altContent: string,
      altSendType: string,
      reserveDT: string,
      receiverNum: string,
      receiverName: string,
      userID: string,
      requestNum: string,
      btns: any[],
      templateParams: Record<string, string>,
      success: (receiptNum: string) => void,
      error: (error: any) => void,
    ) => {
      originalKakaoService.sendATS_one(
        corpNum,
        templateCode,
        snd,
        content,
        altSubject,
        altContent,
        altSendType,
        reserveDT,
        receiverNum,
        receiverName,
        userID,
        requestNum,
        btns,
        success,
        error,
      )
    },
  }

  console.log("KakaoService instance created successfully")

  // linkID와 isTest 속성을 명시적으로 설정
  kakaoService.linkID = popbillConfig.LinkID
  kakaoService.isTest = popbillConfig.IsTest

  // corpNum과 userID 설정
  kakaoService.corpNum = process.env.POPBILL_CORP_NUM || ""
  kakaoService.userID = process.env.POPBILL_USER_ID || ""

  // getATSTemplate 메서드가 없다면 추가
  if (!kakaoService.getATSTemplate) {
    kakaoService.getATSTemplate = (CorpNum, templateCode, success, error) => {
      console.warn("getATSTemplate method is not implemented")
      error(new Error("getATSTemplate method is not implemented"))
    }
  }

  // 초기화 과정 로깅
  console.log("Popbill SDK 초기화 정보:")
  console.log("링크아이디:", kakaoService.linkID)
  console.log("사업자번호:", kakaoService.corpNum)
  console.log("사용자 아이디:", kakaoService.userID)
  console.log("테스트 모드:", kakaoService.isTest)
} catch (error) {
  console.error("Error creating KakaoService instance:", error)
  throw error
}

// SMS 서비스 인스턴스 생성
let smsService: SmsService

try {
  // @ts-ignore - MessageService가 존재하지만 타입 정의가 없는 경우
  const messageService = new popbill.MessageService(popbillConfig)

  smsService = {
    corpNum: process.env.POPBILL_CORP_NUM || "",
    userID: process.env.POPBILL_USER_ID || "",
    linkID: popbillConfig.LinkID,
    isTest: popbillConfig.IsTest,
    // 메서드는 messageService에서 직접 호출
    sendXMS_multi: messageService.sendXMS_multi.bind(messageService),
    getSenderNumberList: messageService.getSenderNumberList.bind(messageService),
  }

  console.log("SMS Service instance created successfully")
  console.log("SMS 서비스 초기화 정보:")
  console.log("링크아이디:", smsService.linkID)
  console.log("사업자번호:", smsService.corpNum)
  console.log("사용자 아이디:", smsService.userID)
  console.log("테스트 모드:", smsService.isTest)
} catch (error) {
  console.error("Error creating SMS Service instance:", error)
  throw error
}

// 새로운 MessageService 인스턴스를 생성하는 함수
function createFreshMessageService() {
  try {
    // @ts-ignore - MessageService가 존재하지만 타입 정의가 없는 경우
    const messageService = new popbill.MessageService(popbillConfig)

    // corpNum과 userID 설정
    messageService.corpNum = process.env.POPBILL_CORP_NUM || ""
    messageService.userID = process.env.POPBILL_USER_ID || ""

    // linkID와 isTest 속성을 명시적으로 설정
    messageService.linkID = popbillConfig.LinkID
    messageService.isTest = popbillConfig.IsTest

    console.log("Fresh MessageService instance created with:", {
      corpNum: messageService.corpNum,
      userID: messageService.userID,
      linkID: messageService.linkID,
      isTest: messageService.isTest,
    })

    return messageService
  } catch (error) {
    console.error("Error creating fresh MessageService instance:", error)
    throw error
  }
}

// 관리자에게 SMS 발송하는 함수
export async function sendSmsToAdmins(token: string, generatedBy: string): Promise<any> {
  try {
    // token이 유효한지 확인
    if (!token) {
      console.error("SMS 발송 실패: 토큰이 없습니다.")
      return { success: false, message: "토큰이 없습니다." }
    }

    console.log("SMS 발송 시작: 관리자에게 토큰 발급 알림")
    console.log("토큰 정보:", token.substring(0, 8) + "...")

    // 관리자 목록 조회
    const response = await fetch("/api/admin/users", {
      method: "POST", // GET 대신 POST 사용 (관리자만 조회)
      headers: {
        "Content-Type": "application/json",
      },
    })

    if (!response.ok) {
      console.error("관리자 목록 조회 실패:", response.status)
      return { success: false, message: "관리자 목록을 조회하는데 실패했습니다." }
    }

    const adminUsers = await response.json()
    console.log(`관리자 목록 조회 결과: ${adminUsers.length}명`)

    // 전화번호가 있는 관리자만 필터링
    const adminsWithPhone = adminUsers.filter((admin: any) => admin.phone && admin.phone.trim() !== "")
    console.log(`전화번호가 등록된 관리자: ${adminsWithPhone.length}명`)

    if (adminsWithPhone.length === 0) {
      console.log("전화번호가 등록된 관리자가 없습니다.")
      return { success: false, message: "전화번호가 등록된 관리자가 없습니다." }
    }

    // 발신번호 설정 (환경 변수에서 가져오거나 기본값 사용)
    const sender = process.env.KAKAO_SENDER_NUMBER || process.env.ADMIN_PHONE_NUMBER || ""
    console.log(`발신번호: ${sender}`)

    if (!sender) {
      console.log("발신번호가 설정되지 않았습니다.")
      return { success: false, message: "발신번호가 설정되지 않았습니다." }
    }

    // 메시지 내용 구성
    const now = new Date()
    const formattedDate = now.toLocaleString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })

    // 토큰의 일부만 표시 (보안을 위해)
    const maskedToken = token.substring(0, 8) + "..." + token.substring(token.length - 8)

    const content = `[인성데이터 API 토큰 발급 알림]
새 토큰이 발급되었습니다.
발급 시간: ${formattedDate}
토큰: ${maskedToken}
발급자: ${generatedBy}`

    // SMS API 직접 호출 (popbill 라이브러리 사용 대신)
    try {
      const smsData = {
        sender,
        content,
        messages: adminsWithPhone.map((admin: any) => ({
          receiveNum: admin.phone,
          receiveName: admin.name || "",
        })),
        messageType: "LMS",
        adsYN: "N",
      }

      console.log("SMS API 직접 호출:", {
        sender,
        messageType: "LMS",
        receiverCount: adminsWithPhone.length,
      })

      const smsResponse = await fetch("/api/sms/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(smsData),
      })

      if (!smsResponse.ok) {
        const errorText = await smsResponse.text()
        console.error("SMS API 호출 실패:", errorText)
        return {
          success: false,
          error: "SMS 발송에 실패했습니다.",
        }
      }

      const smsResult = await smsResponse.json()
      console.log("SMS 발송 성공:", smsResult)

      return {
        success: true,
        receiptNum: smsResult.receiptNum,
        sentCount: adminsWithPhone.length,
      }
    } catch (error) {
      console.error("SMS API 호출 중 오류:", error)
      return {
        success: false,
        error: error instanceof Error ? error.message : "SMS 발송 중 오류가 발생했습니다.",
      }
    }
  } catch (error) {
    console.error("SMS 발송 처리 중 오류:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "SMS 발송 중 오류가 발생했습니다.",
    }
  }
}

export default kakaoService
export { smsService, createFreshMessageService }
