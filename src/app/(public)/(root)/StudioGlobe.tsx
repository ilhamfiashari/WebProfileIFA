"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { FrameClock } from "./render-clock";
import { advanceGlobeRotation } from "./studio-globe-motion";
import { drawGlobeTexture, type GlobeCountry } from "./studio-globe-texture";
import styles from "./StudioGlobe.module.css";

// The canvas covers 3.4375 × 3.906 scene units; the scene origin is the centre
// of the base, which rests on the desk.
const VIEW = { left: -1.71875, right: 1.71875, top: 3.359, bottom: -0.547 };
const TILT = 0.41;
const CENTRE_Y = 2.05;
const RING_RADIUS = 1.09;
// Longitude 105° E faces the room when the globe is first drawn.
const START_ROTATION = 2.79;

function brassMaterial() {
  return new THREE.MeshStandardMaterial({ color: 0xc9974a, metalness: 1, roughness: 0.3 });
}

export function StudioGlobe({ clock }: { clock: FrameClock }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch (error) {
      console.error("Unable to render the studio globe:", error);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 3));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    const environmentGenerator = new THREE.PMREMGenerator(renderer);
    const environment = environmentGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.22;

    // Looking down on the desk, as the photograph does.
    const camera = new THREE.OrthographicCamera(VIEW.left, VIEW.right, VIEW.top, VIEW.bottom, 0.1, 40);
    const pitch = THREE.MathUtils.degToRad(18);
    camera.position.set(0, 10 * Math.sin(pitch), 10 * Math.cos(pitch));
    camera.lookAt(0, 0, 0);

    // The desk lamp sits to the upper left of the globe.
    scene.add(new THREE.AmbientLight(0x2a1e15, 0.35));
    const key = new THREE.DirectionalLight(0xffc07a, 4.6);
    key.position.set(-7, 3.5, 2.5);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0x7f9bb8, 0.3);
    fill.position.set(6, 0.5, 3);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xff9d4d, 1.4);
    rim.position.set(3, 3, -5);
    scene.add(rim);

    const brass = brassMaterial();
    const globeMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x1d4d70,
      roughness: 0.62,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.07,
    });

    const frame = new THREE.Group();
    frame.position.y = CENTRE_Y;
    frame.rotation.z = TILT;
    scene.add(frame);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), globeMaterial);
    globe.rotation.y = START_ROTATION;
    frame.add(globe);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(RING_RADIUS, 0.038, 16, 128), brass);
    ring.rotation.y = 0.5;
    frame.add(ring);
    const poleGeometry = new THREE.CylinderGeometry(0.075, 0.075, 0.07, 24);
    const knobGeometry = new THREE.SphereGeometry(0.055, 20, 14);
    for (const direction of [1, -1]) {
      const cap = new THREE.Mesh(poleGeometry, brass);
      cap.position.y = direction * (RING_RADIUS + 0.01);
      frame.add(cap);
      const knob = new THREE.Mesh(knobGeometry, brass);
      knob.position.y = direction * (RING_RADIUS + 0.06);
      frame.add(knob);
    }

    const southPole = new THREE.Vector3(0, -RING_RADIUS, 0).applyEuler(new THREE.Euler(0, 0, TILT)).add(new THREE.Vector3(0, CENTRE_Y, 0));
    const armGeometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.5, 0),
      new THREE.Vector3(0, 0.84, 0),
      new THREE.Vector3(0.2, 0.99, 0),
      southPole,
    ]), 48, 0.04, 14);
    const arm = new THREE.Mesh(armGeometry, brass);
    scene.add(arm);

    const baseGeometry = new THREE.LatheGeometry([
      [0, 0], [0.6, 0], [0.62, 0.02], [0.62, 0.06], [0.58, 0.09], [0.5, 0.1], [0.42, 0.13],
      [0.3, 0.16], [0.22, 0.22], [0.14, 0.3], [0.1, 0.4], [0.085, 0.55], [0, 0.55],
    ].map(([radius, height]) => new THREE.Vector2(radius, height)), 96);
    const base = new THREE.Mesh(baseGeometry, brass);
    scene.add(base);

    // A soft contact shadow, pushed away from the lamp.
    const shadowCanvas = document.createElement("canvas");
    shadowCanvas.width = shadowCanvas.height = 128;
    const shadowContext = shadowCanvas.getContext("2d");
    if (shadowContext) {
      const gradient = shadowContext.createRadialGradient(64, 64, 0, 64, 64, 64);
      gradient.addColorStop(0, "rgba(8, 4, 0, 0.8)");
      gradient.addColorStop(0.45, "rgba(8, 4, 0, 0.42)");
      gradient.addColorStop(1, "rgba(8, 4, 0, 0)");
      shadowContext.fillStyle = gradient;
      shadowContext.fillRect(0, 0, 128, 128);
    }
    const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
    const shadowGeometry = new THREE.PlaneGeometry(2.8, 1.7);
    const shadowMaterial = new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, toneMapped: false });
    const shadow = new THREE.Mesh(shadowGeometry, shadowMaterial);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0.45, 0.004, 0.1);
    scene.add(shadow);

    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      clock.invalidate();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    const mapCanvas = document.createElement("canvas");
    mapCanvas.width = 2048;
    mapCanvas.height = 1024;
    const mapContext = mapCanvas.getContext("2d");
    const controller = new AbortController();
    let texture: THREE.CanvasTexture | undefined;
    let disposed = false;
    if (mapContext) {
      fetch("/images/home/globe-countries.json", { signal: controller.signal }).then((response) => {
        if (!response.ok) throw new Error(`Map request failed: ${response.status}`);
        return response.json() as Promise<GlobeCountry[]>;
      }).then((countries) => {
        if (disposed) return;
        drawGlobeTexture(mapContext, countries);
        texture = new THREE.CanvasTexture(mapCanvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
        globeMaterial.map = texture;
        globeMaterial.color.set(0xffffff);
        globeMaterial.needsUpdate = true;
        clock.invalidate();
      }).catch((error: unknown) => {
        if (!controller.signal.aborted) console.error("Unable to load the studio globe map:", error);
      });
    } else {
      console.error("Unable to create the studio globe texture.");
    }

    const removeStage = clock.add(35, ({ dt }) => {
      globe.rotation.y = advanceGlobeRotation(globe.rotation.y, dt);
      renderer.render(scene, camera);
    });
    clock.invalidate();
    return () => {
      disposed = true;
      controller.abort();
      observer.disconnect();
      removeStage();
      texture?.dispose();
      shadowTexture.dispose();
      shadowGeometry.dispose();
      shadowMaterial.dispose();
      globe.geometry.dispose();
      ring.geometry.dispose();
      poleGeometry.dispose();
      knobGeometry.dispose();
      armGeometry.dispose();
      baseGeometry.dispose();
      brass.dispose();
      globeMaterial.dispose();
      environment.dispose();
      environmentGenerator.dispose();
      renderer.dispose();
    };
  }, [clock]);

  return <div className={styles.globe} aria-hidden="true"><canvas ref={canvasRef} /></div>;
}
