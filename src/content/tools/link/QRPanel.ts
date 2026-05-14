export function createQrPanel(): HTMLDivElement {
  const panel = document.createElement('div')
  panel.id = 'ylc-qr-panel'
  const img = document.createElement('img')
  img.alt = 'QR'
  const urlLabel = document.createElement('div')
  urlLabel.className = 'ylc-qr-url'
  panel.append(img, urlLabel)
  document.body.appendChild(panel)
  return panel
}
