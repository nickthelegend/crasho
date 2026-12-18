import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { bake, box, stamp, streetBatch } from '../src/render/kit'

test('street batches retain whole indexed pieces as the camera moves through the fog', () => {
  const source = new T.Group()
  for (const z of [-140, -65, -10]) box(source, 0xff7777, 0, 0, z, 2, 2, 2)
  const mesh = streetBatch(source)
  const camera = new T.PerspectiveCamera(58, 1, 0.1, 240)
  function draw(z: number) {
    camera.position.z = z
    camera.updateMatrixWorld()
    const clip = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    mesh.userData.clip(new T.Frustum().setFromProjectionMatrix(clip), camera, 46)
    return mesh.geometry.drawRange
  }
  // Six faces, four distinct corners per face, six indices per face.
  assert.equal(mesh.geometry.attributes.position.count, 3 * 24)
  assert.deepEqual(draw(0), { start: 36, count: 72 })
  assert.deepEqual(draw(-100), { start: 0, count: 36 })
  assert.equal(draw(-200).count, 0)
  assert.equal(mesh.visible, false)
  assert.deepEqual(draw(0), { start: 36, count: 72 })
  assert.equal(mesh.visible, true)
})

test('street instances restore hidden poses and avoid unchanged buffer uploads', () => {
  const source = new T.Group()
  box(source, 0xff7777, 0, 0, 0, 1, 1, 1)
  const mesh = stamp(new T.Scene(), bake(source), [
    [0, 0, -5],
    [0, 0, -10],
    [0, 0, -15],
  ])
  const camera = new T.PerspectiveCamera()
  const frustum = new T.Frustum().setFromProjectionMatrix(camera.projectionMatrix)
  const draw = () => mesh.userData.clip(frustum, camera, 46)
  const pose = new T.Matrix4()
  mesh.userData.hidden = new Set([1])
  draw()
  assert.equal(mesh.count, 2)
  mesh.getMatrixAt(1, pose)
  assert.equal(pose.elements[14], -15)
  const version = mesh.instanceMatrix.version
  draw()
  assert.equal(mesh.instanceMatrix.version, version)
  mesh.userData.hidden.clear()
  draw()
  assert.equal(mesh.count, 3)
  mesh.getMatrixAt(1, pose)
  assert.equal(pose.elements[14], -10)
  assert(mesh.instanceMatrix.version > version)
})
