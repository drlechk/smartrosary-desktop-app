// Run from the repository root on macOS with swift scripts/volume-icon.swift.
// Finder does not apply the application icon mask to a mounted disk image.
import AppKit
import Foundation

let files = FileManager.default
let dir = files.temporaryDirectory.appendingPathComponent(UUID().uuidString)
let set = dir.appendingPathComponent("volume.iconset")
try files.createDirectory(at: set, withIntermediateDirectories: true)
defer { try? files.removeItem(at: dir) }
guard let logo = NSImage(contentsOfFile: "build/icon.png") else { fatalError("Missing icon") }
for points in [16, 32, 128, 256, 512] {
    for scale in [1, 2] {
        let n = points * scale
        let image = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: n, pixelsHigh: n,
            bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
            colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
        let context = NSGraphicsContext(bitmapImageRep: image)!
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = context
        context.imageInterpolation = .high
        let pad = CGFloat(n) * 0.095
        let rect = NSRect(x: 0, y: 0, width: n, height: n).insetBy(dx: pad, dy: pad)
        let radius = rect.width * 0.225
        NSBezierPath(roundedRect: rect, xRadius: radius, yRadius: radius).addClip()
        logo.draw(in: rect, from: .zero, operation: .copy, fraction: 1)
        NSGraphicsContext.restoreGraphicsState()
        let suffix = scale == 2 ? "@2x" : ""
        let file = "icon_\(points)x\(points)\(suffix).png"
        try image.representation(using: .png, properties: [:])!.write(to: set.appendingPathComponent(file))
    }
}
let tool = Process()
tool.executableURL = URL(fileURLWithPath: "/usr/bin/iconutil")
tool.arguments = ["-c", "icns", set.path, "-o", "build/volume.icns"]
try tool.run()
tool.waitUntilExit()
exit(tool.terminationStatus)
