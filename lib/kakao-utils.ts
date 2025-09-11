import kakaoService from "./popbill-config"

interface AdminUser {
  name: string
  phone?: string
  email: string
}

interface KakaoButton {
  n: string // 버튼명
  t: string // 버튼유형
  u1: string // URL
  u2?: string // URL
}

export interface KakaoMessage {
  receiverNum: string
  receiverName: string
  content: string
  altSubject?: string
  altContent: string
  altSendType?: "C" | "A" | "" | "0"
  sndDT?: string
  requestNum?: string
  btns?: any[]
  senderNumber?: string
  templateParams?: Partial<LeaveRequestTemplateVars>
}

export interface LeaveRequestTemplateVars {
  [key: string]: string | undefined
  adminName?: string
  employeeName?: string
  name?: string
  startDate: string
  endDate: string
  leaveType: string
  rejectReason?: string
  timeInfo: string
  date?: string
  type?: string
  halfDayPeriod?: string
  reason?: string
  specialLeaveType?: string
}

function replaceTemplateVars(template: string, vars: Record<string, string | undefined>): string {
  console.log("Template before replacement:", template)
  console.log("Variables for replacement:", vars)

  const result = template.replace(/#{(\w+)}/g, (match, key) => {
    const value = vars[key]
    console.log(`Replacing ${match} with ${value !== undefined ? value : "(empty)"}`)
    return value !== undefined ? value : ""
  })

  console.log("Template after replacement:", result)
  return result
}

const KAKAO_ERROR_CODES: Record<string, string> = {
  "630": "템플릿 내용이 승인된 템플릿과 일치하지 않습니다",
  "999": "내부 서버 오류",
  // 기타 에러 코드들 추가 가능
}

function handleKakaoError(error: any): never {
  let errorMessage = "알림톡 전송 중 오류가 발생했습니다"

  if (error && error.code) {
    const knownError = KAKAO_ERROR_CODES[error.code]
    if (knownError) {
      errorMessage = `[${error.code}] ${knownError}`
    }
  }

  console.error("Kakao Error:", {
    originalError: error,
    message: errorMessage,
    timestamp: new Date().toISOString(),
  })

  throw new Error(errorMessage)
}

function ensureStringRecord(obj: Partial<LeaveRequestTemplateVars>): Record<string, string> {
  return Object.entries(obj).reduce(
    (acc, [key, value]) => {
      if (value !== undefined) {
        acc[key] = String(value)
      }
      return acc
    },
    {} as Record<string, string>,
  )
}

export async function sendKakaoAlimtalk(templateCode: string, messages: KakaoMessage[]) {
  return new Promise((resolve, reject) => {
    try {
      const message = messages[0]
      console.log("Sending Alimtalk with the following configuration:")
      console.log("Template Code:", templateCode)
      console.log("Original Message Content:", message.content)
      console.log("Template Params:", message.templateParams)

      const senderNumber = message.senderNumber || process.env.KAKAO_SENDER_NUMBER
      if (!senderNumber) {
        throw new Error("발신번호가 설정되지 않았습니다.")
      }

      kakaoService.sendATS_one(
        kakaoService.corpNum,
        templateCode,
        senderNumber,
        message.content,
        message.altSubject || "",
        message.altContent,
        message.altSendType || "A",
        message.sndDT || "",
        message.receiverNum,
        message.receiverName,
        kakaoService.userID,
        message.requestNum || "",
        message.btns || [],
        ensureStringRecord(message.templateParams || {}),
        (receiptNum: string) => {
          console.log("알림톡 전송 성공. 접수번호:", receiptNum)
          resolve(receiptNum)
        },
        (error: any) => {
          console.error("알림톡 전송 실패. 에러 코드:", error.code)
          console.error("에러 메시지:", error.message)
          reject(error)
        },
      )
    } catch (error) {
      console.error("알림톡 전송 중 예외 발생:", error)
      reject(error)
    }
  })
}

function createAdminTemplate(vars: LeaveRequestTemplateVars): string {
  let template: string

  if (vars.leaveType === "반차") {
    template = `[반차 신청 접수]

#{employeeName}님의 반차 신청이 접수되었습니다.

▶ 신청 내역
- 날짜: #{date}
- 반차 유형: #{halfDayPeriod}반차
- 사유: #{reason}

퀴노스 내부페이지 확인 부탁드립니다.`
  } else if (vars.leaveType === "특별휴가") {
    template = `[특별휴가 신청 검토 요청]

안녕하세요, #{adminName}님
새로운 특별휴가 신청건이 접수되었습니다.

[신청 내용]
▶ 신청자: #{employeeName}
▶ 신청 기간: #{startDate} ~ #{endDate}
▶ 특별휴가 유형: #{specialLeaveType}

특별휴가 관리 페이지에서 검토 부탁드립니다.`
  } else {
    template = `[연차 신청 검토 요청]

안녕하세요, #{adminName}님
새로운 연차 신청건이 접수되었습니다.

[신청 내용]
▶ 신청자: #{employeeName}
▶ 신청 기간: #{startDate} ~ #{endDate}

연차 관리 페이지에서 검토 부탁드립니다.`
  }

  return replaceTemplateVars(template, vars)
}

function createUserTemplate(vars: LeaveRequestTemplateVars): string {
  let template: string

  if (vars.leaveType === "반차") {
    template = `[반차 신청 접수 완료]

#{name}님의 반차 신청이 정상적으로 접수되었습니다.

■ 신청 내역
- 날짜: #{date}
- 유형: #{type}

관리자 검토 후 승인 여부를 알려드리겠습니다.`
  } else if (vars.leaveType === "특별휴가") {
    template = `[특별휴가 신청 접수 알림]

안녕하세요, #{name}님
특별휴가 신청이 접수되었습니다.

► 신청 기간
#{startDate} ~ #{endDate}

► 특별휴가 유형
#{specialLeaveType}

승인 결과는 추후 알림톡으로 안내드립니다.`
  } else {
    template = `[연차 신청 접수 알림]

안녕하세요, #{name}님
연차 신청이 접수되었습니다.

► 신청 기간
#{startDate} ~ #{endDate}

승인 결과는 추후 알림톡으로 안내드립니다.`
  }

  return replaceTemplateVars(template, vars)
}

function createApprovalTemplate(vars: LeaveRequestTemplateVars): string {
  const template = `[연차 신청 승인 알림]

안녕하세요, #{name}님
신청하신 연차가 승인되었습니다

► 승인된 연차 기간
#{startDate} ~ #{endDate}

즐거운 휴가 보내세요.`

  return replaceTemplateVars(template, vars)
}

function createRejectionTemplate(vars: LeaveRequestTemplateVars): string {
  const template = `[연차 신청 반려 알림]

안녕하세요, #{name}님
신청하신 연차가 반려되었습니다.

► 신청 기간
#{startDate} ~ #{endDate}

► 반려 사유
#{rejectReason}

자세한 사항은 관리자에게 문의해주세요.`

  return replaceTemplateVars(template, vars)
}

function formatDate(date: string): string {
  if (!date) return ""

  try {
    const parsedDate = new Date(date)
    if (isNaN(parsedDate.getTime())) {
      throw new Error("Invalid date")
    }

    const year = parsedDate.getFullYear()
    const month = String(parsedDate.getMonth() + 1).padStart(2, "0")
    const day = String(parsedDate.getDate()).padStart(2, "0")

    return `${year}. ${month}. ${day}.`
  } catch (error) {
    console.error("Date formatting error:", error)
    return date
  }
}

async function sendLeaveRequest(user: any, leaveRequest: any) {
  try {
    const adminResponse = await fetch("/api/users/admin")
    console.log("Admin API Response:", adminResponse.status)

    const adminUsers: AdminUser[] = await adminResponse.json()
    console.log("Admin Users Data:", adminUsers)

    if (!adminUsers || adminUsers.length === 0) {
      console.error("Admin user information is missing or invalid:", adminUsers)
      throw new Error("관리자 정보를 찾을 수 없습니다.")
    }

    const adminResults = await Promise.all(
      adminUsers.map(async (adminUser: AdminUser) => {
        console.log("Creating template variables for admin:", adminUser.name)

        const vars: LeaveRequestTemplateVars = {
          name: user.name || "",
          adminName: adminUser.name,
          employeeName: user.name || "",
          startDate: formatDate(leaveRequest.startDate),
          endDate: formatDate(leaveRequest.endDate),
          leaveType: leaveRequest.leaveType,
          timeInfo: `${formatDate(leaveRequest.startDate)} ~ ${formatDate(leaveRequest.endDate)}`,
          specialLeaveType: leaveRequest.specialLeaveType,
          date: formatDate(leaveRequest.startDate),
          halfDayPeriod: leaveRequest.halfDayPeriod,
          reason: leaveRequest.reason,
        }

        console.log("Template variables created:", vars)

        const adminMessage: KakaoMessage = {
          receiverNum: adminUser.phone || process.env.ADMIN_PHONE_NUMBER || "",
          receiverName: adminUser.name,
          content: createAdminTemplate(vars),
          altContent: createAdminTemplate(vars),
          templateParams: vars,
        }

        console.log("Admin message content:", adminMessage.content)
        console.log("Admin message full config:", adminMessage)

        return sendKakaoAlimtalk(process.env.KAKAO_TEMPLATE_LEAVE_REQUEST_ADMIN || "", [adminMessage])
      }),
    )

    const userMessage: KakaoMessage = {
      receiverNum: user.phone,
      receiverName: user.name,
      content: createUserTemplate({
        name: user.name || "",
        startDate: formatDate(leaveRequest.startDate),
        endDate: formatDate(leaveRequest.endDate),
        leaveType: leaveRequest.leaveType,
        timeInfo: `${formatDate(leaveRequest.startDate)} ~ ${formatDate(leaveRequest.endDate)}`,
        specialLeaveType: leaveRequest.specialLeaveType,
        date: formatDate(leaveRequest.startDate),
        type: leaveRequest.halfDayPeriod,
      }),
      altContent: createUserTemplate({
        name: user.name || "",
        startDate: formatDate(leaveRequest.startDate),
        endDate: formatDate(leaveRequest.endDate),
        leaveType: leaveRequest.leaveType,
        timeInfo: `${formatDate(leaveRequest.startDate)} ~ ${formatDate(leaveRequest.endDate)}`,
        specialLeaveType: leaveRequest.specialLeaveType,
        date: formatDate(leaveRequest.startDate),
        type: leaveRequest.halfDayPeriod,
      }),
      templateParams: {
        name: user.name || "",
        startDate: formatDate(leaveRequest.startDate),
        endDate: formatDate(leaveRequest.endDate),
        leaveType: leaveRequest.leaveType,
        timeInfo: `${formatDate(leaveRequest.startDate)} ~ ${formatDate(leaveRequest.endDate)}`,
        specialLeaveType: leaveRequest.specialLeaveType,
        date: formatDate(leaveRequest.startDate),
        type: leaveRequest.halfDayPeriod,
      },
    }

    await sendKakaoAlimtalk(process.env.KAKAO_TEMPLATE_LEAVE_REQUEST_USER || "", [userMessage])

    return adminResults
  } catch (error: unknown) {
    console.error("Error in sendLeaveRequest:", error)
    if (error instanceof Error) {
      console.error("Error details:", {
        message: error.message,
        stack: error.stack,
      })
    } else {
      console.error("Unknown error occurred")
    }
    throw error
  }
}

async function sendLeaveApprovalRejection(user: any, leaveRequest: any, isApproved: boolean, rejectReason?: string) {
  try {
    const vars: LeaveRequestTemplateVars = {
      name: user.name || "",
      startDate: formatDate(leaveRequest.startDate),
      endDate: formatDate(leaveRequest.endDate),
      leaveType: leaveRequest.leaveType,
      timeInfo: `${formatDate(leaveRequest.startDate)} ~ ${formatDate(leaveRequest.endDate)}`,
      specialLeaveType: leaveRequest.specialLeaveType,
      rejectReason: rejectReason,
    }

    const templateCode = isApproved
      ? process.env.KAKAO_TEMPLATE_LEAVE_APPROVAL_USER
      : process.env.KAKAO_TEMPLATE_LEAVE_REJECTION_USER

    if (!templateCode) {
      throw new Error(`Template code for ${isApproved ? "approval" : "rejection"} is not set`)
    }

    const message: KakaoMessage = {
      receiverNum: user.phone,
      receiverName: user.name,
      content: isApproved ? createApprovalTemplate(vars) : createRejectionTemplate(vars),
      altContent: isApproved ? createApprovalTemplate(vars) : createRejectionTemplate(vars),
      templateParams: vars,
    }

    console.log(`Sending ${isApproved ? "approval" : "rejection"} message:`, {
      templateCode,
      content: message.content,
      templateParams: message.templateParams,
    })

    await sendKakaoAlimtalk(templateCode, [message])

    console.log(`Leave request ${isApproved ? "approval" : "rejection"} notification sent successfully`)
  } catch (error: unknown) {
    console.error(`Error in sendLeaveApprovalRejection:`, error)
    if (error instanceof Error) {
      console.error("Error details:", {
        message: error.message,
        stack: error.stack,
      })
    } else {
      console.error("Unknown error occurred")
    }
    throw error
  }
}

export {
  createAdminTemplate,
  createUserTemplate,
  createApprovalTemplate,
  createRejectionTemplate,
  sendLeaveRequest,
  sendLeaveApprovalRejection,
}

