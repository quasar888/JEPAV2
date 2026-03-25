# setup-react.ps1
Write-Host "Setting up React development environment..." -ForegroundColor Green

# Check if Node.js is installed
$nodeVersion = node --version 2>$null
if (-not $nodeVersion) {
    Write-Host "Node.js is not installed. Please install Node.js first." -ForegroundColor Red
    Write-Host "Run: winget install OpenJS.NodeJS.LTS" -ForegroundColor Yellow
    exit 1
}

Write-Host "Node.js version: $nodeVersion" -ForegroundColor Green

# Initialize npm if package.json doesn't exist
if (-not (Test-Path "package.json")) {
    Write-Host "Initializing npm project..." -ForegroundColor Yellow
    npm init -y
}

# Install dependencies
Write-Host "Installing React and Vite..." -ForegroundColor Yellow
npm install react react-dom
npm install --save-dev vite @vitejs/plugin-react

# Create vite.config.js
Write-Host "Creating Vite configuration..." -ForegroundColor Yellow
@"
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    open: true
  }
})
"@ | Out-File -FilePath "vite.config.js" -Encoding utf8

# Create main.jsx if it doesn't exist
if (-not (Test-Path "main.jsx")) {
    Write-Host "Creating main.jsx..." -ForegroundColor Yellow
    @"
import React from 'react'
import ReactDOM from 'react-dom/client'
import JepaBotsPlayground from './JepaBotsPlayground.jsx'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <JepaBotsPlayground />
  </React.StrictMode>
)
"@ | Out-File -FilePath "main.jsx" -Encoding utf8
}

# Create index.html if it doesn't exist
if (-not (Test-Path "index.html")) {
    Write-Host "Creating index.html..." -ForegroundColor Yellow
    @"
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>JEPA Tournament</title>
</head>
<body>
    <div id="root"></div>
    <script type="module" src="/main.jsx"></script>
</body>
</html>
"@ | Out-File -FilePath "index.html" -Encoding utf8
}

# Update package.json scripts
Write-Host "Updating package.json scripts..." -ForegroundColor Yellow
$packageJson = Get-Content "package.json" -Raw | ConvertFrom-Json
$packageJson.scripts = @{
    "dev" = "vite"
    "build" = "vite build"
    "preview" = "vite preview"
}
$packageJson | ConvertTo-Json -Depth 10 | Set-Content "package.json"

Write-Host "Setup complete!" -ForegroundColor Green
Write-Host "Run 'npm run dev' to start the development server" -ForegroundColor Cyan