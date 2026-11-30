class GalpiMic extends AudioWorkletProcessor {
  constructor() {
    super()
    this.samples = new Int16Array(2400)
    this.length = 0
    this.clock = 0
    this.total = 0
    this.count = 0
    this.closed = false
    this.port.onmessage = ({ data }) => {
      if (data === 'stop') {
        this.flush()
        this.closed = true
        this.port.postMessage('stopped')
      }
    }
  }
  flush() {
    if (!this.length) return
    const buffer = new ArrayBuffer(this.length * 2)
    const view = new DataView(buffer)
    for (let i = 0; i < this.length; i++) view.setInt16(2 * i, this.samples[i], true)
    this.port.postMessage(buffer, [buffer])
    this.length = 0
  }
  process(inputs) {
    if (this.closed) return false
    const channels = inputs[0]
    if (!channels?.length) return true
    for (let i = 0; i < channels[0].length; i++) {
      let mixed = 0
      for (const ch of channels) mixed += ch[i]
      mixed /= channels.length
      this.total += mixed
      this.count++
      this.clock += 24000
      while (this.clock >= sampleRate) {
        const value = Math.max(-1, Math.min(1, this.count ? this.total / this.count : mixed))
        this.samples[this.length++] = Math.round(value * (value < 0 ? 32768 : 32767))
        this.total = 0
        this.count = 0
        this.clock -= sampleRate
        if (this.length === this.samples.length) this.flush()
      }
    }
    return true
  }
}
registerProcessor('galpi-mic', GalpiMic)
