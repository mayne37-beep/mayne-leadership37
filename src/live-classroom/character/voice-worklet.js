// Two overlapping variable-delay reads shift pitch while retaining speaking pace.
class CharacterVoice extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(16384);
    this.position = 0;
    this.window = Math.round(sampleRate * .052);
    this.phase = 0;
    this.robotPhase = 0;
    this.ratio = 1;
    this.shift = 0;
    this.robot = 0;
    this.targetRatio = 1;
    this.targetRobot = 0;
    this.port.onmessage = ({ data }) => {
      this.targetRatio = 2 ** (data.semitones / 12);
      this.targetRobot = data.robot;
    };
  }

  read(delay) {
    const position = this.position - delay + this.buffer.length;
    const index = Math.floor(position);
    const fraction = position - index;
    const mask = this.buffer.length - 1;
    return this.buffer[index & mask] * (1 - fraction) + this.buffer[(index + 1) & mask] * fraction;
  }

  process(inputs, outputs) {
    const input = inputs[0]?.[0];
    const output = outputs[0][0];
    const fade = 1 / (sampleRate * .024);
    for (let i = 0; i < output.length; i++) {
      const dry = input?.[i] ?? 0;
      this.buffer[this.position] = dry;
      this.ratio += (this.targetRatio - this.ratio) * fade;
      this.robot += (this.targetRobot - this.robot) * fade;
      this.shift += (Number(this.targetRatio !== 1) - this.shift) * fade;
      const other = (this.phase + .5) % 1;
      const weight = .5 - .5 * Math.cos(this.phase * 2 * Math.PI);
      const shifted = this.read(5 + this.phase * this.window) * weight + this.read(5 + other * this.window) * (1 - weight);
      const voice = dry * (1 - this.shift) + shifted * this.shift;
      output[i] = voice * (1 - this.robot + Math.sin(this.robotPhase) * this.robot * .88);
      this.robotPhase = (this.robotPhase + 2 * Math.PI * 46 / sampleRate) % (2 * Math.PI);
      this.phase = (this.phase + (1 - this.ratio) / this.window + 1) % 1;
      this.position = (this.position + 1) % this.buffer.length;
    }
    return true;
  }
}

registerProcessor('mayne-character-voice', CharacterVoice);
