import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Navbar from '../components/Navbar.jsx'
import Stars from '../components/stars.jsx' // twinkling background
import Stickers from '../components/sticker.jsx' // floating stickers

// ── EDIT HERE ──────────────────────────────────────────────────────
const LETTERS = ['P', 'H', 'O', 'T', 'O', 'B', 'O', 'O', 'T', 'H'] // big title, one letter each
const TAGLINE = 'Nostalgic Digital Photobooth'
const BUTTON_TEXT = 'Take a photo !'
const BUTTON_LINK = '/snaps'
// ───────────────────────────────────────────────────────────────────

export default function Home() {
  const navigate = useNavigate()
  const [hovered, setHovered] = useState(null)

  const getClass = (i) => {
    if (hovered === null) return ''
    if (i === hovered) return 'bubble'
    if (Math.abs(i - hovered) === 1) return 'neighbour'
    if (Math.abs(i - hovered) === 2) return 'far-neighbour'
    return ''
  }

  return (
    <>
      <Stars />
      <Stickers />

      <Navbar />

      <div id="hero-section">
        <div id="photobooth" onMouseLeave={() => setHovered(null)}>
          <span>
            {LETTERS.map((letter, i) => (
              <span key={i} className={getClass(i)} onMouseEnter={() => setHovered(i)}>
                {letter}
              </span>
            ))}
          </span>
        </div>

        

        <div id="button_one">
          <button className="flip-btn" onClick={() => navigate(BUTTON_LINK)}>
            <div className="flip-front">
              <span>{BUTTON_TEXT}</span>
            </div>
          </button>
        </div>
      </div>
    </>
  )
}
