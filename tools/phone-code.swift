// Render a QR directly in the terminal. The URL stays on this Mac.
import CoreImage

let qr = CIFilter(name: "CIQRCodeGenerator")!
qr.setValue(CommandLine.arguments[1].data(using: .utf8), forKey: "inputMessage")
qr.setValue("M", forKey: "inputCorrectionLevel")
let image = qr.outputImage!
let side = Int(image.extent.width)
var bits = [UInt8](repeating: 255, count: side * side * 4)
CIContext(options: [.useSoftwareRenderer: true]).render(image, toBitmap: &bits, rowBytes: side * 4, bounds: image.extent, format: .RGBA8, colorSpace: CGColorSpaceCreateDeviceRGB())
func dark(_ x: Int, _ y: Int) -> Bool {
    x >= 0 && y >= 0 && x < side && y < side && bits[(y * side + x) * 4] < 127
}
// Finder squares at top left, top right and bottom left. Omit the
// terminal code if the local graphics service returned an empty surface.
if dark(1,1) && dark(side-2,1) && dark(1,side-2) {
    for y in stride(from: -3, to: side+3, by: 2) {
        var line = "  "
        for x in -3 ..< side+3 {
            let ink = dark(x,y) ? 30 : 97
            let paper = dark(x,y+1) ? 40 : 107
            line += "\u{1B}[\(ink);\(paper)m▀"
        }
        print(line + "\u{1B}[0m")
    }
}
