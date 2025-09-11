import { connectToDatabase } from "./mongodb"
import type { RouteInfo } from "../models/RouteInfo"

interface Coordinates {
  lng: number
  lat: number
}

interface RouteData {
  orderId: string
  startCoordinates: Coordinates
  destCoordinates: Coordinates
  riderCoordinates?: Coordinates
  totalDistance?: number
  totalDuration?: number
  remainingDistance?: number
  remainingDuration?: number
  routePath?: Coordinates[]
  status?: string
  lastCalculated?: Date
  smsNotificationSent?: boolean
  nearDestinationNotified?: boolean
}

// 서버 사이드에서만 사용되는 라우트 서비스
export class RouteService {
  /**
   * 경로 정보 저장
   */
  static async saveRoute(orderId: string, routeData: any): Promise<boolean> {
    // MongoDB 저장 로직은 API 라우트에서 처리
    return true
  }

  /**
   * 경로 정보 조회
   */
  static async getRoute(orderId: string): Promise<RouteInfo | null> {
    // MongoDB 조회 로직은 API 라우트에서 처리
    return null
  }

  /**
   * 경로 계산 (카카오 모빌리티 API 사용)
   */
  static async calculateRoute(
    startLat: number,
    startLng: number,
    destLat: number,
    destLng: number,
    riderLat?: number,
    riderLng?: number,
  ): Promise<{
    distance: number
    duration: number
    remainingDistance: number
    remainingDuration: number
  }> {
    // 실제 경로 계산 로직은 API 라우트에서 처리
    return {
      distance: 0,
      duration: 0,
      remainingDistance: 0,
      remainingDuration: 0,
    }
  }

  /**
   * 라이더 위치 업데이트
   */
  static async updateRiderLocation(orderId: string, riderCoordinates: Coordinates): Promise<RouteInfo | null> {
    try {
      const { db } = await connectToDatabase()
      const collection = db.collection<RouteInfo>("routes")

      console.log(`[RouteService] 라이더 위치 업데이트 시작 - 주문 ${orderId}`)

      // 기존 경로 정보 조회
      const existingRoute = await collection.findOne({ orderId })

      if (!existingRoute) {
        console.log(`[RouteService] 경로 정보 없음 - 주문 ${orderId}`)
        return null
      }

      // 라이더 위치와 남은 거리/시간 재계산
      let remainingDistance = 0
      let remainingDuration = 0

      if (existingRoute.destCoordinates) {
        try {
          const remainingRoute = await this.callKakaoDirectionsAPI(riderCoordinates, existingRoute.destCoordinates)
          remainingDistance = remainingRoute.totalDistance
          remainingDuration = remainingRoute.totalDuration
        } catch (error) {
          console.warn(`[RouteService] 남은 경로 계산 실패, 직선거리 사용 - 주문 ${orderId}:`, error)
          remainingDistance = this.calculateStraightLineDistance(riderCoordinates, existingRoute.destCoordinates)
          remainingDuration = Math.round((remainingDistance / 30) * 60) // 30km/h 가정
        }
      }

      // 라이더 위치 및 남은 거리/시간 업데이트
      const updateResult = await collection.updateOne(
        { orderId },
        {
          $set: {
            riderCoordinates,
            remainingDistance,
            remainingDuration,
            updatedAt: new Date(),
            lastCalculated: new Date(),
          },
        },
      )

      if (updateResult.modifiedCount === 0) {
        console.warn(`[RouteService] 라이더 위치 업데이트 실패 - 주문 ${orderId}`)
        return null
      }

      // 업데이트된 경로 정보 반환
      const updatedRoute = await collection.findOne({ orderId })

      console.log(`[RouteService] 라이더 위치 업데이트 완료 - 주문 ${orderId}:`, {
        riderCoordinates,
        remainingDistance,
        remainingDuration,
      })

      return updatedRoute
    } catch (error) {
      console.error(`[RouteService] 라이더 위치 업데이트 오류 - 주문 ${orderId}:`, error)
      throw new Error(`라이더 위치 업데이트 실패: ${error instanceof Error ? error.message : "Unknown error"}`)
    }
  }

  /**
   * 경로 상태 업데이트
   */
  static async updateRouteStatus(orderId: string, status: RouteInfo["status"]): Promise<RouteInfo | null> {
    try {
      const { db } = await connectToDatabase()
      const collection = db.collection<RouteInfo>("routes")

      console.log(`[RouteService] 경로 상태 업데이트 시작 - 주문 ${orderId}, 상태: ${status}`)

      const updateResult = await collection.updateOne(
        { orderId },
        {
          $set: {
            status,
            updatedAt: new Date(),
          },
        },
      )

      if (updateResult.modifiedCount === 0) {
        console.warn(`[RouteService] 경로 상태 업데이트 실패 - 주문 ${orderId}`)
        return null
      }

      // 업데이트된 경로 정보 반환
      const updatedRoute = await collection.findOne({ orderId })

      console.log(`[RouteService] 경로 상태 업데이트 완료 - 주문 ${orderId}`)

      return updatedRoute
    } catch (error) {
      console.error(`[RouteService] 경로 상태 업데이트 오류 - 주문 ${orderId}:`, error)
      throw new Error(`경로 상태 업데이트 실패: ${error instanceof Error ? error.message : "Unknown error"}`)
    }
  }

  /**
   * SMS 알림 상태 업데이트
   */
  static async updateSMSNotificationStatus(
    orderId: string,
    type: "sent" | "nearDestination",
  ): Promise<RouteInfo | null> {
    try {
      const { db } = await connectToDatabase()
      const collection = db.collection<RouteInfo>("routes")

      console.log(`[RouteService] SMS 알림 상태 업데이트 시작 - 주문 ${orderId}, 타입: ${type}`)

      const updateData = type === "sent" ? { smsNotificationSent: true } : { nearDestinationNotified: true }

      const updateResult = await collection.updateOne(
        { orderId },
        {
          $set: {
            ...updateData,
            updatedAt: new Date(),
          },
        },
      )

      if (updateResult.modifiedCount === 0) {
        console.warn(`[RouteService] SMS 알림 상태 업데이트 실패 - 주문 ${orderId}`)
        return null
      }

      // 업데이트된 경로 정보 반환
      const updatedRoute = await collection.findOne({ orderId })

      console.log(`[RouteService] SMS 알림 상태 업데이트 완료 - 주문 ${orderId}`)

      return updatedRoute
    } catch (error) {
      console.error(`[RouteService] SMS 알림 상태 업데이트 오류 - 주문 ${orderId}:`, error)
      throw new Error(`SMS 알림 상태 업데이트 실패: ${error instanceof Error ? error.message : "Unknown error"}`)
    }
  }

  /**
   * 활성 경로들 조회 (운행중인 주문들)
   */
  static async getActiveRoutes(): Promise<RouteInfo[]> {
    try {
      const { db } = await connectToDatabase()
      const collection = db.collection<RouteInfo>("routes")

      console.log("[RouteService] 활성 경로 조회 시작")

      const activeRoutes = await collection
        .find({
          status: { $in: ["calculated", "in_transit"] },
        })
        .sort({ updatedAt: -1 })
        .toArray()

      console.log(`[RouteService] 활성 경로 조회 완료 - ${activeRoutes.length}개`)

      return activeRoutes
    } catch (error) {
      console.error("[RouteService] 활성 경로 조회 오류:", error)
      throw new Error(`활성 경로 조회 실패: ${error instanceof Error ? error.message : "Unknown error"}`)
    }
  }

  /**
   * 오래된 경로 정보 정리
   */
  static async cleanupOldRoutes(days = 7): Promise<{ deletedCount: number }> {
    try {
      const { db } = await connectToDatabase()
      const collection = db.collection<RouteInfo>("routes")

      const cutoffDate = new Date()
      cutoffDate.setDate(cutoffDate.getDate() - days)

      console.log(`[RouteService] 경로 정리 시작 - ${days}일 이전 데이터 (${cutoffDate.toISOString()})`)

      const deleteResult = await collection.deleteMany({
        createdAt: { $lt: cutoffDate },
      })

      console.log(`[RouteService] 경로 정리 완료 - 삭제된 문서 수: ${deleteResult.deletedCount}`)

      return { deletedCount: deleteResult.deletedCount }
    } catch (error) {
      console.error("[RouteService] 경로 정리 오류:", error)
      throw new Error(`경로 정리 실패: ${error instanceof Error ? error.message : "Unknown error"}`)
    }
  }

  /**
   * 카카오 모빌리티 API 호출
   */
  private static async callKakaoDirectionsAPI(
    origin: Coordinates,
    destination: Coordinates,
    waypoint?: Coordinates,
  ): Promise<{
    totalDistance: number
    totalDuration: number
    remainingDistance: number
    remainingDuration: number
    routePath: Coordinates[]
  }> {
    try {
      console.log("[RouteService] 카카오 모빌리티 API 호출:", { origin, destination, waypoint })

      // 기존 카카오 API 엔드포인트 사용
      const response = await fetch("/api/kakao/directions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          origin: `${origin.lng},${origin.lat}`,
          destination: `${destination.lng},${destination.lat}`,
          waypoints: waypoint ? `${waypoint.lng},${waypoint.lat}` : undefined,
        }),
      })

      if (!response.ok) {
        throw new Error(`카카오 API 호출 실패: ${response.status}`)
      }

      const data = await response.json()

      if (!data.routes || data.routes.length === 0) {
        throw new Error("경로를 찾을 수 없습니다")
      }

      const route = data.routes[0]
      const totalDistance = Math.round(route.summary.distance)
      const totalDuration = Math.round(route.summary.duration / 60) // 초를 분으로 변환

      // 경로 좌표 추출
      const routePath: Coordinates[] = []
      if (route.sections) {
        route.sections.forEach((section: any) => {
          if (section.roads) {
            section.roads.forEach((road: any) => {
              if (road.vertexes) {
                for (let i = 0; i < road.vertexes.length; i += 2) {
                  routePath.push({
                    lng: road.vertexes[i],
                    lat: road.vertexes[i + 1],
                  })
                }
              }
            })
          }
        })
      }

      console.log("[RouteService] 카카오 모빌리티 API 응답:", {
        totalDistance,
        totalDuration,
        routePathLength: routePath.length,
      })

      return {
        totalDistance,
        totalDuration,
        remainingDistance: totalDistance, // 초기에는 전체 거리와 동일
        remainingDuration: totalDuration, // 초기에는 전체 시간과 동일
        routePath,
      }
    } catch (error) {
      console.warn("[RouteService] 카카오 API 실패, 직선거리 계산 사용:", error)

      // 카카오 API 실패 시 직선거리로 대체
      const distance = this.calculateStraightLineDistance(origin, destination)
      const duration = Math.round((distance / 30) * 60) // 30km/h 가정, 분 단위

      return {
        totalDistance: distance,
        totalDuration: duration,
        remainingDistance: distance,
        remainingDuration: duration,
        routePath: [origin, destination],
      }
    }
  }

  /**
   * 직선거리 계산 (Haversine formula)
   */
  private static calculateStraightLineDistance(coord1: Coordinates, coord2: Coordinates): number {
    const R = 6371 // 지구 반지름 (km)
    const dLat = this.toRadians(coord2.lat - coord1.lat)
    const dLng = this.toRadians(coord2.lng - coord1.lng)
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRadians(coord1.lat)) *
        Math.cos(this.toRadians(coord2.lat)) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    const distance = R * c

    return Math.round(distance * 1000) // 미터 단위로 반환
  }

  /**
   * 도를 라디안으로 변환
   */
  private static toRadians(degrees: number): number {
    return degrees * (Math.PI / 180)
  }
}
