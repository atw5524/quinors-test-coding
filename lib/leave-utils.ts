import type { ObjectId } from "mongodb"
import clientPromise from "@/lib/mongodb"
import type { User } from "@/lib/models"

interface LeaveInfo {
  totalLeaveDays: number
  currentYearLeaveDays: number
  lastYearRemainingLeaveDays: number
  remainingLeaveDays: number
}

export function calculateLeaveDays(currentRemainingLeaveDays: number, manualInput?: LeaveInfo): LeaveInfo {
  if (manualInput) {
    return manualInput
  }

  // 기본값 설정
  return {
    totalLeaveDays: currentRemainingLeaveDays,
    currentYearLeaveDays: currentRemainingLeaveDays,
    lastYearRemainingLeaveDays: 0,
    remainingLeaveDays: currentRemainingLeaveDays,
  }
}

export async function updateUserLeave(userId: ObjectId, manualInput?: Partial<LeaveInfo>): Promise<LeaveInfo> {
  const client = await clientPromise
  const db = client.db("employee_management")
  const user = await db.collection<User>("users").findOne({ _id: userId })

  if (!user) {
    throw new Error("User not found")
  }

  const now = new Date()
  let leaveInfo: LeaveInfo

  // 현재 사용자의 연차 정보를 기본값으로 사용
  const currentLeaveInfo = {
    totalLeaveDays: user.totalLeaveDays,
    currentYearLeaveDays: user.currentYearLeaveDays,
    lastYearRemainingLeaveDays: user.lastYearRemainingLeaveDays,
    remainingLeaveDays: user.remainingLeaveDays,
  }

  // manualInput의 값이 있으면 그 값을 사용하고, 없으면 현재 값을 사용
  leaveInfo = {
    totalLeaveDays: manualInput?.totalLeaveDays ?? currentLeaveInfo.totalLeaveDays,
    currentYearLeaveDays: manualInput?.currentYearLeaveDays ?? currentLeaveInfo.currentYearLeaveDays,
    lastYearRemainingLeaveDays: manualInput?.lastYearRemainingLeaveDays ?? currentLeaveInfo.lastYearRemainingLeaveDays,
    remainingLeaveDays: manualInput?.remainingLeaveDays ?? currentLeaveInfo.remainingLeaveDays,
  }

  // 사용자 연차 정보 업데이트
  await db.collection<User>("users").updateOne(
    { _id: userId },
    {
      $set: {
        currentYearLeaveDays: leaveInfo.currentYearLeaveDays,
        lastYearRemainingLeaveDays: leaveInfo.lastYearRemainingLeaveDays,
        totalLeaveDays: leaveInfo.totalLeaveDays,
        remainingLeaveDays: leaveInfo.remainingLeaveDays,
        lastUpdated: now,
      },
    },
  )

  return leaveInfo
}

