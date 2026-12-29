// Optional macOS backend. It takes note events on stdin and returns stereo float
// PCM on stdout. Only the rendered performance goes into the game.
import Foundation
import AVFoundation

let engine = AVAudioEngine()
let piano = AVAudioUnitSampler()
engine.attach(piano)
let format = AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 2)!
engine.connect(piano, to: engine.mainMixerNode, format: format)
let bank = URL(fileURLWithPath:
    "/System/Library/Components/CoreAudio.component/Contents/Resources/gs_instruments.dls")
try piano.loadSoundBankInstrument(at: bank, program: 0, bankMSB: 0x79, bankLSB: 0)
try engine.enableManualRenderingMode(.offline, format: format, maximumFrameCount: 1024)
try engine.start()

let events = try JSONDecoder().decode([[Int]].self, from: FileHandle.standardInput.readDataToEndOfFile())
let output = FileHandle.standardOutput
let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: 1024)!
var rendered = 0
for event in events {
    while rendered < event[0] {
        let count = min(1024, event[0] - rendered)
        let status = try engine.renderOffline(AVAudioFrameCount(count), to: buffer)
        guard status == .success else { fatalError("Offline piano render failed") }
        var stereo = [Float](repeating: 0, count: count * 2)
        let data = buffer.floatChannelData!
        for i in 0..<count {
            stereo[2 * i] = data[0][i]
            stereo[2 * i + 1] = data[1][i]
        }
        output.write(stereo.withUnsafeBytes { Data($0) })
        rendered += count
    }
    if event[2] > 0 {
        piano.startNote(UInt8(event[1]), withVelocity: UInt8(event[2]), onChannel: 0)
    } else {
        piano.stopNote(UInt8(event[1]), onChannel: 0)
    }
}
engine.stop()
