// Comprime un video per la TV: H.264, larghezza max 1280, senza audio, bitrate fisso. Usa AVFoundation (già nel Mac).
// Si usa da scripts/comprimi-video.sh.
import AVFoundation
// uso: encode <in> <out.mp4> <kbps>  — H.264 720p (larghezza max 1280), senza audio, bitrate fisso.
let a = CommandLine.arguments
let asset = AVURLAsset(url: URL(fileURLWithPath: a[1]))
let track = asset.tracks(withMediaType: .video)[0]
let natural = track.naturalSize.applying(track.preferredTransform)
var w = abs(natural.width), h = abs(natural.height)
if w > 1280 { h = h * 1280 / w; w = 1280 }
let W = Int(w) / 2 * 2, H = Int(h) / 2 * 2
let reader = try! AVAssetReader(asset: asset)
let rOut = AVAssetReaderTrackOutput(track: track, outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange])
reader.add(rOut)
let out = URL(fileURLWithPath: a[2]); try? FileManager.default.removeItem(at: out)
let writer = try! AVAssetWriter(outputURL: out, fileType: .mp4)
writer.shouldOptimizeForNetworkUse = true
let wIn = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: W, AVVideoHeightKey: H,
  AVVideoScalingModeKey: AVVideoScalingModeResizeAspect,
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: Int(a[3])! * 1000, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel],
])
wIn.transform = track.preferredTransform
wIn.expectsMediaDataInRealTime = false
writer.add(wIn)
reader.startReading(); writer.startWriting(); writer.startSession(atSourceTime: .zero)
let q = DispatchQueue(label: "enc"); let sem = DispatchSemaphore(value: 0)
wIn.requestMediaDataWhenReady(on: q) {
  while wIn.isReadyForMoreMediaData {
    if let buf = rOut.copyNextSampleBuffer() { wIn.append(buf) } else { wIn.markAsFinished(); writer.finishWriting { sem.signal() }; return }
  }
}
sem.wait()
if writer.status != .completed { print("ERRORE", writer.error ?? "?"); exit(1) }
