import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

function petCareRoutes() {
  const rewrite = (req, res, next) => {
    const path = req.url?.split("?")[0]
    if (path === "/rover" || path === "/rover/") {
      res.statusCode = 301
      res.setHeader("Location", "/totah-pet-care/")
      res.end()
      return
    }
    if (path === "/totah-pet-care" || path === "/totah-pet-care/") {
      req.url = "/totah-pet-care/index.html"
    }
    if (path === "/biddesk" || path === "/biddesk/") {
      req.url = "/biddesk/index.html"
    }
    next()
  }

  return {
    name: "pet-care-routes",
    configureServer(server) {
      server.middlewares.use(rewrite)
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [petCareRoutes(), react()],
})
