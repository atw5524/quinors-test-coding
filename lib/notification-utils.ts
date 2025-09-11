import { connectEventDB } from "@/lib/mongodb"
import { ObjectId } from "mongodb"
import type { Notification } from "@/lib/models"
import webpush from "web-push"

// Web Push 설정
webpush.setVapidDetails(
  "mailto:your-email@example.com",
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
  process.env.VAPID_PRIVATE_KEY!,
)

export async function createNotification({
  userId,
  type,
  title,
  message,
  relatedId,
}: {
  userId: string
  type: "event" | "leave_request" | "post" | "general"
  title: string
  message: string
  relatedId?: string
}): Promise<Notification> {
  try {
    const eventsCollection = await connectEventDB()

    const notification = {
      userId: new ObjectId(userId),
      type,
      title,
      message,
      relatedId: relatedId ? new ObjectId(relatedId) : undefined,
      isRead: false,
      createdAt: new Date(),
    }

    const result = await eventsCollection.insertOne(notification)
    console.log("Created notification:", { id: result.insertedId, userId, type, title })

    return {
      ...notification,
      _id: result.insertedId,
    }
  } catch (error) {
    console.error("Error creating notification:", error)
    throw error
  }
}

export async function createAdminNotifications({
  type,
  title,
  message,
  relatedId,
}: {
  type: "event" | "leave_request" | "post" | "general"
  title: string
  message: string
  relatedId?: string
}): Promise<void> {
  try {
    const eventsCollection = await connectEventDB()
    const admins = await eventsCollection.find({ role: "admin" }).toArray()

    for (const admin of admins) {
      await createNotification({
        userId: admin._id.toString(),
        type,
        title,
        message,
        relatedId,
      })
    }

    console.log(`Created notifications for ${admins.length} admins`)
  } catch (error) {
    console.error("Error creating admin notifications:", error)
    throw error
  }
}

export async function sendWebPushNotification(
  subscription: webpush.PushSubscription,
  title: string,
  body: string,
  relatedId?: string,
) {
  try {
    await webpush.sendNotification(
      subscription,
      JSON.stringify({
        title,
        body,
        data: {
          relatedId,
        },
      }),
    )
    console.log("Web Push notification sent successfully")
  } catch (error) {
    if (error instanceof webpush.WebPushError && error.statusCode === 410) {
      console.log("Push subscription has expired or is no longer valid")
      // The calling function will handle removing the invalid subscription
      throw error
    } else {
      console.error("Error sending web push notification:", error)
      throw error
    }
  }
}

export async function markNotificationAsRead(notificationId: string, userId: string) {
  try {
    const eventsCollection = await connectEventDB()

    const result = await eventsCollection.updateOne(
      { _id: new ObjectId(notificationId), userId: new ObjectId(userId) },
      { $set: { isRead: true } },
    )

    if (result.modifiedCount === 0) {
      throw new Error("Notification not found or not authorized")
    }

    console.log(`Marked notification ${notificationId} as read for user ${userId}`)
  } catch (error) {
    console.error("Error marking notification as read:", error)
    throw error
  }
}

export async function getUnreadNotificationsCount(userId: string): Promise<number> {
  try {
    const eventsCollection = await connectEventDB()

    const count = await eventsCollection.countDocuments({
      userId: new ObjectId(userId),
      isRead: false,
    })

    return count
  } catch (error) {
    console.error("Error getting unread notifications count:", error)
    throw error
  }
}

