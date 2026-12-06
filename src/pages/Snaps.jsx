import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import Navbar from '../components/Navbar.jsx'

const FILTERS = {
  none: 'none',
  grayscale: 'grayscale(100%)',
  sepia: 'sepia(100%)',
  saturate: 'saturate(200%) hue-rotate(10deg)',
  cool: 'hue-rotate(180deg) saturate(130%)',
  invert: 'invert(100%)',
}

const FILTER_LABELS = {
  none: 'Normal',
  grayscale: 'B&W Retro',
  sepia: 'Warm Sepia',
  saturate: 'Sunkissed',
  cool: 'Cool Dream',
  invert: 'Cyber Pop',
}

const FILTER_KEYS = Object.keys(FILTERS)

// ── EDIT HERE ──────────────────────────────────────────────────────
const TOTAL_SHOTS = 4 // photos per strip (the Decor page is built for 4)
const COUNTDOWN_SECONDS = 3 // 3…2…1 before each photo
const PAUSE_BETWEEN_MS = 800 // short rest between photos
// ───────────────────────────────────────────────────────────────────

// Inline camera SVG for the Snap button
const CameraIcon = () => (
  <svg
    width="15"
    height="15"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ flexShrink: 0 }}
  >
    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
    <circle cx="12" cy="13" r="4" />
  </svg>
)

export default function Snaps() {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const flashRef = useRef(null)
  const navigate = useNavigate()

  const [currentFilter, setCurrentFilter] = useState('none')
  const [cameraReady, setCameraReady] = useState(false)
  const [isCounting, setIsCounting] = useState(false)
  const [camPrompt, setCamPrompt] = useState(true)
  const [snaps, setSnaps] = useState([]) // array of dataURLs
  const [countdown, setCountdown] = useState(null) // { label, number }
  const [lightbox, setLightbox] = useState(null) // { src, index }
  const [videoRatio, setVideoRatio] = useState('16 / 9') // real shape of the camera → no zoom/crop

  // Apply live filter to video element
  useEffect(() => {
    if (!videoRef.current) return
    videoRef.current.style.filter = currentFilter === 'none' ? '' : FILTERS[currentFilter]
  }, [currentFilter])

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      const video = videoRef.current
      const markReady = () => {
        if (!video.videoWidth || !video.videoHeight) return
        setVideoRatio(`${video.videoWidth} / ${video.videoHeight}`)
        setCameraReady(true)
      }
      video.srcObject = stream
      video.onloadedmetadata = markReady
      await video.play()
      setCamPrompt(false)
      if (video.readyState >= 1) markReady()
    } catch (err) {
      alert('Could not access camera. Please allow camera permission in your browser settings.')
    }
  }

  // Load 4 coloured placeholder canvases so users can preview the decor page without a camera
  const loadDemoSnaps = () => {
    const palettes = [
      { bg: '#f5c0c0', label: 'Demo Shot 1' },
      { bg: '#c0d5f5', label: 'Demo Shot 2' },
      { bg: '#c0f0d5', label: 'Demo Shot 3' },
      { bg: '#f5e5c0', label: 'Demo Shot 4' },
    ]
    const demos = palettes.map(({ bg, label }) => {
      const c = document.createElement('canvas')
      c.width = 640
      c.height = 480
      const ctx = c.getContext('2d')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, 640, 480)
      ctx.fillStyle = 'rgba(80,40,40,0.30)'
      ctx.font = 'bold 36px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(label, 320, 240)
      return c.toDataURL('image/png')
    })
    setSnaps(demos)
    setVideoRatio('4 / 3')
    setCamPrompt(false)
  }

  const triggerFlash = () => {
    if (!flashRef.current) return
    flashRef.current.classList.add('active')
    setTimeout(() => flashRef.current?.classList.remove('active'), 300)
  }

  const takeSnap = useCallback(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    const w = video.videoWidth
    const h = video.videoHeight
    if (!w || !h) return
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    ctx.filter = FILTERS[currentFilter] || 'none'
    ctx.drawImage(video, 0, 0, w, h)
    ctx.filter = 'none'
    triggerFlash()
    setSnaps((prev) => [...prev, canvas.toDataURL('image/png')])
  }, [currentFilter])

  const capturePhoto = useCallback(() => {
    if (!cameraReady) {
      alert('Please enable the camera first!')
      return
    }
    if (isCounting) return
    setSnaps([])
    setLightbox(null)
    setIsCounting(true)

    let shotsTaken = 0

    const runNextShot = () => {
      if (shotsTaken >= TOTAL_SHOTS) {
        setIsCounting(false)
        setCountdown({ label: 'Done!', number: '' })
        setTimeout(() => setCountdown(null), 1200)
        return
      }

      let count = COUNTDOWN_SECONDS
      setCountdown({ label: `${shotsTaken + 1} / ${TOTAL_SHOTS}`, number: count })

      const timer = setInterval(() => {
        count--
        if (count > 0) {
          setCountdown({ label: `${shotsTaken + 1} / ${TOTAL_SHOTS}`, number: count })
        } else {
          clearInterval(timer)
          setCountdown(null)
          takeSnap()
          shotsTaken++
          setTimeout(runNextShot, PAUSE_BETWEEN_MS)
        }
      }, 1000)
    }

    runNextShot()
  }, [cameraReady, isCounting, takeSnap])

  const stripDone = snaps.length === TOTAL_SHOTS

  // If camera stream exists, restart capture; otherwise go back to cam prompt
  const handleRetake = () => {
    setLightbox(null)
    setSnaps([])
    const hasStream = videoRef.current && videoRef.current.srcObject
    if (hasStream) {
      capturePhoto()
    } else {
      setCamPrompt(true)
      setCameraReady(false)
      setVideoRatio('16 / 9')
    }
  }

  const handleNext = () => {
    if (!stripDone) return
    navigate('/decor', { state: { snaps, filter: currentFilter } })
  }

  return (
    <div id="snap">
      <Navbar />

      <div className="snaps-workspace">
        {/* ── Camera + Live Strip ── */}
        <div className="camera-layout">
          {/* Left: Viewfinder */}
          <div className="viewfinder" style={{ aspectRatio: videoRatio }}>
            <video ref={videoRef} id="video" autoPlay playsInline muted />
            <canvas ref={canvasRef} id="canvas" style={{ display: 'none' }} />
            <div className="flash" ref={flashRef} id="flash" />

            {countdown && (
              <div className="countdown visible" id="countdown">
                <span className="shot-label">{countdown.label}</span>
                {countdown.number !== '' && <span className="shot-number">{countdown.number}</span>}
              </div>
            )}

            {camPrompt && (
              <div className="cam-prompt" id="camPrompt">
                <div className="cam-icon-wrap">
                  <img
                    id="camera"
                    src="/Stickers/png-90.svg"
                    alt="camera icon"
                    className="cam-icon"
                  />
                </div>
                <h3 className="cam-prompt-heading">Ready for your photoshoot?</h3>
                <p>Enable camera permissions to begin striking your poses.</p>
                <div className="cam-prompt-actions">
                  <button className="cam-enable-btn" onClick={startCamera}>
                    Enable Camera
                  </button>
                  <button className="cam-demo-btn" onClick={loadDemoSnaps}>
                    Try Demo Snaps
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: LIVE STRIP card */}
          <div className="live-strip-card">
            <div className="live-strip-header">
              <span className="live-strip-title">LIVE STRIP</span>
              <span className="live-strip-count">
                {snaps.length} / {TOTAL_SHOTS} Shots
              </span>
            </div>

            <div className="live-strip-slots">
              {Array.from({ length: TOTAL_SHOTS }, (_, i) => (
                <div
                  key={i}
                  className={`live-slot${snaps[i] ? ' filled' : ''}`}
                  onClick={() => snaps[i] && setLightbox({ src: snaps[i], index: i + 1 })}
                >
                  {snaps[i] ? (
                    <img src={snaps[i]} alt={`Shot ${i + 1}`} />
                  ) : (
                    <span className="live-slot-label">Shot {i + 1}</span>
                  )}
                </div>
              ))}
            </div>

            <div className="live-strip-actions">
              {snaps.length > 0 && (
                <button className="ls-retake-btn" onClick={handleRetake}>
                  ↺ Retake
                </button>
              )}
              {stripDone && (
                <button className="ls-decorate-btn" onClick={handleNext}>
                  Decorate →
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ── Filter + Snap bar ── */}
        <div className="filter-snap-bar">
          <div className="filters-left">
            <span className="filters-label">FILTERS:</span>
            {FILTER_KEYS.map((key) => (
              <button
                key={key}
                className={`filter-text-btn${currentFilter === key ? ' active' : ''}`}
                onClick={() => setCurrentFilter(key)}
              >
                {FILTER_LABELS[key]}
              </button>
            ))}
          </div>

          <button className="snap-pill-btn" onClick={capturePhoto} disabled={isCounting}>
            <CameraIcon />
            Snap
          </button>
        </div>
      </div>

      {/* Lightbox */}
      {lightbox && (
        <div
          className="lightbox open"
          id="lightbox"
          onClick={(e) => {
            if (e.target.id === 'lightbox') setLightbox(null)
          }}
        >
          <button className="lb-close" onClick={() => setLightbox(null)}>
            ✕
          </button>
          <img src={lightbox.src} alt="snap" />
          {stripDone && (
            <div className="lb-actions">
              <button className="retake-btn" onClick={handleRetake}>
                ↺ Retake
              </button>
              <button className="next-btn" onClick={handleNext}>
                Next →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}