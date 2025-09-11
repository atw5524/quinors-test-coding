import mongoose from "mongoose"
import type { ObjectId } from "mongodb"

// 기존 인터페이스 정의...

// User 인터페이스
export interface User {
  _id?: ObjectId
  name: string
  email: string
  password: string
  role: "admin" | "user"
  position?: string
  phone: string
  remainingLeaveDays: number
  image?: string
  notificationSettings?: NotificationSettings
  pushSubscription?: PushSubscription
  token?: string
  hireDate: Date
  lastYearRemainingLeaveDays: number
  currentYearLeaveDays: number
  totalLeaveDays: number
  lastUpdated: Date
  isActive: boolean // 추가된 필드
  adminName?: string // 추가된 부분
}

// NotificationSettings 인터페이스
export interface NotificationSettings {
  emailNotifications: boolean
  pushNotifications: boolean
  marketingEmails: boolean
  updatedAt: Date
}

// LeaveRequest 인터페이스
export interface LeaveRequest {
  _id?: ObjectId
  id?: string
  userId: ObjectId
  startDate: Date
  endDate: Date
  startTime?: string
  endTime?: string
  leaveType: "full" | "half"
  halfDayPeriod?: "오전" | "오후"
  reason?: string
  status: "pending" | "approved" | "rejected"
  createdAt: Date
  updatedAt: Date
  leaveCategory: "annual" | "special"
  specialLeaveType?: "경조사" | "예비군/민방위" | "기타"
  specialLeaveDetail?: string
  rejectionReason?: string
}

// Like 인터페이스
export interface Like {
  userId: ObjectId | string
  name: string
}

// Post 인터페이스
export interface Post {
  _id?: ObjectId
  id?: string
  author: {
    id: ObjectId | string
    name: string
    position?: string
    image?: string
  }
  content: string
  type: "notice" | "general"
  likes: Like[]
  comments: Comment[]
  isPinned: boolean
  createdAt: Date
  updatedAt: Date
  attachments?: Array<{ filename: string; url: string }>
}

// Comment 인터페이스
export interface Comment {
  _id?: ObjectId
  id?: string
  author: {
    id: ObjectId | string
    name: string
    position?: string
    image?: string
  }
  content: string
  createdAt: Date
  updatedAt: Date
  attachments?: Array<{ filename: string; url: string }>
}

// ProfileUpdateInput 인터페이스
export interface ProfileUpdateInput {
  name: string
  email: string
  position?: string
}

// PasswordUpdateInput 인터페이스
export interface PasswordUpdateInput {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

// ApiResponse 인터페이스
export interface ApiResponse<T = any> {
  success: boolean
  data?: T
  error?: string
}

// PushSubscription 인터페이스
export interface PushSubscription {
  endpoint: string
  keys: {
    p256dh: string
    auth: string
  }
}

// Event 인터페이스
export interface Event {
  _id?: ObjectId
  title: string
  description?: string
  date: string
  createdBy: ObjectId
  createdAt: string
  updatedAt: string
}

// Notification 인터페이스
export interface Notification {
  _id?: ObjectId
  userId: ObjectId | string
  title: string
  message: string
  isRead: boolean
  createdAt: Date
  type: "leave_request" | "event" | "post" | "general" | "leave_request_update"
  relatedId?: ObjectId | string
}

// FileResponse 인터페이스
export interface FileResponse {
  id: string
  name: string
  size: number
  mimeType: string
  uploadDate: string
  uploaderId: string
  uploaderName?: string
  filename: string
  originalName: string
  folderId?: string | null
}

// FileListResponse 인터페이스
export interface FileListResponse {
  success: boolean
  files: FileResponse[]
  error?: string
}

// FileUploadResponse 인터페이스
export interface FileUploadResponse {
  success: boolean
  file?: FileResponse
  error?: string
}

// FolderMetadata 인터페이스
export interface FolderMetadata {
  id: string
  name: string
  path: string
  createdBy: string
  parentId?: string | null
}

// SurchargeInfo 인터페이스 (이전에 추가한 내용)
export interface SurchargeInfo {
  _id?: string
  date: string
  type: string
  description: string
  createdAt: Date
  updatedAt: Date
}

// 거래처 등록 인터페이스 추가
export interface Company {
  id: string
  name: string
  user_id: string
  contact: string
  department: string
  manager: string
  address: {
    sido: string
    gugun: string
    dong: string
    detail: string
  }
}






// 기존 Mongoose 모델 정의
const userSchema = new mongoose.Schema<User>(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ["admin", "user"], default: "user" },
    position: String,
    phone: { type: String, required: true },
    remainingLeaveDays: { type: Number, default: 0 },
    image: String,
    notificationSettings: {
      emailNotifications: { type: Boolean, default: true },
      pushNotifications: { type: Boolean, default: true },
      marketingEmails: { type: Boolean, default: false },
      updatedAt: { type: Date, default: Date.now },
    },
    pushSubscription: {
      endpoint: String,
      keys: {
        p256dh: String,
        auth: String,
      },
    },
    token: String,
    hireDate: { type: Date, required: true },
    lastYearRemainingLeaveDays: { type: Number, default: 0 },
    currentYearLeaveDays: { type: Number, default: 0 },
    totalLeaveDays: { type: Number, default: 0 },
    lastUpdated: { type: Date, default: Date.now },
    isActive: { type: Boolean, default: true }, // 추가된 필드
  },
  { timestamps: true },
)

const leaveRequestSchema = new mongoose.Schema<LeaveRequest>(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    startTime: String,
    endTime: String,
    leaveType: { type: String, enum: ["full", "half"], required: true },
    halfDayPeriod: { type: String, enum: ["오전", "오후"] },
    reason: String,
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
    leaveCategory: { type: String, enum: ["annual", "special"], required: true },
    specialLeaveType: { type: String, enum: ["경조사", "예비군/민방위", "기타"] },
    specialLeaveDetail: String,
    rejectionReason: String,
  },
  { timestamps: true },
)

const postSchema = new mongoose.Schema<Post>(
  {
    author: {
      id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
      name: { type: String, required: true },
      position: String,
      image: String,
    },
    content: { type: String, required: true },
    type: { type: String, enum: ["notice", "general"], required: true },
    likes: [
      {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        name: String,
      },
    ],
    comments: [
      {
        author: {
          id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
          name: { type: String, required: true },
          position: String,
          image: String,
        },
        content: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
        updatedAt: { type: Date, default: Date.now },
        attachments: [{ filename: String, url: String }],
      },
    ],
    isPinned: { type: Boolean, default: false },
    attachments: [{ filename: String, url: String }],
  },
  { timestamps: true },
)

const eventSchema = new mongoose.Schema<Event>(
  {
    title: { type: String, required: true },
    description: String,
    date: { type: String, required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
)

const notificationSchema = new mongoose.Schema<Notification>(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    isRead: { type: Boolean, default: false },
    type: {
      type: String,
      enum: ["leave_request", "event", "post", "general", "leave_request_update"],
      required: true,
    },
    relatedId: mongoose.Schema.Types.ObjectId,
  },
  { timestamps: true },
)


// Surcharge 모델 스키마 정의
const SurchargeSchema = new mongoose.Schema(
  {
    date: {
      type: Date,
      required: true,
    },
    // types 필드를 명시적으로 문자열 배열로 정의
    types: {
      type: [String],
      required: true,
      default: undefined, // 기본값을 undefined로 설정하여 빈 배열이 자동으로 생성되지 않도록 함
    },
    // 이전 버전과의 호환성을 위해 type 필드 유지
    type: {
      type: String,
      required: false,
    },
    description: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }, // createdAt, updatedAt 자동 생성
)



// Mongoose 모델 정의 및 내보내기
export const User = mongoose.models.User || mongoose.model<User>("User", userSchema)
export const LeaveRequest =
  mongoose.models.LeaveRequest || mongoose.model<LeaveRequest>("LeaveRequest", leaveRequestSchema)
export const Post = mongoose.models.Post || mongoose.model<Post>("Post", postSchema)
export const Event = mongoose.models.Event || mongoose.model<Event>("Event", eventSchema)
export const Notification =
  mongoose.models.Notification || mongoose.model<Notification>("Notification", notificationSchema)
  export const Surcharge = mongoose.models.Surcharge || mongoose.model("Surcharge", SurchargeSchema)


