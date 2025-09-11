// utils/dashboard.ts
import { Order, OrderState, OrderDetailData } from "@/types/dashboard"

export const orderStateMap: Record<OrderState, string> = {
  "10": "접수",
  "11": "배차",
  "12": "운행",
  "20": "대기",
  "30": "완료",
  "40": "취소",
  "50": "문제",
  "90": "예약",
}

export const orderStateColorMap: Record<OrderState, string> = {
  "10": "bg-blue-100 text-blue-800",
  "11": "bg-purple-100 text-purple-800",
  "12": "bg-indigo-100 text-indigo-800",
  "20": "bg-amber-100 text-amber-800",
  "30": "bg-green-100 text-green-800",
  "40": "bg-red-100 text-red-800",
  "50": "bg-rose-100 text-rose-800",
  "90": "bg-cyan-100 text-cyan-800",
}

export const kindMap: Record<string, string> = {
  "1": "오토",
  "2": "다마스",
  "3": "라보",
  "4": "1톤",
  "5": "1.4톤",
  "6": "2.5톤",
  "7": "3.5톤",
  "8": "5톤",
  "9": "11톤",
  "10": "25톤",
}

export const payGbnMap: Record<string, string> = {
  "1": "선불",
  "2": "착불",
  "3": "신용",
  "4": "송금",
  "5": "수금"
}

export const sfastMap: Record<string, string> = {
  "1": "일반",
  "3": "급송",
  "5": "조조",
  "7": "야간",
  "8": "할증",
  "9": "과적",
  "0": "택배",
  A: "심야",
  B: "휴일",
  C: "납품",
  D: "대기",
  F: "눈비",
  "4": "독차",
  "6": "혼적",
  G: "할인",
  M: "마일",
  H: "우편",
  I: "행랑",
  J: "해외",
  K: "신문",
  Q: "퀵",
  N: "보관",
  O: "혹한",
  P: "상하차",
  R: "명절",
}

export const docMap: Record<string, string> = {
  "1": "편도",
  "3": "왕복",
  "5": "경유"
}

export const formatPhoneNumber = (phoneNumber: string | undefined): string => {
  if (!phoneNumber) return ""
  const numbersOnly = phoneNumber.toString().replace(/[^0-9]/g, "")
  if (numbersOnly.length >= 10 && numbersOnly.length <= 11) {
    if (/^01[016789]/.test(numbersOnly) || /^(02|0[3-9][0-9])/.test(numbersOnly)) return numbersOnly
  }
  return ""
}

export const getContactInfo = (order: Order, type: "start" | "dest") => {
  const phoneNumber = type === "start" ? order.start_telno : order.dest_telno
  const managerName = type === "start" ? order.charge_name : order.dest_charge
  const companyName = type === "start" ? order.s_start : order.s_dest
  const location = type === "start" ? order.start_location : order.dest_location
  const formattedPhone = formatPhoneNumber(phoneNumber)
  return {
    phoneNumber: formattedPhone,
    managerName: managerName || "담당자",
    displayName: companyName || location || (type === "start" ? "출발지" : "도착지"),
    isValidPhone: formattedPhone.length >= 10,
  }
}

export const normalizeOrderState = (state: string | OrderState): OrderState => {
  const textToCodeStateMap: Record<string, OrderState> = {
    접수: "10",
    배차: "11",
    배송: "12",
    운행: "12",
    운행중: "12",
    대기: "20",
    완료: "30",
    취소: "40",
    문의: "50",
    예약: "90",
  }

  if (state in orderStateMap) {
    return state as OrderState
  }

  if (state in textToCodeStateMap) {
    return textToCodeStateMap[state]
  }

  console.warn(`알 수 없는 상태: ${state}`)
  return "10"
}

export const getOrderTimeInfo = (order: Order, orderDetailData: Record<string, OrderDetailData>) => {
  const detail = orderDetailData[order.serial_number]
  return {
    allocation_time: detail?.allocation_time || order.allocation_time,
    pickup_time: detail?.pickup_time || order.pickup_time,
    complete_time: detail?.complete_time || order.complete_time,
    resolve_time: detail?.resolve_time || order.resolve_time,
  }
}