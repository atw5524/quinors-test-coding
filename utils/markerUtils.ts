import { Position } from '../types/map'

export const createRiderMarkerSVG = () => {
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
  <circle cx="12" cy="12" r="10" fill="#ff7f50" stroke="white" strokeWidth="2"/>
</svg>`
}

export const createLocationMarkerSVG = (color: string) => {
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="36" viewBox="0 0 24 36">
  <path d="M12,0 C5.4,0 0,5.4 0,12 C0,20 12,36 12,36 C12,36 24,20 24,12 C24,5.4 18.6,0 12,0 Z" fill="${color}"/>
  <circle cx="12" cy="12" r="6" fill="white"/>
</svg>`
}

export const createInfoWindowContent = (title: string, position: Position, color: string, extraInfo?: string) => {
  return `
    <div style="padding:8px 10px;font-size:12px;background:white;border:1px solid ${color};border-radius:4px;box-shadow:0 2px 4px rgba(0,0,0,0.1);">
      <div style="font-weight:bold;color:${color};margin-bottom:4px;">${title}</div>
      ${extraInfo ? `<div>${extraInfo}</div>` : ''}
      <div>${position.lat.toFixed(6)}, ${position.lng.toFixed(6)}</div>
    </div>
  `
}

export const createMarkerImage = (svgContent: string, size: { width: number; height: number }, offset?: { x: number; y: number }) => {
  if (!window.kakao?.maps) return null
  
  const iconUrl = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgContent)
  const markerSize = new window.kakao.maps.Size(size.width, size.height)
  const markerOffset = offset ? new window.kakao.maps.Point(offset.x, offset.y) : undefined
  
  return new window.kakao.maps.MarkerImage(iconUrl, markerSize, { offset: markerOffset })
}

export const createMarker = (position: Position, map: any, image?: any, zIndex = 1, title?: string) => {
  if (!window.kakao?.maps) return null
  
  const markerPosition = new window.kakao.maps.LatLng(position.lat, position.lng)
  
  return new window.kakao.maps.Marker({
    position: markerPosition,
    map: map,
    image: image,
    zIndex: zIndex,
    title: title
  })
}

export const addMarkerEvents = (marker: any, map: any, infoWindow: any) => {
  if (!window.kakao?.maps || !marker) return
  
  window.kakao.maps.event.addListener(marker, "mouseover", () => {
    infoWindow.open(map, marker)
  })

  window.kakao.maps.event.addListener(marker, "mouseout", () => {
    infoWindow.close()
  })
}