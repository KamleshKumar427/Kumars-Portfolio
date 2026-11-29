import * as THREE from 'three'

/** A short extruded feed stick with rounded shoulders and a coarse cut face. */
export function createFeedGrain() {
  const profile = [[0, -1], [0.60, -0.98], [0.82, -0.81], [0.87, -0.28],
    [0.82, 0.62], [0.74, 0.89], [0.49, 0.99], [0, 1]]
  const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 12)

  // A shared patch of milled grain. Mipmaps average the pores when a pellet
  // is only a few pixels wide, so floating pieces don't sparkle.
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ink = canvas.getContext('2d')!
  ink.fillStyle = '#e8d7b7'
  ink.fillRect(0, 0, 64, 64)
  for (let i = 0; i < 240; i++) {
    const coarse = i < 46
    ink.fillStyle = coarse ? '#ab8866' : '#f5e6c6'
    ink.globalAlpha = 0.35 + 0.45 * Math.random()
    ink.beginPath()
    ink.ellipse(Math.random() * 64, Math.random() * 64, coarse ? 2.6 : 0.9, coarse ? 1.7 : 0.7, Math.random() * Math.PI, 0, Math.PI * 2)
    ink.fill()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.94, envMapIntensity: 0.20 })
  return { geometry, material, texture }
}
