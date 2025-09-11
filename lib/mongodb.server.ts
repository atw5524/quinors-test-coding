import { MongoClient, type Db, type Collection } from "mongodb"
import mongoose from "mongoose"

if (!process.env.MONGODB_URI) {
  throw new Error("Please add your Mongo URI to .env.local")
}

const uri = process.env.MONGODB_URI
const options = {}

let client: MongoClient
let clientPromise: Promise<MongoClient>

declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined
  var _mongooseConnection: Promise<typeof mongoose> | undefined
}

if (process.env.NODE_ENV === "development") {
  if (!global._mongoClientPromise) {
    client = new MongoClient(uri, options)
    global._mongoClientPromise = client.connect()
  }
  clientPromise = global._mongoClientPromise

  if (!global._mongooseConnection) {
    global._mongooseConnection = mongoose.connect(uri, {
      serverSelectionTimeoutMS: 20000,
      socketTimeoutMS: 45000,
      connectTimeoutMS: 30000,
    })
  }
} else {
  client = new MongoClient(uri, options)
  clientPromise = client.connect()
  mongoose.connect(uri, {
    serverSelectionTimeoutMS: 20000,
    socketTimeoutMS: 45000,
    connectTimeoutMS: 30000,
  })
}

export default clientPromise

export async function connectToDatabase(): Promise<{ client: MongoClient; db: Db }> {
  try {
    const client = await clientPromise
    const db = client.db(process.env.MONGODB_DB || "employee_management")

    // Ensure Mongoose is connected
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 20000,
        socketTimeoutMS: 45000,
        connectTimeoutMS: 30000,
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

// SMS 인증 코드 저장
export async function saveVerificationCode(userId: string, code: string, expiryMinutes = 10): Promise<string> {
  try {
    const { db } = await connectToDatabase()
    const expiryTime = new Date(Date.now() + expiryMinutes * 60 * 1000)

    const result = await db.collection("verification_codes").insertOne({
      userId,
      code,
      expiryTime,
      createdAt: new Date(),
      isUsed: false,
      purpose: "token_generation",
    })

    return result.insertedId.toString()
  } catch (error) {
    console.error("Error saving verification code:", error)
    throw new Error("Failed to save verification code")
  }
}

// SMS 인증 코드 검증
export async function verifyCode(userId: string, code: string): Promise<boolean> {
  try {
    const { db } = await connectToDatabase()
    const now = new Date()

    // 유효한 인증 코드 찾기 (만료되지 않고, 사용되지 않은 코드)
    const verificationCode = await db.collection("verification_codes").findOne({
      userId,
      code,
      expiryTime: { $gt: now },
      isUsed: false,
      purpose: "token_generation",
    })

    if (!verificationCode) {
      return false
    }

    // 코드를 사용됨으로 표시
    await db
      .collection("verification_codes")
      .updateOne({ _id: verificationCode._id }, { $set: { isUsed: true, usedAt: now } })

    return true
  } catch (error) {
    console.error("Error verifying code:", error)
    return false
  }
}
