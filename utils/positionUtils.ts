import { Position } from '../types/map'

export const calculateDistance = (pos1: Position, pos2: Position): number => {
  const R = 6371e3 // 지구 반지름 (미터)
  const φ1 = pos1.lat * Math.PI / 180
  const φ2 = pos2.lat * Math.PI / 180
  const Δφ = (pos2.lat - pos1.lat) * Math.PI / 180
  const Δλ = (pos2.lng - pos1.lng) * Math.PI / 180

  const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ/2) * Math.sin(Δλ/2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))

  return R * c
}

export const isPositionChanged = (pos1: Position | null, pos2: Position | null, threshold = 0.0000001): boolean => {
  if (!pos1 || !pos2) return true
  
  return (
    Math.abs(pos1.lat - pos2.lat) > threshold ||
    Math.abs(pos1.lng - pos2.lng) > threshold
  )
}

export const createPositionCopy = (position: Position): Position => {
  return {
    lat: position.lat,
    lng: position.lng
  }
}

export const setBounds = (map: any, positions: Position[]) => {
  if (!window.kakao?.maps || positions.length === 0) return

  try {
    const bounds = new window.kakao.maps.LatLngBounds()

    positions.forEach(position => {
      bounds.extend(new window.kakao.maps.LatLng(position.lat, position.lng))
    })

    map.setBounds(bounds)
  } catch (error) {
    console.error("지도 범위 설정 중 오류:", error)
  }
}