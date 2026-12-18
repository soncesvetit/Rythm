// AppKit vector artwork for the Finder window and the full macOS icon set.
import AppKit

let destination = URL(fileURLWithPath: CommandLine.arguments[1])
func color(_ hex: Int, _ opacity: Double = 1) -> NSColor {
  NSColor(
    srgbRed: Double(hex >> 16) / 255, green: Double(hex >> 8 & 255) / 255,
    blue: Double(hex & 255) / 255, alpha: opacity)
}
let white = NSColor.white
func shine(_ opacity: Double) -> NSColor { white.withAlphaComponent(opacity) }
func gradient(_ shape: NSBezierPath, _ colors: [NSColor], _ angle: Double = -55) {
  NSGradient(colors: colors)!.draw(in: shape, angle: angle)
}
func edge(_ path: NSBezierPath, _ ink: NSColor, _ width: Double) {
  ink.setStroke()
  path.lineWidth = width
  path.stroke()
}
func rounded(_ x: Double, _ y: Double, _ w: Double, _ h: Double, _ radius: Double) -> NSBezierPath {
  NSBezierPath(
    roundedRect: NSRect(x: x, y: y, width: w, height: h), xRadius: radius, yRadius: radius)
}
func shadow(_ blur: Double, _ y: Double, _ ink: NSColor, _ draw: () -> Void) {
  NSGraphicsContext.saveGraphicsState()
  let s = NSShadow()
  s.shadowOffset = NSSize(width: 0, height: y)
  s.shadowBlurRadius = blur
  s.shadowColor = ink
  s.set()
  draw()
  NSGraphicsContext.restoreGraphicsState()
}
func render(
  _ name: String, _ width: Int, _ height: Int, _ scale: Int, opaque: Bool = false,
  _ draw: () -> Void
) throws {
  let bitmap = NSBitmapImageRep(
    bitmapDataPlanes: nil, pixelsWide: width * scale, pixelsHigh: height * scale,
    bitsPerSample: 8, samplesPerPixel: opaque ? 3 : 4, hasAlpha: !opaque, isPlanar: false,
    colorSpaceName: .deviceRGB,
    bytesPerRow: 0, bitsPerPixel: 0)!
  bitmap.size = NSSize(width: width, height: height)
  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
  draw()
  NSGraphicsContext.restoreGraphicsState()
  try bitmap.representation(using: .png, properties: [:])!.write(
    to: destination.appendingPathComponent(name + ".png"))
}

// Seven circles in the same hexagonal arrangement as the launch screen.
func mark(_ center: NSPoint, _ size: Double, _ dark: Bool) {
  let r = size * 0.146
  for i in 0...6 {
    let a = Double(i) * Double.pi / 3
    let d = i == 6 ? 0 : size * 0.345
    let x = center.x + cos(a) * d
    let y = center.y + sin(a) * d
    let dot = NSBezierPath(ovalIn: NSRect(x: x - r, y: y - r, width: 2 * r, height: 2 * r))
    let stops =
      dark
      ? [color(0x20b9a2), color(0x046553)]
      : [white, color(i == 6 ? 0xffffff : 0xe2fff9), color(i == 6 ? 0xb7f9e0 : 0x87e7d9)]
    shadow(r * 0.13, -r * 0.06, color(0x003e43, 0.22)) { gradient(dot, stops) }
    edge(dot, shine(0.65), r * 0.025)
  }
}
func icon(_ side: Int) {
  let t = NSAffineTransform()
  t.scale(by: Double(side) / 1024)
  t.concat()
  let tile = rounded(100, 100, 824, 824, 190)
  shadow(24, -15, color(0x003e39, 0.32)) {
    gradient(tile, [color(0x78e8c4), color(0x12ad98), color(0x007f76), color(0x07554f)])
  }
  NSGraphicsContext.saveGraphicsState()
  tile.addClip()
  let arc = NSBezierPath()
  arc.move(to: NSPoint(x: 55, y: 385))
  arc.curve(
    to: NSPoint(x: 990, y: 740), controlPoint1: NSPoint(x: 382, y: 680),
    controlPoint2: NSPoint(x: 710, y: 390))
  arc.line(to: NSPoint(x: 990, y: 960))
  arc.line(to: NSPoint(x: 55, y: 960))
  arc.close()
  gradient(arc, [shine(0.03), shine(0.22)], -90)
  edge(arc, shine(0.23), 3)
  NSGraphicsContext.restoreGraphicsState()
  edge(tile, shine(0.44), 6)
  mark(NSPoint(x: 512, y: 512), 636, false)
}
func text(_ title: String, _ y: Double, _ size: Double, _ weight: NSFont.Weight, _ ink: NSColor) {
  let attrs: [NSAttributedString.Key: Any] = [
    .font: NSFont.systemFont(ofSize: size, weight: weight), .foregroundColor: ink,
  ]
  let str = title as NSString
  str.draw(
    at: NSPoint(x: 340 - str.size(withAttributes: attrs).width / 2, y: y), withAttributes: attrs)
}
func cover() {
  let canvas = NSBezierPath(rect: NSRect(x: 0, y: 0, width: 680, height: 440))
  gradient(canvas, [color(0xf5fffd), color(0xd6f6e9), color(0x9ce5d8)], -35)
  for i in 0...3 {
    let wave = NSBezierPath()
    let y = Double(i) * 18
    wave.move(to: NSPoint(x: -10, y: 180 - y))
    wave.curve(
      to: NSPoint(x: 700, y: 340 - y * 2), controlPoint1: NSPoint(x: 215, y: 420 - y * 4),
      controlPoint2: NSPoint(x: 455, y: -70 + y * 2))
    wave.line(to: NSPoint(x: 700, y: -2))
    wave.line(to: NSPoint(x: -10, y: -2))
    wave.close()
    gradient(wave, [color(0x22b897, 0.10), shine(0.34), color(0x219eac, 0.09)], -20)
    edge(wave, shine(0.55), 1)
  }
  mark(NSPoint(x: 340, y: 390), 53, true)
  text("Ритм", 323, 36, .semibold, color(0x103f38))
  text("Личный планер", 300, 15, .regular, color(0x37665f))
  let tray = rounded(52, 85, 576, 190, 36)
  shadow(16, -7, color(0x126754, 0.12)) { gradient(tray, [shine(0.73), shine(0.40)]) }
  edge(tray, shine(0.9), 1.3)
  let arrow = NSBezierPath()
  arrow.move(to: NSPoint(x: 306, y: 197))
  arrow.line(to: NSPoint(x: 374, y: 197))
  arrow.move(to: NSPoint(x: 359, y: 212))
  arrow.line(to: NSPoint(x: 374, y: 197))
  arrow.line(to: NSPoint(x: 359, y: 182))
  arrow.lineCapStyle = .round
  arrow.lineJoinStyle = .round
  edge(arrow, color(0x12816f), 3.5)
  text("Перетащите «Ритм» в папку «Программы»", 36, 16, .medium, color(0x105447))
}
for size in [16, 32, 128, 256, 512] {
  for scale in [1, 2] {
    let suffix = scale == 2 ? "@2x" : ""
    try render("Ritm.iconset/icon_\(size)x\(size)" + suffix, size, size, scale) { icon(size) }
  }
}
try render("Cover", 680, 440, 1, cover)
try render("Cover@2x", 680, 440, 2, cover)

try render("Ritm", 1024, 1024, 1, opaque: true) {
  let canvas = NSBezierPath(rect: NSRect(x: 0, y: 0, width: 1024, height: 1024))
  gradient(canvas, [color(0x78e8c4), color(0x12ad98), color(0x007f76), color(0x07554f)])
  mark(NSPoint(x: 512, y: 512), 760, false)
}
