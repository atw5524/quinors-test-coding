import { MongoClient, type Db, type Collection, type MongoClientOptions } from "mongodb"
import mongoose from "mongoose"

if (!process.env.MONGODB_URI) {
  throw new Error('Invalid/Missing environment variable: "MONGODB_URI"')
}

const uri = process.env.MONGODB_URI
const options: MongoClientOptions = {
  // 클라이언트 사이드 암호화 비활성화
  autoEncryption: undefined,
}

let client: MongoClient
let clientPromise: Promise<MongoClient>

declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined
  var _mongooseConnection: Promise<typeof mongoose> | undefined
}

if (process.env.NODE_ENV === "development") {
  // 개발 환경에서는 글로벌 변수를 사용하여 연결 재사용
  const globalWithMongo = global as typeof globalThis & {
    _mongoClientPromise?: Promise<MongoClient>
  }

  if (!globalWithMongo._mongoClientPromise) {
    client = new MongoClient(uri, options)
    globalWithMongo._mongoClientPromise = client.connect()
  }
  clientPromise = globalWithMongo._mongoClientPromise

  if (!global._mongooseConnection) {
    global._mongooseConnection = mongoose.connect(uri, {
      serverSelectionTimeoutMS: 20000,
      socketTimeoutMS: 45000,
      connectTimeoutMS: 30000,
      maxPoolSize: 10,
      minPoolSize: 5,
      maxIdleTimeMS: 30000,
      bufferCommands: false,
      // bufferMaxEntries 제거 (더 이상 지원되지 않음)
    })
  }
} else {
  // 프로덕션 환경에서는 새 클라이언트 생성
  client = new MongoClient(uri, options)
  clientPromise = client.connect()
  mongoose.connect(uri, {
    serverSelectionTimeoutMS: 20000,
    socketTimeoutMS: 45000,
    connectTimeoutMS: 30000,
    maxPoolSize: 10,
    minPoolSize: 5,
    maxIdleTimeMS: 30000,
    bufferCommands: false,
    // bufferMaxEntries 제거
  })
}

export default clientPromise

export async function connectToDatabase(): Promise<{ client: MongoClient; db: Db }> {
  try {
    const client = await clientPromise
    const db = client.db("employee_management")

    // Ensure Mongoose is connected
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 20000,
        socketTimeoutMS: 45000,
        connectTimeoutMS: 30000,
        maxPoolSize: 10,
        minPoolSize: 5,
        maxIdleTimeMS: 30000,
        bufferCommands: false,
        // bufferMaxEntries 제거
      })
    }

    console.log("Connected to MongoDB")
    return { client, db }
  } catch (error) {
    console.error("Failed to connect to the database:", error)
    throw new Error("Database connection failed")
  }
}

// 이벤트 관리를 위한 데이터베이스 연결
export async function connectEventDB(): Promise<Collection> {
  try {
    const { db } = await connectToDatabase()
    return db.collection("events")
  } catch (error) {
    console.error("Failed to connect to the events collection:", error)
    throw new Error("Events collection connection failed")
  }
}

// 알림 관리를 위한 데이터베이스 연결
export async function connectNotificationDB(): Promise<Collection> {
  try {
    const { db } = await connectToDatabase()
    return db.collection("notifications")
  } catch (error) {
    console.error("Failed to connect to the notifications collection:", error)
    throw new Error("Notifications collection connection failed")
  }
}

// 파일 업로드 관리를 위한 데이터베이스 연결
export async function connectFileDB(): Promise<Db> {
  const client = await clientPromise
  return client.db("employee_management")
}

export async function connectDB() {
  const { db } = await connectToDatabase()
  return db
}

// 토큰 관리를 위한 데이터베이스 연결
export async function connectTokenDB(): Promise<Collection> {
  try {
    const { db } = await connectToDatabase()
    return db.collection("tokens")
  } catch (error) {
    console.error("Failed to connect to the tokens collection:", error)
    throw new Error("Tokens collection connection failed")
  }
}

// 토큰 로그 관리를 위한 데이터베이스 연결
export async function connectTokenLogDB(): Promise<Collection> {
  try {
    const { db } = await connectToDatabase()
    return db.collection("token_logs")
  } catch (error) {
    console.error("Failed to connect to the token logs collection:", error)
    throw new Error("Token logs collection connection failed")
  }
}

// 데이터베이스와 컬렉션에 쉽게 접근하기 위한 헬퍼 함수
export async function getCollection(collectionName: string): Promise<Collection> {
  try {
    const { db } = await connectToDatabase()
    return db.collection(collectionName)
  } catch (error) {
    console.error(`Failed to connect to the ${collectionName} collection:`, error)
    throw new Error(`${collectionName} collection connection failed`)
  }
}

// 할증 정보 관리를 위한 데이터베이스 연결
export async function connectSurchargeDB(): Promise<Collection> {
  try {
    const { db } = await connectToDatabase()
    return db.collection("surcharges")
  } catch (error) {
    console.error("Failed to connect to the surcharges collection:", error)
    throw new Error("Surcharges collection connection failed")
  }
}

// ===== 경로 정보 관리를 위한 새로운 함수들 =====
// 경로 정보 관리를 위한 데이터베이스 연결
export async function connectRouteDB(): Promise<Collection> {
  try {
    const { db } = await connectToDatabase()
    return db.collection("routes")
  } catch (error) {
    console.error("Failed to connect to the routes collection:", error)
    throw new Error("Routes collection connection failed")
  }
}

// 경로 정보 저장
export async function saveRouteInfo(routeData: {
  orderId: string
  startCoords: { lat: number; lng: number }
  destinationCoords: { lat: number; lng: number }
  riderCoords?: { lat: number; lng: number }
  totalDistance?: number
  totalDuration?: number
  remainingDistance?: number
  remainingDuration?: number
  routePath?: Array<{ lat: number; lng: number }>
  status?: "pending" | "calculated" | "in_transit" | "completed" | "error"
}): Promise<string> {
  try {
    const routesCollection = await connectRouteDB()
    const result = await routesCollection.insertOne({
      ...routeData,
      createdAt: new Date(),
      updatedAt: new Date(),
      status: routeData.status || "pending",
    })

    return result.insertedId.toString()
  } catch (error) {
    console.error("Error saving route info to database:", error)
    throw new Error("Failed to save route info to database")
  }
}

// 경로 정보 조회
export async function getRouteInfo(orderId: string) {
  try {
    const routesCollection = await connectRouteDB()
    return await routesCollection.findOne({ orderId })
  } catch (error) {
    console.error("Error getting route info:", error)
    throw new Error("Failed to get route info")
  }
}

// 경로 정보 업데이트
export async function updateRouteInfo(orderId: string, updateData: any) {
  try {
    const routesCollection = await connectRouteDB()
    return await routesCollection.updateOne(
      { orderId },
      {
        $set: {
          ...updateData,
          updatedAt: new Date(),
        },
      },
    )
  } catch (error) {
    console.error("Error updating route info:", error)
    throw new Error("Failed to update route info")
  }
}

// 라이더 위치 업데이트
export async function updateRiderLocation(orderId: string, riderCoords: { lat: number; lng: number }) {
  try {
    const routesCollection = await connectRouteDB()
    return await routesCollection.updateOne(
      { orderId },
      {
        $set: {
          riderCoords,
          updatedAt: new Date(),
        },
      },
    )
  } catch (error) {
    console.error("Error updating rider location:", error)
    throw new Error("Failed to update rider location")
  }
}

// 진행 중인 배송 경로들 조회
export async function getInTransitRoutes() {
  try {
    const routesCollection = await connectRouteDB()
    return await routesCollection
      .find({
        status: "in_transit",
        riderCoords: { $exists: true },
      })
      .toArray()
  } catch (error) {
    console.error("Error getting in-transit routes:", error)
    throw new Error("Failed to get in-transit routes")
  }
}

// 오래된 경로 정보 정리
export async function cleanupOldRoutes(daysOld = 7) {
  try {
    const routesCollection = await connectRouteDB()
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - daysOld)

    return await routesCollection.deleteMany({
      createdAt: { $lt: cutoffDate },
      status: { $in: ["completed", "error"] },
    })
  } catch (error) {
    console.error("Error cleaning up old routes:", error)
    throw new Error("Failed to cleanup old routes")
  }
}

// 토큰 관련 헬퍼 함수
export async function saveToken(tokenData: {
  token: string
  expiryTime: number
  generatedBy?: string
  description?: string
  provider?: string
}): Promise<string> {
  try {
    const tokensCollection = await connectTokenDB()
    const result = await tokensCollection.insertOne({
      ...tokenData,
      generatedAt: Date.now(),
      isActive: true,
      provider: tokenData.provider || "insung",
    })

    // 토큰 생성 로그 저장
    await logTokenAction({
      tokenId: result.insertedId.toString(),
      action: "created",
      performedBy: tokenData.generatedBy || "system",
    })

    return result.insertedId.toString()
  } catch (error) {
    console.error("Error saving token to database:", error)
    throw new Error("Failed to save token to database")
  }
}

// 최신 활성 토큰 가져오기
export async function getLatestActiveToken() {
  try {
    const tokensCollection = await connectTokenDB()
    const now = Date.now()

    return await tokensCollection.findOne({ expiryTime: { $gt: now }, isActive: true }, { sort: { generatedAt: -1 } })
  } catch (error) {
    console.error("Error getting latest active token:", error)
    throw new Error("Failed to get latest active token")
  }
}

// 토큰 사용 로그 저장
export async function logTokenAction(logData: {
  tokenId: string
  action: "created" | "used" | "expired" | "invalidated"
  performedBy?: string
  details?: any
  ipAddress?: string
  userAgent?: string
}) {
  try {
    const tokenLogsCollection = await connectTokenLogDB()
    await tokenLogsCollection.insertOne({
      ...logData,
      performedAt: Date.now(),
    })
    return true
  } catch (error) {
    console.error("Error logging token action:", error)
    // 로그 저장 실패는 치명적이지 않으므로 에러를 던지지 않음
    return false
  }
}

// Mongoose 스키마 정의 (선택적으로 사용)
if (typeof window === "undefined" && mongoose.models.Token === undefined) {
  const TokenSchema = new mongoose.Schema(
    {
      token: { type: String, required: true },
      expiryTime: { type: Number, required: true },
      generatedBy: { type: String, default: "system" },
      generatedAt: { type: Date, default: Date.now },
      isActive: { type: Boolean, default: true },
      provider: { type: String, default: "insung" },
      description: { type: String },
    },
    { timestamps: true },
  )

  mongoose.model("Token", TokenSchema)
}

if (typeof window === "undefined" && mongoose.models.TokenLog === undefined) {
  const TokenLogSchema = new mongoose.Schema(
    {
      tokenId: { type: String, required: true },
      action: { type: String, required: true, enum: ["created", "used", "expired", "invalidated"] },
      performedBy: { type: String },
      performedAt: { type: Date, default: Date.now },
      details: { type: Object },
      ipAddress: { type: String },
      userAgent: { type: String },
    },
    { timestamps: true },
  )

  mongoose.model("TokenLog", TokenLogSchema)
}

// ===== 경로 정보를 위한 새로운 Mongoose 스키마 =====
if (typeof window === "undefined" && mongoose.models.RouteInfo === undefined) {
  const RouteInfoSchema = new mongoose.Schema(
    {
      orderId: { type: String, required: true, unique: true },
      startCoords: {
        lat: { type: Number, required: true },
        lng: { type: Number, required: true },
      },
      destinationCoords: {
        lat: { type: Number, required: true },
        lng: { type: Number, required: true },
      },
      riderCoords: {
        lat: { type: Number },
        lng: { type: Number },
      },
      totalDistance: { type: Number }, // 미터 단위
      totalDuration: { type: Number }, // 초 단위
      remainingDistance: { type: Number }, // 미터 단위
      remainingDuration: { type: Number }, // 초 단위
      routePath: [
        {
          lat: { type: Number },
          lng: { type: Number },
        },
      ],
      status: {
        type: String,
        enum: ["pending", "calculated", "in_transit", "completed", "error"],
        default: "pending",
      },
      lastCalculated: { type: Date },
      smsNotificationSent: { type: Boolean, default: false },
      nearDestinationNotified: { type: Boolean, default: false },
    },
    { timestamps: true },
  )

  // 인덱스 생성
  RouteInfoSchema.index({ orderId: 1 })
  RouteInfoSchema.index({ status: 1 })
  RouteInfoSchema.index({ createdAt: 1 })

  mongoose.model("RouteInfo", RouteInfoSchema)
}

// Mongoose 모델 내보내기 (서버 사이드에서만)
export const TokenModel = typeof window === "undefined" ? mongoose.models.Token || mongoose.model("Token") : null
export const TokenLogModel =
  typeof window === "undefined" ? mongoose.models.TokenLog || mongoose.model("TokenLog") : null
export const RouteInfoModel =
  typeof window === "undefined" ? mongoose.models.RouteInfo || mongoose.model("RouteInfo") : null
