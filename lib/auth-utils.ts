import type { NextRequest } from "next/server"
import { verify, type JwtPayload } from "jsonwebtoken"
import { cookies } from "next/headers"

const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key"

interface AuthUser extends JwtPayload {
  userId: string
  email: string
  role: string
  name?: string
  userName?: string
}

interface User {
  id: string
  email: string
  role: string
  name?: string
}

export async function verifyAuth(request: NextRequest | { headers: { authorization?: string } }): Promise<User | null> {
  try {
    let token: string | undefined

    if ("headers" in request) {
      if ("entries" in request.headers) {
        token = request.headers.get("Authorization")?.split(" ")[1]
      } else {
        token = request.headers.authorization?.split(" ")[1]
      }
    }

    if (!token) {
      const cookieStore = cookies()
      token =
        cookieStore.get("jwt-token")?.value || cookieStore.get("token")?.value || cookieStore.get("auth-token")?.value
    }

    if (!token && "nextUrl" in request) {
      token = request.nextUrl.searchParams.get("token") || undefined
    }

    if (!token) {
      throw new Error("Token not found")
    }

    const decoded = verify(token, JWT_SECRET) as AuthUser

    // Ensure we return the user name if it exists in the token
    return {
      id: decoded.userId,
      email: decoded.email,
      role: decoded.role,
      name: decoded.name || decoded.userName || decoded.email.split("@")[0], // 이름이 없을 경우 이메일에서 아이디 부분 사용
    }
  } catch (error) {
    console.error("Auth error:", error)
    return null
  }
}

export function getAuthToken(): string | null {
  try {
    const cookieStore = cookies()
    return (
      cookieStore.get("jwt-token")?.value ||
      cookieStore.get("token")?.value ||
      cookieStore.get("auth-token")?.value ||
      null
    )
  } catch (error) {
    console.error("Error getting auth token:", error)
    return null
  }
}

