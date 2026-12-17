import { SoundPlayer } from './SoundPlayer';

const STORAGE_KEY = 'colortile2.volume';

interface SavedVolume {
  volume: number; // 0〜100
  muted: boolean;
}

/** スピーカーのアイコン（音量に応じて波の数が変わる。ミュート時は × 印） */
function speakerIcon(level: 'muted' | 'low' | 'high'): string {
  const body = '<path d="M3 9v6h4l5 4V5L7 9H3z" fill="currentColor"/>';
  const waves = {
    muted: '<path d="M16 9l6 6M22 9l-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    low: '<path d="M15.5 9.5a3.5 3.5 0 0 1 0 5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>',
    high:
      '<path d="M15.5 9.5a3.5 3.5 0 0 1 0 5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>' +
      '<path d="M18 6.5a7.5 7.5 0 0 1 0 11" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>',
  }[level];
  return `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">${body}${waves}</svg>`;
}

/**
 * 画面右下の音量調節バー。
 * 設定はブラウザ（localStorage）に保存し、次回も同じ音量にする。
 */
export class VolumeControl {
  private readonly button: HTMLButtonElement;
  private readonly slider: HTMLInputElement;

  constructor(
    container: HTMLElement,
    private readonly sound: SoundPlayer,
  ) {
    const saved = this.load();
    sound.volume = saved.volume / 100;
    sound.muted = saved.muted;

    const el = document.createElement('div');
    el.className = 'volume-control';
    el.innerHTML = `
      <button type="button" class="volume-button"></button>
      <input type="range" class="volume-slider" min="0" max="100" step="1" aria-label="音量" />`;
    container.appendChild(el);

    this.button = el.querySelector('.volume-button')!;
    this.slider = el.querySelector('.volume-slider')!;
    this.slider.value = String(saved.volume);

    // ドラッグ中は音量だけ変える
    this.slider.addEventListener('input', () => {
      sound.volume = Number(this.slider.value) / 100;
      if (sound.volume > 0) sound.muted = false;
      this.update();
    });
    // 離したときに試し音を鳴らして保存
    this.slider.addEventListener('change', () => {
      sound.play('success');
      this.save();
    });
    this.button.addEventListener('click', () => {
      sound.muted = !sound.muted;
      // 音量 0 のままミュート解除したら、聞こえる音量に戻す
      if (!sound.muted && sound.volume === 0) {
        sound.volume = 0.5;
        this.slider.value = '50';
      }
      this.update();
      this.save();
    });

    this.update();
  }

  private update(): void {
    const off = this.sound.muted || this.sound.volume === 0;
    const level = off ? 'muted' : this.sound.volume < 0.5 ? 'low' : 'high';
    this.button.innerHTML = speakerIcon(level);
    this.button.setAttribute('aria-label', off ? 'ミュート解除' : 'ミュート');
    this.button.title = off ? 'ミュート解除' : 'ミュート';
    // スライダーの塗りつぶし部分（ミュート中は 0 として表示）
    const shown = off ? 0 : Number(this.slider.value);
    this.slider.style.setProperty('--fill', `${shown}%`);
    this.slider.classList.toggle('muted', this.sound.muted);
  }

  private load(): SavedVolume {
    const fallback: SavedVolume = { volume: 70, muted: false };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const v = JSON.parse(raw) as Partial<SavedVolume>;
      const volume = typeof v.volume === 'number' ? Math.min(100, Math.max(0, v.volume)) : fallback.volume;
      return { volume, muted: v.muted === true };
    } catch {
      return fallback;
    }
  }

  private save(): void {
    try {
      const data: SavedVolume = { volume: Number(this.slider.value), muted: this.sound.muted };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // 保存できない環境（プライベートモードなど）では、その場の設定だけ使う
    }
  }
}
