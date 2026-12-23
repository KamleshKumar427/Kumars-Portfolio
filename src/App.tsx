import { Route, Routes } from 'react-router-dom'
import { SmoothScrollProvider } from './providers/SmoothScrollProvider'
import { ScrollToTop } from './components/ScrollToTop'
import { Portfolio } from './Portfolio'
import { StartupsPage } from './StartupsPage'
import { NotFound } from './NotFound'

function App() {
  return (
    <SmoothScrollProvider>
      <a className="skip-link" href="#top">
        Skip to content
      </a>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Portfolio />} />
        <Route path="/startups" element={<StartupsPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </SmoothScrollProvider>
  )
}

export default App
