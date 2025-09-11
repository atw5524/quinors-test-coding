interface OrderData {
  serial_number: string
  rider_lat?: string
  rider_lon?: string
  start_lat?: string
  start_lon?: string
  dest_lat?: string
  dest_lon?: string
  state?: string
}

export class BackgroundRouteService {
  private static processingQueue = new Set<string>()
  private static maxConcurrent = 3
  private static retryAttempts = new Map<string, number>()
  private static maxRetries = 3

  /**
   * 주문 데이터를 받아서 자동으로 경로 정보 저장/업데이트
   */
  static async processOrderRoute(orderData: OrderData): Promise<void> {
    const orderId = orderData.serial_number

    // 이미 처리 중이면 스킵
    if (this.processingQueue.has(orderId)) {
      console.log(`[BackgroundRouteService] 이미 처리 중인 주문: ${orderId}`)
      return
    }

    // 동시 처리 제한
    if (this.processingQueue.size >= this.maxConcurrent) {
      console.log(`[BackgroundRouteService] 처리 대기열 가득참, 나중에 재시도: ${orderId}`)
      setTimeout(() => this.processOrderRoute(orderData), 5000)
      return
    }

    // 필수 좌표 데이터 확인
    if (!this.hasValidCoordinates(orderData)) {
      console.log(`[BackgroundRouteService] 좌표 데이터 부족: ${orderId}`)
      return
    }

    this.processingQueue.add(orderId)

    try {
      console.log(`[BackgroundRouteService] 경로 처리 시작: ${orderId}`)

      // 좌표 변환
      const coordinates = this.convertCoordinates(orderData)

      // 기존 경로 정보 확인
      const existingRoute = await this.getRoute(orderId)

      if (existingRoute) {
        // 라이더 위치가 변경된 경우에만 업데이트
        if (
          coordinates.riderCoordinates &&
          this.hasRiderLocationChanged(existingRoute.riderCoordinates, coordinates.riderCoordinates)
        ) {
          console.log(`[BackgroundRouteService] 라이더 위치 업데이트: ${orderId}`)
          await this.updateRiderLocation(orderId, coordinates.riderCoordinates)
        }
      } else {
        // 새로운 경로 정보 저장
        console.log(`[BackgroundRouteService] 새 경로 정보 저장: ${orderId}`)
        await this.saveRoute({
          orderId,
          startCoordinates: coordinates.startCoordinates!,
          destCoordinates: coordinates.destCoordinates!,
          riderCoordinates: coordinates.riderCoordinates,
          status: this.getRouteStatus(orderData.state),
        })

        // 경로 계산 요청
        if (coordinates.startCoordinates && coordinates.destCoordinates) {
          await this.calculateRouteInBackground({
            orderId,
            startCoordinates: coordinates.startCoordinates,
            destCoordinates: coordinates.destCoordinates,
            riderCoordinates: coordinates.riderCoordinates,
          })
        }
      }

      // 성공 시 재시도 카운트 초기화
      this.retryAttempts.delete(orderId)
      console.log(`[BackgroundRouteService] 경로 처리 완료: ${orderId}`)
    } catch (error) {
      console.error(`[BackgroundRouteService] 경로 처리 오류 ${orderId}:`, error)

      // 재시도 로직
      const attempts = this.retryAttempts.get(orderId) || 0
      if (attempts < this.maxRetries) {
        this.retryAttempts.set(orderId, attempts + 1)
        console.log(`[BackgroundRouteService] 재시도 예약 ${orderId} (${attempts + 1}/${this.maxRetries})`)
        setTimeout(() => this.processOrderRoute(orderData), (attempts + 1) * 10000) // 10초, 20초, 30초 간격
      } else {
        console.error(`[BackgroundRouteService] 최대 재시도 초과 ${orderId}`)
        this.retryAttempts.delete(orderId)
      }
    } finally {
      this.processingQueue.delete(orderId)
    }
  }

  /**
   * 경로 정보 조회
   */
  private static async getRoute(orderId: string) {
    try {
      const response = await fetch(`/api/rider-route/get?orderId=${orderId}`)
      if (!response.ok) {
        if (response.status === 404) return null
        throw new Error(`경로 조회 실패: ${response.status}`)
      }
      const result = await response.json()
      return result.data
    } catch (error) {
      console.error(`경로 조회 오류 ${orderId}:`, error)
      return null
    }
  }

  /**
   * 경로 정보 저장
   */
  private static async saveRoute(routeData: {
    orderId: string
    startCoordinates: { lng: number; lat: number }
    destCoordinates: { lng: number; lat: number }
    riderCoordinates?: { lng: number; lat: number }
    status: string
  }) {
    try {
      const response = await fetch("/api/rider-route/save", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(routeData),
      })

      if (!response.ok) {
        throw new Error(`경로 저장 실패: ${response.status}`)
      }

      return await response.json()
    } catch (error) {
      console.error("경로 저장 오류:", error)
      throw error
    }
  }

  /**
   * 라이더 위치 업데이트
   */
  private static async updateRiderLocation(orderId: string, riderCoordinates: { lng: number; lat: number }) {
    try {
      const response = await fetch("/api/rider-route/update-rider", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ orderId, riderCoordinates }),
      })

      if (!response.ok) {
        throw new Error(`라이더 위치 업데이트 실패: ${response.status}`)
      }

      return await response.json()
    } catch (error) {
      console.error("라이더 위치 업데이트 오류:", error)
      throw error
    }
  }

  /**
   * 백그라운드에서 경로 계산
   */
  private static async calculateRouteInBackground(params: {
    orderId: string
    startCoordinates: { lng: number; lat: number }
    destCoordinates: { lng: number; lat: number }
    riderCoordinates?: { lng: number; lat: number }
  }): Promise<void> {
    try {
      console.log(`[BackgroundRouteService] 백그라운드 경로 계산 시작: ${params.orderId}`)

      // 카카오 모빌리티 API 호출
      const response = await fetch("/api/rider-route/calculate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(params),
      })

      if (!response.ok) {
        throw new Error(`경로 계산 API 오류: ${response.status}`)
      }

      const result = await response.json()
      console.log(`[BackgroundRouteService] 백그라운드 경로 계산 완료: ${params.orderId}`, result)
    } catch (error) {
      console.error(`[BackgroundRouteService] 백그라운드 경로 계산 오류 ${params.orderId}:`, error)
    }
  }

  /**
   * 유효한 좌표 데이터가 있는지 확인
   */
  private static hasValidCoordinates(orderData: OrderData): boolean {
    // 최소한 도착지 좌표는 있어야 함
    return !!(orderData.dest_lat && orderData.dest_lon)
  }

  /**
   * 좌표 데이터 변환
   */
  private static convertCoordinates(orderData: OrderData): {
    startCoordinates?: { lng: number; lat: number }
    destCoordinates?: { lng: number; lat: number }
    riderCoordinates?: { lng: number; lat: number }
  } {
    const result: any = {}

    if (orderData.start_lat && orderData.start_lon) {
      result.startCoordinates = {
        lng: Number.parseFloat(orderData.start_lon) / 360000,
        lat: Number.parseFloat(orderData.start_lat) / 360000,
      }
    }

    if (orderData.dest_lat && orderData.dest_lon) {
      result.destCoordinates = {
        lng: Number.parseFloat(orderData.dest_lon) / 360000,
        lat: Number.parseFloat(orderData.dest_lat) / 360000,
      }
    }

    if (orderData.rider_lat && orderData.rider_lon) {
      result.riderCoordinates = {
        lng: Number.parseFloat(orderData.rider_lon) / 360000,
        lat: Number.parseFloat(orderData.rider_lat) / 360000,
      }
    }

    return result
  }

  /**
   * 라이더 위치 변경 확인
   */
  private static hasRiderLocationChanged(
    existing?: { lng: number; lat: number },
    current?: { lng: number; lat: number },
  ): boolean {
    if (!existing || !current) return !!current

    const threshold = 0.0001 // 약 10미터
    return Math.abs(existing.lng - current.lng) > threshold || Math.abs(existing.lat - current.lat) > threshold
  }

  /**
   * 주문 상태에 따른 경로 상태 결정
   */
  private static getRouteStatus(orderState?: string): "pending" | "calculated" | "in_transit" | "completed" | "error" {
    switch (orderState) {
      case "12":
      case "운행":
      case "운행중":
        return "in_transit"
      case "30":
      case "완료":
        return "completed"
      case "11":
      case "배차":
        return "calculated"
      default:
        return "pending"
    }
  }

  /**
   * 활성 경로들의 실시간 업데이트
   */
  static async updateActiveRoutes(): Promise<void> {
    if (typeof window !== "undefined") {
      return
    }

    try {
      await fetch("/api/rider-route/update-active", {
        method: "POST",
      })
    } catch (error) {
      console.error("활성 경로 업데이트 오류:", error)
    }
  }

  /**
   * 정리 작업
   */
  static async cleanup(): Promise<void> {
    if (typeof window !== "undefined") {
      return
    }

    try {
      await fetch("/api/rider-route/cleanup", {
        method: "POST",
      })
    } catch (error) {
      console.error("경로 정리 오류:", error)
    }
  }
}
