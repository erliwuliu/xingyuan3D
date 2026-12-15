import * as THREE from 'three';
import { getInteriorLayers } from './interiors.js';

function createSemiAnnulus(innerRadius, outerRadius, segments = 72) {
  const positions = [];
  const normals = [];
  const indices = [];
  for (let i = 0; i <= segments; i += 1) {
    const angle = Math.PI * 0.5 + (i / segments) * Math.PI;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    positions.push(cos * outerRadius, sin * outerRadius, 0, cos * innerRadius, sin * innerRadius, 0);
    normals.push(0, 0, 1, 0, 0, 1);
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
}

export class InteriorModel {
  constructor(body) {
    this.body = body;
    this.group = new THREE.Group();
    this.group.name = `${body.data.name} internal structure`;
    this.group.rotation.y = Math.PI;
    this.group.visible = false;
    this.layers = getInteriorLayers(body.data);
    this.items = [];
    this.clickTargets = [];
    this.explosion = 0;
    this.targetExplosion = 0;
    this.selectedIndex = -1;
    this.build();
    body.anchor.add(this.group);
  }

  build() {
    const bodyRadius = this.body.data.radius;
    const outerTexture = this.body.mesh.material.map || null;
    const explosionDirection = new THREE.Vector3(-0.95, 0.55, -0.12).normalize();
    this.layers.forEach((layer, index) => {
      const outerRadius = bodyRadius * layer.ratio;
      const innerRadius = bodyRadius * layer.innerRatio;
      const layerGroup = new THREE.Group();
      const isSurface = index === this.layers.length - 1;
      const surfaceMaterial = new THREE.MeshStandardMaterial({
        map: isSurface ? outerTexture : null,
        color: isSurface && outerTexture ? 0xffffff : new THREE.Color(layer.color),
        roughness: 0.64,
        metalness: index < 2 ? 0.24 : 0.03,
        emissive: new THREE.Color(layer.color),
        emissiveIntensity: this.body.data.kind === 'star' ? 0.48 : 0.17,
        side: THREE.DoubleSide,
      });
      const sector = new THREE.Mesh(
        new THREE.SphereGeometry(outerRadius, 56, 40, 0, Math.PI * 1.5),
        surfaceMaterial,
      );
      sector.userData.interiorBodyId = this.body.data.id;
      sector.userData.interiorLayerIndex = index;
      layerGroup.add(sector);

      const faceMaterial = new THREE.MeshBasicMaterial({ color: layer.color, side: THREE.DoubleSide });
      const faceGeometry = createSemiAnnulus(innerRadius, outerRadius);
      const firstFace = new THREE.Mesh(faceGeometry, faceMaterial);
      firstFace.userData.interiorBodyId = this.body.data.id;
      firstFace.userData.interiorLayerIndex = index;
      layerGroup.add(firstFace);
      const secondFace = new THREE.Mesh(faceGeometry.clone(), faceMaterial.clone());
      secondFace.rotation.y = -Math.PI / 2;
      secondFace.userData.interiorBodyId = this.body.data.id;
      secondFace.userData.interiorLayerIndex = index;
      layerGroup.add(secondFace);

      const distance = (this.layers.length - index - 1) * bodyRadius * 0.32;
      const targetOffset = explosionDirection.clone().multiplyScalar(distance);
      this.group.add(layerGroup);
      this.items.push({ group: layerGroup, targetOffset, surfaceMaterial, faceMaterials: [faceMaterial, secondFace.material], layer });
      this.clickTargets.push(sector, firstFace, secondFace);
    });
  }

  setVisible(visible) {
    this.group.visible = visible;
    this.targetExplosion = visible ? 1 : 0;
    if (visible) {
      this.explosion = 0;
      this.select(-1);
    }
  }

  select(index) {
    this.selectedIndex = index;
    this.items.forEach((item, itemIndex) => {
      const selected = itemIndex === index;
      item.surfaceMaterial.emissiveIntensity = selected ? 0.65 : (this.body.data.kind === 'star' ? 0.48 : 0.17);
      item.faceMaterials.forEach((material) => {
        material.color.set(item.layer.color);
        if (selected) material.color.lerp(new THREE.Color(0xffffff), 0.24);
      });
    });
  }

  update(delta, time) {
    if (!this.group.visible) return;
    this.explosion = THREE.MathUtils.damp(this.explosion, this.targetExplosion, 5.5, delta);
    this.items.forEach((item, index) => {
      const selectedBoost = index === this.selectedIndex ? 1.08 : 1;
      item.group.position.copy(item.targetOffset).multiplyScalar(this.explosion * selectedBoost);
    });
    this.group.rotation.y = Math.PI + Math.sin(time * 0.22) * 0.045;
  }
}
