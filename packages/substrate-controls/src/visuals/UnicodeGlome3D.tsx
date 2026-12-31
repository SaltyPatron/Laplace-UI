import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { searchApi, type EntityRef, type UnicodeCloudMeta, type UnicodePointDetail } from '@laplace/sdk';
import { Badge, Button, Input, StateFrame } from '@laplace/ui';
import { formatCodepoint, parseCodepointQuery } from './glomeMath.js';
import { useVizPalette } from './vizPalette.js';
import styles from './UnicodeGlome3D.module.css';

export interface UnicodeGlome3DProps {
  onSelectEntity?: (entity: EntityRef) => void;
}

function GpuPicker({ geometry, onPick }: { geometry: THREE.BufferGeometry; onPick: (index: number) => void }) {
  const { gl, camera } = useThree();

  useEffect(() => {
    const canvas = gl.domElement;
    const target = new THREE.WebGLRenderTarget(1, 1, {
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    });
    target.texture.colorSpace = THREE.NoColorSpace;

    const material = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: `
        precision highp float;
        precision highp int;
        in vec3 position;
        uniform mat4 modelViewMatrix;
        uniform mat4 projectionMatrix;
        flat out uint vertexId;
        void main() {
          vertexId = uint(gl_VertexID + 1);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = 7.0;
        }
      `,
      fragmentShader: `
        precision highp float;
        precision highp int;
        flat in uint vertexId;
        out vec4 outColor;
        void main() {
          vec2 d = gl_PointCoord - vec2(0.5);
          if (dot(d, d) > 0.25) discard;
          uint r = (vertexId >> 16u) & 255u;
          uint g = (vertexId >> 8u) & 255u;
          uint b = vertexId & 255u;
          outColor = vec4(float(r), float(g), float(b), 255.0) / 255.0;
        }
      `,
      depthTest: true,
      depthWrite: true,
      transparent: false,
      toneMapped: false,
    });
    const pickScene = new THREE.Scene();
    pickScene.add(new THREE.Points(geometry, material));
    const pixel = new Uint8Array(4);
    let downX = 0;
    let downY = 0;

    const pickAt = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const x = Math.max(0, Math.min(rect.width - 1, clientX - rect.left));
      const y = Math.max(0, Math.min(rect.height - 1, clientY - rect.top));
      const persp = camera as THREE.PerspectiveCamera;
      if (typeof persp.setViewOffset !== 'function') return;
      const prev = gl.getRenderTarget();
      persp.setViewOffset(Math.max(1, Math.round(rect.width)), Math.max(1, Math.round(rect.height)), Math.floor(x), Math.floor(y), 1, 1);
      try {
        gl.setRenderTarget(target);
        gl.setClearColor(0x000000, 0);
        gl.clear(true, true, true);
        gl.render(pickScene, persp);
        gl.readRenderTargetPixels(target, 0, 0, 1, 1, pixel);
      } finally {
        persp.clearViewOffset();
        gl.setRenderTarget(prev);
      }
      const encoded = ((pixel[0] ?? 0) << 16) | ((pixel[1] ?? 0) << 8) | (pixel[2] ?? 0);
      if (encoded > 0) onPick(encoded - 1);
    };

    const onDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) <= 4) pickAt(e.clientX, e.clientY);
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    return () => {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      target.dispose();
      material.dispose();
    };
  }, [camera, geometry, gl, onPick]);

  return null;
}

function UnicodeCloudMesh({ positions, onPick, selected }: { positions: Float32Array; onPick: (cp: number) => void; selected: number | null }) {
  const palette = useVizPalette();
  const { invalidate, size } = useThree();
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return g;
  }, [positions]);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => {
    invalidate();
  }, [size.width, size.height, selected, invalidate]);

  const selPos =
    selected != null && selected >= 0 && selected * 3 + 2 < positions.length
      ? ([positions[selected * 3], positions[selected * 3 + 1], positions[selected * 3 + 2]] as [number, number, number])
      : null;

  return (
    <>
      <color attach="background" args={[palette.background]} />
      <points geometry={geometry}>
        <pointsMaterial size={1.25} sizeAttenuation={false} color={palette.structural} transparent={false} toneMapped={false} />
      </points>
      <GpuPicker geometry={geometry} onPick={onPick} />
      {selPos && (
        <mesh position={selPos}>
          <sphereGeometry args={[0.022, 12, 12]} />
          <meshBasicMaterial color={palette.contested} toneMapped={false} />
        </mesh>
      )}
      <mesh>
        <sphereGeometry args={[1, 32, 32]} />
        <meshBasicMaterial wireframe transparent opacity={0.26} color={palette.border} toneMapped={false} />
      </mesh>
      <OrbitControls makeDefault enablePan enableZoom />
    </>
  );
}

export function UnicodeGlome3D({ onSelectEntity }: UnicodeGlome3DProps) {
  const [cloud, setCloud] = useState<UnicodeCloudMeta | null>(null);
  const [positions, setPositions] = useState<Float32Array | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [err, setErr] = useState<Error | null>(null);
  const [query, setQuery] = useState('A');
  const [findErr, setFindErr] = useState<string | null>(null);
  const [selectedCp, setSelectedCp] = useState<number | null>(0x41);
  const [point, setPoint] = useState<UnicodePointDetail | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    setErr(null);
    void (async () => {
      try {
        const meta = await searchApi.unicodeCloud({ signal: controller.signal });
        if (controller.signal.aborted) return;
        setCloud(meta);
        const buf = await searchApi.unicodePositions(meta.perfcache_receipt_hex, { signal: controller.signal });
        if (controller.signal.aborted) return;
        const floats = new Float32Array(buf);
        setPositions(floats.subarray(0, meta.count * 3));
        setStatus('ready');
      } catch (e) {
        if (!controller.signal.aborted) {
          setErr(e instanceof Error ? e : new Error(String(e)));
          setStatus('error');
        }
      }
    })();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (selectedCp == null) return;
    const controller = new AbortController();
    void searchApi
      .unicodeCodepoint(selectedCp, { signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) setPoint(res);
      })
      .catch(() => {
        if (!controller.signal.aborted) setPoint(null);
      });
    return () => controller.abort();
  }, [selectedCp]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const cp = parseCodepointQuery(query);
    if (cp == null) {
      setFindErr('Enter one character (A, 犬), U+0041, 0x41, or #65.');
      return;
    }
    if (cloud && cp >= cloud.count) {
      setFindErr(`${formatCodepoint(cp)} exceeds active T0 ROM count (${cloud.count.toLocaleString()}).`);
      return;
    }
    setFindErr(null);
    setSelectedCp(cp);
  }

  return (
    <div className={styles.wrap}>
      <form className={styles.searchBar} onSubmit={onSubmit}>
        <div className={styles.inputBox}>
          <Input
            aria-label="Find Unicode codepoint on S3"
            placeholder="Type A, 犬, U+0041, 0x41, or #65…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setFindErr(null);
            }}
          />
        </div>
        <Button type="submit" variant="primary" size="sm">
          Locate on S³
        </Button>
        {cloud && <Badge tone="accent">{cloud.count.toLocaleString()} Tier-0 Codepoints</Badge>}
      </form>
      {findErr && <p className={styles.err}>{findErr}</p>}

      <StateFrame status={status} error={err} emptyMessage="Unicode T0 ROM cloud unavailable.">
        {positions && (
          <div className={styles.layout}>
            <div className={styles.canvasStage}>
              <Canvas
                frameloop="demand"
                dpr={1}
                camera={{ position: [0, 0, 2.35], fov: 48 }}
                gl={{ antialias: false, powerPreference: 'high-performance' }}
              >
                <UnicodeCloudMesh
                  positions={positions}
                  selected={selectedCp}
                  onPick={(cp) => {
                    setSelectedCp(cp);
                    setQuery(formatCodepoint(cp));
                  }}
                />
              </Canvas>
            </div>
            <aside className={styles.inspector}>
              {point ? (
                <>
                  <div className={styles.cpHead}>
                    <span className={styles.glyph}>{point.display || formatCodepoint(point.codepoint)}</span>
                    <div>
                      <strong>{formatCodepoint(point.codepoint)}</strong>
                      <p className={styles.sub}>DUCET rank #{point.uca_order.toLocaleString()}</p>
                    </div>
                  </div>
                  <dl className={styles.dl}>
                    <dt>BLAKE3 ID</dt>
                    <dd><code>{point.id_hex}</code></dd>
                    <dt>PointZM</dt>
                    <dd><code>({point.x.toFixed(5)}, {point.y.toFixed(5)}, {point.z.toFixed(5)}, {point.m.toFixed(5)})</code></dd>
                    <dt>‖r₄‖</dt>
                    <dd><code>{point.radius.toPrecision(10)}</code></dd>
                    <dt>Hilbert128</dt>
                    <dd><code>{point.hilbert_hex}</code></dd>
                    <dt>tier0.flags</dt>
                    <dd><code>0x{point.flags.toString(16)}</code></dd>
                  </dl>
                  {/^[0-9a-f]{32}$/i.test(point.id_hex) && onSelectEntity && (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => onSelectEntity({ id: point.id_hex.toLowerCase(), label: point.display || formatCodepoint(point.codepoint) })}
                    >
                      Open Character Sheet
                    </Button>
                  )}
                </>
              ) : (
                <p className={styles.sub}>Click any of the {cloud?.count.toLocaleString()} points on S³ to GPU-pick its canonical Tier-0 ROM record.</p>
              )}
            </aside>
          </div>
        )}
      </StateFrame>
    </div>
  );
}
