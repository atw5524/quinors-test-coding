import clientPromise from "@/lib/mongodb.server"

interface AutoSmsData {
  userId: string
  orderId: string
  orderNumber: string
  smsType: "dispatch" | "pickup" | "complete"
  recipient: string
  recipientName: string
  orderData: {
    riderName?: string
    riderPhone?: string
    carType?: string
    startLocation?: string
    destinationLocation?: string
    dispatchTime?: string
    pickupTime?: string
    completeTime?: string
  }
}

// 사용자별 SMS 설정 조회
export async function getUserSmsSettings(userId: string) {
  try {
    const client = await clientPromise
    const db = client.db("employee_management")

    const settings = await db.collection("sms_settings").findOne({ userId })
    return settings
  } catch (error) {
    console.error("SMS 설정 조회 실패:", error)
    return null
  }
}

// SMS 템플릿 변수 치환
export function replaceSmsTemplate(template: string, orderData: any): string {
  let message = template

  const replacements = {
    "{orderNumber}": orderData.orderNumber || "",
    "{riderName}": orderData.riderName || "정보없음",
    "{riderPhone}": orderData.riderPhone || "정보없음",
    "{carType}": orderData.carType || "",
    "{startLocation}": orderData.startLocation || "출발지",
    "{destinationLocation}": orderData.destinationLocation || "도착지",
    "{dispatchTime}": orderData.dispatchTime ? formatDateTime(orderData.dispatchTime) : "-",
    "{pickupTime}": orderData.pickupTime ? formatDateTime(orderData.pickupTime) : "-",
    "{completeTime}": orderData.completeTime ? formatDateTime(orderData.completeTime) : "-",
  }

  Object.entries(replacements).forEach(([key, value]) => {
    message = message.replace(new RegExp(key, "g"), value)
  })

  return message
}

// 날짜 시간 포맷팅
function formatDateTime(dateString: string): string {
  try {
    const date = new Date(dateString)
    return date.toLocaleString("ko-KR", {
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  } catch (e) {
    return dateString
  }
}

// 중복 발송 체크
export async function checkSmsHistory(userId: string, orderId: string, smsType: string, recipient: string) {
  try {
    const client = await clientPromise
    const db = client.db("employee_management")

    const existingRecord = await db.collection("sms_history").findOne({
      userId,
      orderId,
      smsType,
      recipient,
      status: "success",
    })

    return !!existingRecord
  } catch (error) {
    console.error("SMS 이력 체크 실패:", error)
    return false
  }
}

// 자동 SMS 발송 함수
export async function sendAutoSms(data: AutoSmsData): Promise<boolean> {
  try {
    console.log(`[자동 SMS] 발송 시도 - 사용자: ${data.userId}, 주문: ${data.orderNumber}, 타입: ${data.smsType}`)

    // 1. 사용자 SMS 설정 확인
    const smsSettings = await getUserSmsSettings(data.userId)
    if (!smsSettings || !smsSettings.autoSendEnabled[data.smsType]) {
      console.log(`[자동 SMS] 자동 발송 비활성화 - ${data.smsType}`)
      return false
    }

    // 2. 중복 발송 체크
    const isDuplicate = await checkSmsHistory(data.userId, data.orderId, data.smsType, data.recipient)
    if (isDuplicate) {
      console.log(`[자동 SMS] 중복 발송 차단 - ${data.orderNumber}`)
      return false
    }

    // 3. SMS 템플릿 생성
    const template = smsSettings.smsTemplates[data.smsType]
    const message = replaceSmsTemplate(template, {
      orderNumber: data.orderNumber,
      ...data.orderData,
    })

    // 4. SMS 발송 API 호출
    const response = await fetch("/api/sms/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `user-id=${data.userId}`, // 사용자 인증을 위한 쿠키 설정
      },
      body: JSON.stringify({
        sender: "15885480",
        content: message,
        messages: [{ receiveNum: data.recipient, receiveName: data.recipientName }],
        messageType: message.length > 90 ? "LMS" : "SMS",
        adsYN: "N",
        orderId: data.orderId,
        orderNumber: data.orderNumber,
        smsType: data.smsType,
        sentBy: "자동발송",
      }),
    })

    if (response.ok) {
      const result = await response.json()
      console.log(`[자동 SMS] 발송 성공 - ${data.orderNumber}, 접수번호: ${result.receiptNum}`)
      return true
    } else {
      console.error(`[자동 SMS] 발송 실패 - ${data.orderNumber}:`, await response.text())
      return false
    }
  } catch (error) {
    console.error(`[자동 SMS] 발송 오류 - ${data.orderNumber}:`, error)
    return false
  }
}
