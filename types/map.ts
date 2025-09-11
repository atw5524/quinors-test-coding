export interface KakaoMapProps {
  riderPosition?: { lat: number; lng: number }
  startPosition?: { lat: number; lng: number }
  destPosition?: { lat: number; lng: number }
  width?: string
  height?: string
  mapKey?: string
  shouldShowMap?: boolean
  mapDataForRender?: {
    startPosition?: { lat: number; lng: number }
    riderPosition?: { lat: number; lng: number }
    destPosition?: { lat: number; lng: number }
  }
  onRouteInfoChange?: (routeInfo: RouteInfo | null) => void
}

export interface RouteInfo {
  distance: number
  duration: number
  remainingDistance?: number
  remainingDuration?: number
}

export interface Position {
  lat: number
  lng: number
}

export interface MarkerRefs {
  riderMarker: any
  infoWindow: any
  startMarker: any
  destMarker: any
}