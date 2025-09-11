import type { Notification } from "@/lib/models"
import { getAuthToken } from "@/lib/auth-utils"

export async function broadcastNotification(notification: Notification) {
  try {
    const token = getAuthToken()
    if (!token) {
      console.error("No auth token found")
      throw new Error("Auth token not found")
    }

    const sseRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/notifications/sse/broadcast`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        notification: {
          ...notification,
          _id: notification._id?.toString(),
        },
      }),
    })

    if (!sseRes.ok) {
      const errorText = await sseRes.text()
      console.error("Failed to broadcast notification:", errorText)
      throw new Error("Failed to broadcast notification")
    } else {
      console.log("Notification broadcast successful")
    }
  } catch (broadcastError) {
    console.error("Error broadcasting notification:", broadcastError)
    throw broadcastError
  }
}

