"use client"

import { useState, useCallback } from "react"

// Token modal state - using a simple event system since this is used across components
type TokenErrorHandler = (message: string) => void
const tokenErrorHandlers: TokenErrorHandler[] = []

// Add a handler function
export function addTokenErrorHandler(handler: TokenErrorHandler): () => void {
  tokenErrorHandlers.push(handler)
  return () => {
    const index = tokenErrorHandlers.indexOf(handler)
    if (index !== -1) {
      tokenErrorHandlers.splice(index, 1)
    }
  }
}

// Trigger all handlers
export function notifyTokenError(message: string): void {
  tokenErrorHandlers.forEach((handler) => handler(message))
}

// Hook for components to use
export function useTokenError() {
  const [isTokenErrorModalOpen, setIsTokenErrorModalOpen] = useState(false)
  const [tokenErrorMessage, setTokenErrorMessage] = useState("")

  const handleTokenError = useCallback((message: string) => {
    setTokenErrorMessage(message)
    setIsTokenErrorModalOpen(true)
  }, [])

  const closeTokenErrorModal = useCallback(() => {
    setIsTokenErrorModalOpen(false)
  }, [])

  return {
    isTokenErrorModalOpen,
    tokenErrorMessage,
    handleTokenError,
    closeTokenErrorModal,
    // 추가: setter 함수들도 반환
    setIsTokenErrorModalOpen,
    setTokenErrorMessage,
  }
}

// Token request tracking variables
let isTokenRequestInProgress = false
let tokenRequestPromise: Promise<string> | null = null

/**
 * Invalidate the token cache and notify any error handlers
 */
export function invalidateTokenCache(): void {
  // 콘솔 로그 제거
  // console.log("Token invalidation should be handled by admin")
  isTokenRequestInProgress = false
  tokenRequestPromise = null

  // 모든 핸들러에게 알림
  notifyTokenError("토큰이 무효화되었습니다. 관리자에게 문의하여 새 토큰을 생성해주세요.")
}

/**
 * Generate a new token (only for admin users)
 */
export async function generateNewToken(): Promise<string> {
  try {
    const response = await fetch("/api/admin/token/generate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-cache",
      },
    })

    if (!response.ok) {
      const data = await response.json()
      throw new Error(data.error || "Failed to generate new token")
    }

    const data = await response.json()
    return data.token
  } catch (error) {
    console.error("Failed to generate new token:", error)
    throw error
  }
}

/**
 * Check if the current user has admin privileges
 */
export async function hasAdminPrivileges(): Promise<boolean> {
  try {
    const response = await fetch("/api/admin/auth/check-admin")
    if (!response.ok) return false
    const data = await response.json()
    return data.isAdmin === true
  } catch (error) {
    console.error("Error checking admin privileges:", error)
    return false
  }
}

/**
 * Get token from the database - always fetches the latest token
 */
export async function getToken(): Promise<string> {
  // If there's already a request in progress, return that Promise
  if (isTokenRequestInProgress && tokenRequestPromise) {
    console.log("Token request already in progress, reusing existing promise")
    return tokenRequestPromise
  }

  // Set token request state
  isTokenRequestInProgress = true

  // Fetch token from server
  tokenRequestPromise = (async () => {
    try {
      console.log("Fetching token from database via API")
      const response = await fetch("/api/token", {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-cache, no-store, must-revalidate",
          Pragma: "no-cache",
          Expires: "0",
        },
        // Set timeout
        signal: AbortSignal.timeout(10000), // 10-second timeout
      })

      if (!response.ok) {
        // Token is missing or expired
        if (response.status === 401 || response.status === 403 || response.status === 404) {
          const errorMsg = "토큰이 없거나 만료되었습니다. 관리자에게 문의하여 새 토큰을 생성해주세요."
          notifyTokenError(errorMsg)
          throw new Error(errorMsg)
        }
        throw new Error(`Failed to fetch token: ${response.status}`)
      }

      const data = await response.json()

      if (!data.token) {
        const errorMsg = "서버에서 토큰을 반환하지 않았습니다."
        notifyTokenError(errorMsg)
        throw new Error(errorMsg)
      }

      console.log("Successfully fetched token from database")
      return data.token
    } catch (error) {
      // 콘솔 로그 제거
      // console.error("Error fetching token:", error);
      const errorMsg =
        error instanceof Error ? error.message : "유효한 토큰이 없습니다. 관리자에게 문의하여 새 토큰을 생성해주세요."

      // Notify all token error handlers
      notifyTokenError(errorMsg)

      // Create a specific error type
      const tokenError = new Error(errorMsg)
      tokenError.name = "TokenError"
      throw tokenError
    } finally {
      // Reset token request state
      isTokenRequestInProgress = false
      tokenRequestPromise = null
    }
  })()

  return tokenRequestPromise
}
