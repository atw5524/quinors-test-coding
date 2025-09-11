import webpush from "web-push"

export const VAPID_DETAILS = {
  setVapidDetails: (subject: string, publicKey: string, privateKey: string) => {
    webpush.setVapidDetails(subject, publicKey, privateKey)
  },
  sendNotification: (subscription: webpush.PushSubscription, payload: string) => {
    return webpush.sendNotification(subscription, payload)
  },
}

