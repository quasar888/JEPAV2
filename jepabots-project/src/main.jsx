import React from 'react'
import ReactDOM from 'react-dom/client'
import JepaBotsPlayground from './JepaBotsPlayground'

const style = document.createElement('style')
style.textContent = `
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
  html,body,#root{width:100%;min-height:100vh;height:100%;background:#0a0a12;overflow-x:hidden;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}
  body{overscroll-behavior:none}
`
document.head.appendChild(style)

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode><JepaBotsPlayground /></React.StrictMode>
)
