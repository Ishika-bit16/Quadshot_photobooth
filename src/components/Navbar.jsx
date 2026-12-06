import { Link } from 'react-router-dom'

// ── EDIT HERE ──────────────────────────────────────────────────────
const BRAND = 'Quadshot'
const NAV_LINKS = [
  { to: '/',        label: 'Home' },
  { to: '/snaps',   label: 'Snaps' },
  { to: '/about',   label: 'About' },
  { to: '/contact', label: 'Contact' },
]
// ───────────────────────────────────────────────────────────────────

export default function Navbar() {
  return (
    <nav id="navbar">
      <div id="logo"><Link to="/">{BRAND}</Link></div>
      <div id="links">
        {NAV_LINKS.map(link => (
          <Link key={link.to} to={link.to}>{link.label}</Link>
        ))}
      </div>
    </nav>
  )
}
