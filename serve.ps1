# serve.ps1 — zero-dependency local preview server for this folder.
#
#   Right-click this file  ->  "Run with PowerShell"
#   ...or from a terminal:   powershell -ExecutionPolicy Bypass -File .\serve.ps1
#
# Options:
#   -Port 8123     use another port (default 8080)
#   -NoOpen        do not open the browser automatically
#
# Why this exists: the site uses ES modules, and browsers refuse to load
# modules from file:// paths. Any static server works; this one needs
# nothing installed (no Node, no Python, no Git).

param(
  [int]$Port = 8080,
  [switch]$NoOpen
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootWithSep = $root.TrimEnd('\') + '\'

$mime = @{
  '.html'  = 'text/html; charset=utf-8'
  '.htm'   = 'text/html; charset=utf-8'
  '.css'   = 'text/css; charset=utf-8'
  '.js'    = 'text/javascript; charset=utf-8'
  '.mjs'   = 'text/javascript; charset=utf-8'
  '.json'  = 'application/json; charset=utf-8'
  '.svg'   = 'image/svg+xml'
  '.png'   = 'image/png'
  '.jpg'   = 'image/jpeg'
  '.jpeg'  = 'image/jpeg'
  '.webp'  = 'image/webp'
  '.ico'   = 'image/x-icon'
  '.woff2' = 'font/woff2'
  '.txt'   = 'text/plain; charset=utf-8'
  '.md'    = 'text/plain; charset=utf-8'
}

$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port)
$listener.Start()

Write-Host ''
Write-Host '  I love you - local preview' -ForegroundColor Magenta
Write-Host "  http://localhost:$Port/"
Write-Host "  Serving $root"
Write-Host '  Press Ctrl+C to stop.'
Write-Host ''

if (-not $NoOpen) {
  try { Start-Process "http://localhost:$Port/" } catch { }
}

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
      $client.ReceiveTimeout = 4000
      $client.SendTimeout = 8000
      $stream = $client.GetStream()
      $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII, $false, 2048, $true)

      $requestLine = $reader.ReadLine()
      while ($true) {
        $line = $reader.ReadLine()
        if ([string]::IsNullOrEmpty($line)) { break }
      }
      if (-not $requestLine) { continue }

      $parts = $requestLine.Split(' ')
      $method = $parts[0]
      $target = if ($parts.Length -gt 1) { $parts[1] } else { '/' }
      $reqPath = [System.Uri]::UnescapeDataString(($target -split '\?')[0])

      if ($method -ne 'GET' -and $method -ne 'HEAD') {
        $body = [System.Text.Encoding]::UTF8.GetBytes('Method not allowed')
        $head = "HTTP/1.1 405 Method Not Allowed`r`nContent-Type: text/plain; charset=utf-8`r`nContent-Length: $($body.Length)`r`nConnection: close`r`n`r`n"
        $hb = [System.Text.Encoding]::ASCII.GetBytes($head)
        $stream.Write($hb, 0, $hb.Length)
        $stream.Write($body, 0, $body.Length)
        continue
      }

      if ($reqPath.EndsWith('/')) { $reqPath += 'index.html' }
      $rel = $reqPath.TrimStart('/') -replace '/', '\'
      $full = [System.IO.Path]::GetFullPath((Join-Path $root $rel))

      $status = '200 OK'
      $type = 'application/octet-stream'
      $bytes = $null

      if (-not $full.StartsWith($rootWithSep, [System.StringComparison]::OrdinalIgnoreCase)) {
        $status = '403 Forbidden'
        $bytes = [System.Text.Encoding]::UTF8.GetBytes('Forbidden')
        $type = 'text/plain; charset=utf-8'
      } elseif (Test-Path -LiteralPath $full -PathType Leaf) {
        $bytes = [System.IO.File]::ReadAllBytes($full)
        $ext = [System.IO.Path]::GetExtension($full).ToLowerInvariant()
        if ($mime.ContainsKey($ext)) { $type = $mime[$ext] }
      } else {
        $status = '404 Not Found'
        $bytes = [System.Text.Encoding]::UTF8.GetBytes('Not found')
        $type = 'text/plain; charset=utf-8'
      }

      if ($null -eq $bytes) { $bytes = [byte[]]@() }

      $head = "HTTP/1.1 $status`r`nContent-Type: $type`r`nContent-Length: $($bytes.Length)`r`nCache-Control: no-store`r`nConnection: close`r`n`r`n"
      $hb = [System.Text.Encoding]::ASCII.GetBytes($head)
      $stream.Write($hb, 0, $hb.Length)
      if ($method -ne 'HEAD' -and $bytes.Length -gt 0) {
        $stream.Write($bytes, 0, $bytes.Length)
      }
      $stream.Flush()
    } catch {
      # client disconnected or sent something odd — keep serving
    } finally {
      try { $client.Close() } catch { }
    }
  }
} finally {
  $listener.Stop()
}
