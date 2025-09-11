import mongoose from "mongoose"
import type { ObjectId } from "mongodb"

export interface User {
  _id?: ObjectId
  name: string
  email: string
  role: "admin" | "user"
  position?: string
  department?: string
  phone?: string
}

export type ActivityType =
  | "leave_request"
  | "leave_approved"
  | "leave_rejected"
  | "user_created"
  | "user_updated"
  | "user_deleted"
  | "settings_updated"

export interface Activity {
  _id?: ObjectId
  type: ActivityType
  timestamp: Date
  details?: string
  userId?: ObjectId
  adminId?: ObjectId
  leaveRequestId?: ObjectId
  status?: string
  message?: string
}

const activitySchema = new mongoose.Schema({
  type: {
    type: String,
    required: true,
    enum: [
      "leave_request",
      "leave_approved",
      "leave_rejected",
      "user_created",
      "user_updated",
      "user_deleted",
      "settings_updated",
    ],
  },
  timestamp: {
    type: Date,
    required: true,
    default: Date.now,
  },
  details: String,
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
  },
  adminId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
  },
  leaveRequestId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "LeaveRequest",
  },
  status: String,
  message: String,
})

export const Activity = mongoose.models.Activity || mongoose.model("Activity", activitySchema)

