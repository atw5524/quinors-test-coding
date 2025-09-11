// lib/kakao-mobility-api.ts

interface KakaoCoordinate {
  x: number // 경도 (longitude)
  y: number // 위도 (latitude)
}

interface KakaoAddress {
  address_name: string
  x: string
  y: string
}

interface KakaoRouteSection {
  distance: number
  duration: number
  bound: {
    min_x: number
    min_y: number
    max_x: number
    max_y: number
  }
  guides: Array<{
    name: string
    x: number
    y: number
    distance: number
    duration: number
  }>
}

interface KakaoRouteResponse {
  trans_id: string
  routes: Array<{
    result_code: number
    result_msg: string
    summary: {
      origin: KakaoCoordinate
      destination: KakaoCoordinate
      waypoints?: KakaoCoordinate[]
      priority: string
      bound: {
        min_x: number
        min_y: number
        max_x: number
        max_y: number
      }
      fare: {
        taxi: number
        toll: number
      }
      distance: number
      duration: number
    }
    sections: KakaoRouteSection[]
  }>
}

// 주소를 좌표로 변환
export async function geocodeAddress(address: string): Promise<KakaoCoordinate | null> {
  try {
    const response = await fetch(
      `https://dapi.kakao.com/v2/local/search/address.json?query=${encodeURIComponent(address)}`,
      {
        headers: {
          'Authorization': `KakaoAK ${process.env.NEXT_PUBLIC_KAKAO_REST_API_KEY}`
        }
      }
    )

    if (!response.ok) {
      throw new Error(`Geocoding failed: ${response.status}`)
    }

    const data = await response.json()
    
    if (data.documents && data.documents.length > 0) {
      const doc = data.documents[0]
      return {
        x: parseFloat(doc.x), // 경도
        y: parseFloat(doc.y)  // 위도
      }
    }

    return null
  } catch (error) {
    console.error('Geocoding error:', error)
    return null
  }
}

// 두 지점 간 경로 계산
export async function calculateRoute(
  origin: KakaoCoordinate,
  destination: KakaoCoordinate,
  waypoints?: KakaoCoordinate[]
): Promise<{
  distance: number
  duration: number
  tollFare: number
  taxiFare: number
  sections: KakaoRouteSection[]
} | null> {
  try {
    const waypointsParam = waypoints && waypoints.length > 0 
      ? waypoints.map(wp => `${wp.x},${wp.y}`).join('|')
      : ''

    const params = new URLSearchParams({
      origin: `${origin.x},${origin.y}`,
      destination: `${destination.x},${destination.y}`,
      priority: 'RECOMMEND', // RECOMMEND, TIME, DISTANCE
      car_fuel: 'GASOLINE',
      car_hipass: 'false',
      alternatives: 'false',
      road_details: 'false'
    })

    if (waypointsParam) {
      params.append('waypoints', waypointsParam)
    }

    const response = await fetch('/api/kakao-mobility/directions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ params: params.toString() })
    })

    if (!response.ok) {
      throw new Error(`Route calculation failed: ${response.status}`)
    }

    const data: KakaoRouteResponse = await response.json()
    
    if (data.routes && data.routes.length > 0) {
      const route = data.routes[0]
      if (route.result_code === 0) {
        return {
          distance: route.summary.distance,
          duration: route.summary.duration,
          tollFare: route.summary.fare.toll,
          taxiFare: route.summary.fare.taxi,
          sections: route.sections
        }
      }
    }

    return null
  } catch (error) {
    console.error('Route calculation error:', error)
    return null
  }
}

// 경로 최적화 (TSP - Traveling Salesman Problem)
export async function optimizeWaypoints(
  origin: KakaoCoordinate,
  destination: KakaoCoordinate,
  waypoints: KakaoCoordinate[]
): Promise<{
  optimizedOrder: number[]
  totalDistance: number
  totalDuration: number
  routes: Array<{
    distance: number
    duration: number
    tollFare: number
  }>
} | null> {
  try {
    const response = await fetch('/api/kakao-mobility/optimize', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        origin,
        destination,
        waypoints,
        priority: 'RECOMMEND'
      })
    })

    if (!response.ok) {
      throw new Error(`Route optimization failed: ${response.status}`)
    }

    const data = await response.json()
    return data
  } catch (error) {
    console.error('Route optimization error:', error)
    return null
  }
}

// 거리 행렬 계산 (여러 지점 간 거리/시간을 한 번에 계산)
export async function calculateDistanceMatrix(
  origins: KakaoCoordinate[],
  destinations: KakaoCoordinate[]
): Promise<{
  distances: number[][]
  durations: number[][]
} | null> {
  try {
    const response = await fetch('/api/kakao-mobility/distance-matrix', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        origins,
        destinations
      })
    })

    if (!response.ok) {
      throw new Error(`Distance matrix calculation failed: ${response.status}`)
    }

    const data = await response.json()
    return data
  } catch (error) {
    console.error('Distance matrix calculation error:', error)
    return null
  }
}