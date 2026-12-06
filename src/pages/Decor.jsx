import { useState, useRef, useEffect } from 'react'
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom'
import Navbar from '../components/Navbar.jsx'
import { roundRect, loadImage } from '../utils/canvasHelpers.js'

// ── EDIT HERE (lists below) ────────────────────────────────────────
//  FRAME_IMAGES : frame pictures (files in public/Frames)
//  STICKERS     : sticker files (public/Stickers) – change 167 if you add more
//  TEXT_FONTS   : fonts offered for text on the strip (must be loaded in css/base.css)
// ───────────────────────────────────────────────────────────────────

// Reference size of the photo strip (used for the PNG/SVG exports).
const REF_W = 142
const REF_H = 398

// ── Image-based frames (from public/Frames/) ──
const FRAME_IMAGES = [
  { id: 'none', label: 'Solo', src: null },
  { id: 'frame1', label: 'Vintage 90s', src: '/Frames/transparent-image.png' },
  { id: 'frame2', label: 'Studio Blk', src: '/Frames/transparent-image (1).png' },
  { id: 'frame3', label: 'Printed Strip', src: '/Frames/transparent-image (2).png' },
  { id: 'frame4', label: 'Chem Print', src: '/Frames/transparent-image (3).png' },
  { id: 'frame5', label: 'Pastel Pix', src: '/Frames/transparent-image (4).png' },
  { id: 'frame6', label: 'Elegant', src: '/Frames/transparent-image (5).png' },
  { id: 'frame7', label: 'Vintage', src: '/Frames/transparent-image (6).png' },
  { id: 'frame8', label: 'Decorative', src: '/Frames/transparent-image (7).png' },
]

// Fractional (0–1) heart outline
const HEART_FRACTION_PATH = 'M0.5,1 C-0.1,0.55 0.05,-0.05 0.5,0.28 C0.95,-0.05 1.1,0.55 0.5,1 Z'

const STICKERS = [
  '/Stickers/png.svg',
  ...Array.from({ length: 167 }, (_, i) => `/Stickers/png-${i + 1}.svg`),
]
const STICKER_SIZE_PX = 56

// ── Draggable text fonts ──
const TEXT_FONTS = [
  { id: 'calligraphy', label: 'Calligraphy', family: "'Dancing Script', cursive" },
  { id: 'bubbly', label: 'Bubbly', family: "'Bubblegum Sans', cursive" },
  { id: 'curvy', label: 'Curvy', family: "'Pacifico', cursive" },
  { id: 'arial', label: 'Classic', family: 'Arial, sans-serif' },
]

// ── shape-aware clipping ──
function clipShapePath(ctx, shape, x, y, w, h) {
  ctx.beginPath()
  if (shape === 'oval') {
    ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2)
  } else if (shape === 'triangle') {
    ctx.moveTo(x + w / 2, y)
    ctx.lineTo(x + w, y + h)
    ctx.lineTo(x, y + h)
    ctx.closePath()
  } else if (shape === 'heart') {
    const cx = x + w / 2,
      topY = y + h * 0.28
    ctx.moveTo(cx, y + h)
    ctx.bezierCurveTo(x - w * 0.1, y + h * 0.55, x + w * 0.05, y - h * 0.05, cx, topY)
    ctx.bezierCurveTo(x + w * 0.95, y - h * 0.05, x + w * 1.1, y + h * 0.55, cx, y + h)
    ctx.closePath()
  } else {
    const r = Math.min(w, h) * 0.14
    ctx.moveTo(x + r, y)
    ctx.arcTo(x + w, y, x + w, y + h, r)
    ctx.arcTo(x + w, y + h, x, y + h, r)
    ctx.arcTo(x, y + h, x, y, r)
    ctx.arcTo(x, y, x + w, y, r)
    ctx.closePath()
  }
}

function drawShapedImageCover(ctx, img, x, y, w, h, shape) {
  ctx.save()
  clipShapePath(ctx, shape, x, y, w, h)
  ctx.clip()
  const imgRatio = img.width / img.height
  const boxRatio = w / h
  let drawW, drawH, dx, dy
  if (imgRatio > boxRatio) {
    drawH = h
    drawW = h * imgRatio
    dx = x - (drawW - w) / 2
    dy = y
  } else {
    drawW = w
    drawH = w / imgRatio
    dx = x
    dy = y - (drawH - h) / 2
  }
  ctx.drawImage(img, dx, dy, drawW, drawH)
  ctx.restore()
}

// ── Click sound utility ──
const clickAudioCtx = typeof AudioContext !== 'undefined' ? new AudioContext() : null
function playClickSound() {
  if (!clickAudioCtx) return
  const oscillator = clickAudioCtx.createOscillator()
  const gainNode = clickAudioCtx.createGain()
  oscillator.connect(gainNode)
  gainNode.connect(clickAudioCtx.destination)
  oscillator.frequency.setValueAtTime(800, clickAudioCtx.currentTime)
  oscillator.type = 'sine'
  gainNode.gain.setValueAtTime(0.3, clickAudioCtx.currentTime)
  gainNode.gain.exponentialRampToValueAtTime(0.001, clickAudioCtx.currentTime + 0.08)
  oscillator.start(clickAudioCtx.currentTime)
  oscillator.stop(clickAudioCtx.currentTime + 0.08)
}

// ── Section icon components ──
const FrameIcon = () => (
  <svg
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <rect x="7" y="7" width="10" height="10" rx="1" />
  </svg>
)
const ColorDotIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
    <circle cx="12" cy="12" r="9" />
  </svg>
)
const StarIcon = () => (
  <svg
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
  </svg>
)
const DownloadIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
)

// Colour preset palette for the strip backdrop
const COLOR_PRESETS = [
  '#FFFFFF',
  '#FFC8C8',
  '#c8e6ff',
  '#d4f5c0',
  '#fffbb0',
  '#dcc8e8',
  '#7b3f3f',
  '#1a1a1a',
]

export default function Decor() {
  const navigate = useNavigate()
  const location = useLocation()
  const composedRef = useRef(null)
  const draggingId = useRef(null)
  const draggingTextId = useRef(null)

  const [searchParams, setSearchParams] = useSearchParams()

  const [snaps] = useState(() => location.state?.snaps || [])

  useEffect(() => {
    if (snaps.length === 0) navigate('/snaps', { replace: true })
  }, [snaps, navigate])

  // ── Frame image selection ──
  const [selectedFrameId, setSelectedFrameId] = useState('none')
  const selectedFrame = FRAME_IMAGES.find((f) => f.id === selectedFrameId) || FRAME_IMAGES[0]

  // ── Frame color (strip background) ──
  const [frameColor, setFrameColor] = useState('#FFFFFF')

  // ── Photo shape ──
  const [photoShape, setPhotoShape] = useState('rect')

  const [placedStickers, setPlacedStickers] = useState([])
  const [selectedStickerId, setSelectedStickerId] = useState(null)
  const [isExporting, setIsExporting] = useState(false)

  // ── Draggable text items ──
  const [placedTexts, setPlacedTexts] = useState([])
  const [selectedTextId, setSelectedTextId] = useState(null)

  // ── Button click with sound ──
  const withClick =
    (fn) =>
    (...args) => {
      playClickSound()
      return fn(...args)
    }

  // ── Frame image selection ──
  const pickFrame = withClick((id) => {
    setSelectedFrameId(id)
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.set('frame', id)
        return next
      },
      { replace: true, state: location.state }
    )
  })

  // ── Sticker placement ──
  const addSticker = withClick((src) => {
    const id = `sticker-${Date.now()}-${Math.random()}`
    setPlacedStickers((prev) => [...prev, { id, src, xPct: 50, yPct: 50, rot: 0, scale: 1 }])
    setSelectedStickerId(id)
  })

  const rotateSticker = withClick((delta) => {
    setPlacedStickers((prev) =>
      prev.map((s) => (s.id === selectedStickerId ? { ...s, rot: s.rot + delta } : s))
    )
  })

  const resizeSticker = withClick((delta) => {
    setPlacedStickers((prev) =>
      prev.map((s) => {
        if (s.id !== selectedStickerId) return s
        return { ...s, scale: Math.max(0.3, Math.min(3, s.scale + delta)) }
      })
    )
  })

  const deleteSelectedSticker = withClick(() => {
    setPlacedStickers((prev) => prev.filter((s) => s.id !== selectedStickerId))
    setSelectedStickerId(null)
  })

  const handlePointerDown = (e, id) => {
    e.stopPropagation()
    draggingId.current = id
    setSelectedStickerId(id)
    setSelectedTextId(null)
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const handlePointerMove = (e, id) => {
    if (draggingId.current !== id || !composedRef.current) return
    const rect = composedRef.current.getBoundingClientRect()
    const xPct = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100))
    const yPct = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100))
    setPlacedStickers((prev) => prev.map((s) => (s.id === id ? { ...s, xPct, yPct } : s)))
  }

  const handlePointerUp = () => {
    draggingId.current = null
  }

  // ── Draggable text handlers ──
  const addText = withClick((fontId) => {
    const font = TEXT_FONTS.find((f) => f.id === fontId)
    const id = `text-${Date.now()}-${Math.random()}`
    setPlacedTexts((prev) => [
      ...prev,
      {
        id,
        text: 'Your Text',
        fontFamily: font.family,
        fontId: font.id,
        xPct: 50,
        yPct: 85,
        color: '#ffffff',
        fontSize: 14,
        rot: 0,
      },
    ])
    setSelectedTextId(id)
  })

  const handleTextPointerDown = (e, id) => {
    e.stopPropagation()
    draggingTextId.current = id
    setSelectedTextId(id)
    setSelectedStickerId(null)
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const handleTextPointerMove = (e, id) => {
    if (draggingTextId.current !== id || !composedRef.current) return
    const rect = composedRef.current.getBoundingClientRect()
    const xPct = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100))
    const yPct = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100))
    setPlacedTexts((prev) => prev.map((t) => (t.id === id ? { ...t, xPct, yPct } : t)))
  }

  const handleTextPointerUp = () => {
    draggingTextId.current = null
  }

  const updateSelectedText = (key, value) => {
    setPlacedTexts((prev) =>
      prev.map((t) => (t.id === selectedTextId ? { ...t, [key]: value } : t))
    )
  }

  const deleteSelectedText = withClick(() => {
    setPlacedTexts((prev) => prev.filter((t) => t.id !== selectedTextId))
    setSelectedTextId(null)
  })

  const selectedText = placedTexts.find((t) => t.id === selectedTextId)

  // ── Build the composited canvas ──
  const renderCanvas = async () => {
    const SCALE = 3
    const W = REF_W * SCALE
    const H = REF_H * SCALE
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')

    ctx.fillStyle = frameColor
    roundRect(ctx, 0, 0, W, H, 18 * SCALE)
    ctx.fill()

    const padTop = 10 * SCALE,
      padSide = 10 * SCALE,
      padBottom = 14 * SCALE,
      gap = 8 * SCALE
    const slotW = W - padSide * 2
    const n = snaps.length || 1
    const availH = H - padTop - padBottom - gap * (n - 1)
    const slotH = availH / n

    for (let i = 0; i < snaps.length; i++) {
      const img = await loadImage(snaps[i])
      const sy = padTop + i * (slotH + gap)
      drawShapedImageCover(ctx, img, padSide, sy, slotW, slotH, photoShape)
    }

    if (selectedFrame.src) {
      const frameImg = await loadImage(selectedFrame.src)
      ctx.drawImage(frameImg, 0, 0, W, H)
    }

    for (const s of placedStickers) {
      const img = await loadImage(s.src)
      const size = STICKER_SIZE_PX * SCALE * s.scale
      const cx = (s.xPct / 100) * W
      const cy = (s.yPct / 100) * H
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate((s.rot * Math.PI) / 180)
      ctx.drawImage(img, -size / 2, -size / 2, size, size)
      ctx.restore()
    }

    for (const t of placedTexts) {
      const cx = (t.xPct / 100) * W
      const cy = (t.yPct / 100) * H
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate((t.rot * Math.PI) / 180)
      ctx.fillStyle = t.color
      ctx.font = `${t.fontSize * SCALE}px ${t.fontFamily}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(t.text, 0, 0)
      ctx.restore()
    }

    return canvas
  }

  // ── Single download button ──
  const downloadImage = withClick(async () => {
    setIsExporting(true)
    try {
      const canvas = await renderCanvas()
      const link = document.createElement('a')
      link.href = canvas.toDataURL('image/png')
      link.download = 'quadshot-strip.png'
      link.click()
    } finally {
      setIsExporting(false)
    }
  })

  if (snaps.length === 0) return null

  return (
    <div id="decor">
      {/* Hidden shape defs for CSS clip-path */}
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <clipPath id="shape-oval" clipPathUnits="objectBoundingBox">
            <ellipse cx="0.5" cy="0.5" rx="0.5" ry="0.5" />
          </clipPath>
          <clipPath id="shape-triangle" clipPathUnits="objectBoundingBox">
            <polygon points="0.5,0 1,1 0,1" />
          </clipPath>
          <clipPath id="shape-heart" clipPathUnits="objectBoundingBox">
            <path d={HEART_FRACTION_PATH} />
          </clipPath>
        </defs>
      </svg>

      <Navbar />

      <div className="decor-workspace">
        <h1 className="decor-heading">Make it yours</h1>
        <p className="decor-subtitle">
          Select frames, adjust strip color, and drag cute stickers onto your strip.
        </p>

        <div className="decor-main-layout">
          {/* ── Left: Photo strip preview ── */}
          <div className="strip-preview-left">
            <div
              className="composed-strip"
              ref={composedRef}
              style={{ '--frame-color': frameColor, background: frameColor, position: 'relative' }}
              onClick={() => {
                setSelectedStickerId(null)
                setSelectedTextId(null)
              }}
            >
              {snaps.map((src, i) => (
                <div key={i} className="composed-slot" data-shape={photoShape}>
                  <img src={src} alt={`Snap ${i + 1}`} className="composed-photo" />
                </div>
              ))}

              {selectedFrame.src && (
                <img
                  src={selectedFrame.src}
                  alt="frame overlay"
                  className="frame-overlay-image"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'fill',
                    pointerEvents: 'none',
                    zIndex: 5,
                    borderRadius: '18px',
                  }}
                />
              )}

              {placedStickers.map((s) => (
                <img
                  key={s.id}
                  src={s.src}
                  alt="sticker"
                  className={`placed-sticker${s.id === selectedStickerId ? ' selected-sticker' : ''}`}
                  style={{
                    left: `${s.xPct}%`,
                    top: `${s.yPct}%`,
                    width: `${STICKER_SIZE_PX * s.scale}px`,
                    transform: `translate(-50%, -50%) rotate(${s.rot}deg)`,
                    zIndex: 15,
                  }}
                  onPointerDown={(e) => handlePointerDown(e, s.id)}
                  onPointerMove={(e) => handlePointerMove(e, s.id)}
                  onPointerUp={handlePointerUp}
                  onClick={(e) => e.stopPropagation()}
                />
              ))}

              {placedTexts.map((t) => (
                <div
                  key={t.id}
                  className={`placed-text${t.id === selectedTextId ? ' selected-text' : ''}`}
                  style={{
                    position: 'absolute',
                    left: `${t.xPct}%`,
                    top: `${t.yPct}%`,
                    transform: `translate(-50%, -50%) rotate(${t.rot}deg)`,
                    fontFamily: t.fontFamily,
                    fontSize: `${t.fontSize}px`,
                    color: t.color,
                    cursor: 'grab',
                    userSelect: 'none',
                    touchAction: 'none',
                    zIndex: 20,
                    whiteSpace: 'nowrap',
                    textShadow: '0 1px 3px rgba(0,0,0,0.3)',
                  }}
                  onPointerDown={(e) => handleTextPointerDown(e, t.id)}
                  onPointerMove={(e) => handleTextPointerMove(e, t.id)}
                  onPointerUp={handleTextPointerUp}
                  onClick={(e) => e.stopPropagation()}
                >
                  {t.text}
                </div>
              ))}
            </div>
          </div>

          {/* ── Right: Controls card ── */}
          <div className="decor-controls-card">
            {/* Section 1 — SELECT PHOTO FRAME */}
            <div className="decor-section">
              <div className="decor-section-header">
                <span className="decor-section-title">
                  <FrameIcon /> SELECT PHOTO FRAME
                </span>
                <span className="decor-section-badge">3-Photo Frames</span>
              </div>
              <div className="frame-image-picker">
                {FRAME_IMAGES.map((f) => (
                  <button
                    type="button"
                    key={f.id}
                    className={`frame-img-thumb${selectedFrame.id === f.id ? ' active' : ''}`}
                    title={f.label}
                    onClick={() => pickFrame(f.id)}
                  >
                    {f.src ? (
                      <img src={f.src} alt={f.label} />
                    ) : (
                      <span className="no-frame-icon">✕</span>
                    )}
                    <span className="frame-thumb-label">{f.label}</span>
                    {selectedFrame.id === f.id && <span className="frame-check">✓</span>}
                  </button>
                ))}
              </div>
            </div>

            {/* Section 2 — SOLID STRIP COLOR */}
            <div className="decor-section">
              <div className="decor-section-header">
                <span className="decor-section-title">
                  <ColorDotIcon /> SOLID STRIP COLOR (FALLBACK &amp; BACKDROP)
                </span>
              </div>
              <div className="color-presets-row">
                {COLOR_PRESETS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`color-preset-btn${frameColor === c ? ' active' : ''}`}
                    style={{ background: c }}
                    onClick={() => {
                      playClickSound()
                      setFrameColor(c)
                    }}
                    title={c}
                  />
                ))}
                <div className="color-custom-wrap">
                  <input
                    type="color"
                    value={frameColor}
                    onChange={(e) => {
                      playClickSound()
                      setFrameColor(e.target.value)
                    }}
                    className="color-wheel-input"
                    title="Pick frame color"
                  />
                  <span className="color-hex-label">{frameColor.toUpperCase()}</span>
                </div>
              </div>
            </div>

            {/* Section 3 — ADD CAPTION / TEXT */}
            <div className="decor-section">
              <div className="decor-section-header">
                <span className="decor-section-title">
                  <span className="decor-icon-aa">Aa</span> ADD CAPTION / TEXT
                </span>
              </div>
              <div className="text-font-row">
                {TEXT_FONTS.map((font) => (
                  <button
                    type="button"
                    key={font.id}
                    className="text-font-btn"
                    style={{ fontFamily: font.family }}
                    title={font.label}
                    onClick={() => addText(font.id)}
                  >
                    {font.label}
                  </button>
                ))}
              </div>
              {selectedText && (
                <div className="text-edit-controls">
                  <input
                    type="text"
                    value={selectedText.text}
                    onChange={(e) => updateSelectedText('text', e.target.value)}
                    className="text-edit-input"
                    placeholder="Enter text..."
                  />
                  <div className="text-edit-row">
                    <input
                      type="color"
                      value={selectedText.color}
                      onChange={(e) => updateSelectedText('color', e.target.value)}
                      className="text-color-input"
                      title="Text color"
                    />
                    <button
                      type="button"
                      className="sticker-ctrl-btn"
                      onClick={withClick(() =>
                        updateSelectedText('fontSize', Math.max(8, selectedText.fontSize - 2))
                      )}
                      title="Smaller text"
                    >
                      A−
                    </button>
                    <button
                      type="button"
                      className="sticker-ctrl-btn"
                      onClick={withClick(() =>
                        updateSelectedText('fontSize', Math.min(40, selectedText.fontSize + 2))
                      )}
                      title="Larger text"
                    >
                      A+
                    </button>
                    <button
                      type="button"
                      className="sticker-ctrl-btn"
                      onClick={withClick(() => updateSelectedText('rot', selectedText.rot - 15))}
                      title="Rotate left"
                    >
                      ⟲
                    </button>
                    <button
                      type="button"
                      className="sticker-ctrl-btn"
                      onClick={withClick(() => updateSelectedText('rot', selectedText.rot + 15))}
                      title="Rotate right"
                    >
                      ⟳
                    </button>
                    <button
                      type="button"
                      className="sticker-ctrl-btn sticker-del-btn"
                      onClick={deleteSelectedText}
                      title="Remove text"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Section 4 — STICKER DRAWER */}
            <div className="decor-section decor-section-stickers">
              <div className="decor-section-header">
                <span className="decor-section-title">
                  <StarIcon /> STICKER DRAWER
                </span>
                <span className="decor-section-badge">{STICKERS.length} Stickers</span>
              </div>
              {selectedStickerId && (
                <div className="sticker-inline-actions" style={{ marginBottom: '8px' }}>
                  <button
                    type="button"
                    className="sticker-ctrl-btn"
                    onClick={() => resizeSticker(-0.15)}
                    title="Decrease size"
                  >
                    ➖
                  </button>
                  <button
                    type="button"
                    className="sticker-ctrl-btn"
                    onClick={() => resizeSticker(0.15)}
                    title="Increase size"
                  >
                    ➕
                  </button>
                  <button
                    type="button"
                    className="sticker-ctrl-btn"
                    onClick={() => rotateSticker(-15)}
                    title="Rotate left"
                  >
                    ⟲
                  </button>
                  <button
                    type="button"
                    className="sticker-ctrl-btn"
                    onClick={() => rotateSticker(15)}
                    title="Rotate right"
                  >
                    ⟳
                  </button>
                  <button
                    type="button"
                    className="sticker-ctrl-btn sticker-del-btn"
                    onClick={deleteSelectedSticker}
                    title="Remove sticker"
                  >
                    ✕
                  </button>
                </div>
              )}
              <div className="sticker-panel">
                <div className="sticker-grid">
                  {STICKERS.map((src) => (
                    <div key={src} className="sticker-thumb" onClick={() => addSticker(src)}>
                      <img src={src} alt="sticker" loading="lazy" />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Card footer */}
            <div className="decor-card-footer">
              <button
                type="button"
                className="back-to-camera-btn"
                onClick={withClick(() => navigate('/snaps'))}
              >
                ← Back to Camera
              </button>
              <button
                type="button"
                className="download-strip-btn"
                onClick={downloadImage}
                disabled={isExporting}
              >
                <DownloadIcon />
                Download Strip
              </button>
            </div>
          </div>
          {/* end .decor-controls-card */}
        </div>
        {/* end .decor-main-layout */}

        <p className="decor-hint">ⓘ Drag stickers &amp; text to position, rotate or resize!</p>
      </div>
    </div>
  )
}
