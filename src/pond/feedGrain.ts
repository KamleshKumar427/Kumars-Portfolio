import * as THREE from 'three'

/** A rounded grain of milled feed, slightly flatter on one side. */
export function createFeedGrain() {
  const profile = [[0, -1], [0.43, -0.88], [0.79, -0.54], [0.96, -0.10],
    [0.87, 0.38], [0.64, 0.75], [0.32, 0.94], [0, 1]]
  const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 12)

  // Subtle variations in the crust break up the silhouette at close range.
  const positions = geometry.attributes.position
  const colors = []
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i)
    const crust = 1 + 0.05 * Math.sin(6*x + 3*z) * Math.cos(4*y - 3*x)
    positions.setXYZ(i, x * crust, y + 0.09 * z, z * crust)
    const toast = Math.abs(y) ** 3
    colors.push(1 - toast * 0.24, 1 - toast * 0.29, 1 - toast * 0.34)
  }
  geometry.computeVertexNormals()
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))

  // A shared patch of milled grain. Mipmaps average the pores when a pellet
  // is only a few pixels wide, so floating pieces don't sparkle.
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ink = canvas.getContext('2d')!
  ink.fillStyle = '#eee8d8'
  ink.fillRect(0, 0, 64, 64)
  for (let i = 0; i < 240; i++) {
    const coarse = i < 46
    ink.fillStyle = coarse ? '#ad9677' : '#fff9e9'
    ink.globalAlpha = 0.35 + 0.45 * Math.random()
    ink.beginPath()
    ink.ellipse(Math.random() * 64, Math.random() * 64, coarse ? 2.6 : 0.9, coarse ? 1.7 : 0.7, Math.random() * Math.PI, 0, Math.PI * 2)
    ink.fill()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  const material = new THREE.MeshStandardMaterial({ map: texture, vertexColors: true, roughness: 0.74, envMapIntensity: 0.20 })
  return { geometry, material, texture }
}
