import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'

// ── STYLES ─────────────────────────────────────────────────────────
// One CSS file per area. The ORDER matters (later files win), so keep it.
// about.css / stars.css / sticker.css are loaded by their own components.
import './css/base.css'     // fonts, colours, page background
import './css/navbar.css'   // top menu
import './css/home.css'     // home page
import './css/snaps.css'    // camera page
import './css/decor.css'    // decorate page
import './css/contact.css'  // contact page

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
