import React from "react";
import I18 from "../utils/I18.ts";
import { GLOBAL_EVENT, Observer } from "../Observer.ts";
import { smartSortImages } from "../utils/common.ts";
import type { IPackedRect } from "../types.ts";
import type { IPackedSheetData } from "./TextureView.tsx";

interface ISpritesPlayerProps {
  data: IPackedSheetData[] | null;
  start: boolean;
  textureBack: string;
}

/** A sprite config paired with the sheet canvas it is drawn from. */
interface IPlayerTexture {
  config: IPackedRect;
  baseTexture: HTMLCanvasElement;
}

class SpritesPlayer extends React.Component<ISpritesPlayerProps> {
  private textures: IPlayerTexture[];
  private currentTextures: IPlayerTexture[];
  private currentFrame: number;

  private width: number;
  private height: number;

  private updateTimer: ReturnType<typeof setTimeout> | null;

  private selectedImages: string[];

  private containerRef = React.createRef<HTMLDivElement>();
  private playerContainerRef = React.createRef<HTMLDivElement>();
  private viewRef = React.createRef<HTMLCanvasElement>();
  private bufferRef = React.createRef<HTMLCanvasElement>();
  private speedRef = React.createRef<HTMLInputElement>();
  private fpsRef = React.createRef<HTMLDivElement>();

  constructor(props: ISpritesPlayerProps) {
    super(props);

    this.textures = [];

    this.currentTextures = [];
    this.currentFrame = 0;

    this.width = 0;
    this.height = 0;

    this.updateTimer = null;

    this.selectedImages = [];

    this.update = this.update.bind(this);
    this.forceUpdate = this.forceUpdate.bind(this);
    this.updateCurrentTextures = this.updateCurrentTextures.bind(this);
    this.onSpeedChange = this.onSpeedChange.bind(this);

    Observer.on(GLOBAL_EVENT.IMAGES_LIST_SELECTED_CHANGED, this.onImagesSelected, this);
  }

  onImagesSelected(list: string[] = []): void {
    this.selectedImages = list;
    this.updateCurrentTextures();
  }

  componentDidMount(): void {
    if (this.props.start) this.setup();
    else this.stop();
  }

  componentDidUpdate(): void {
    if (this.props.start) this.setup();
    else this.stop();
  }

  setup(): void {
    this.playerContainerRef.current!.className = "player-view-container " + this.props.textureBack;

    this.textures = [];

    if (!this.props.data) return;

    this.width = 0;
    this.height = 0;

    for (const part of this.props.data) {
      const baseTexture = part.buffer;

      for (const config of part.data) {
        if (this.width < config.sourceSize.w) this.width = config.sourceSize.w;
        if (this.height < config.sourceSize.h) this.height = config.sourceSize.h;

        this.textures.push({
          config: config,
          baseTexture: baseTexture,
        });
      }
    }

    if (this.width < 256) this.width = 256;
    if (this.height < 200) this.height = 200;

    const canvas = this.viewRef.current!;
    canvas.width = this.width;
    canvas.height = this.height;

    this.updateCurrentTextures();
  }

  // Note: shadows React.Component.forceUpdate, kept from the original code.
  forceUpdate(e?: any): void {
    const key = e.keyCode || e.which;
    if (key === 13) this.updateCurrentTextures();
  }

  onSpeedChange(e: React.ChangeEvent<HTMLInputElement>): void {
    this.fpsRef.current!.innerHTML = e.target.value + " fps";
  }

  updateCurrentTextures(): void {
    let textures: IPlayerTexture[] = [];

    for (const tex of this.textures) {
      if (!tex.config.cloned && this.selectedImages.indexOf(tex.config.file as string) >= 0) {
        textures.push(tex);
      }

      if (tex.config.cloned && this.selectedImages.indexOf(tex.config.originalFile as string) >= 0) {
        textures.push(tex);
      }
    }

    textures = textures.sort((a, b) => {
      return smartSortImages(a.config.name, b.config.name);
    });

    this.currentTextures = textures;
    this.currentFrame = 0;
    this.update(true);
  }

  update(skipFrameUpdate?: boolean): void {
    if (this.updateTimer !== null) clearTimeout(this.updateTimer);

    if (!skipFrameUpdate) {
      this.currentFrame++;
      if (this.currentFrame >= this.currentTextures.length) {
        this.currentFrame = 0;
      }
    }
    this.renderTexture();

    this.updateTimer = setTimeout(this.update, 1000 / Number(this.speedRef.current!.value));
  }

  renderTexture(): void {
    const ctx = this.viewRef.current!.getContext("2d")!;

    ctx.clearRect(0, 0, this.width, this.height);

    const texture = this.currentTextures[this.currentFrame];
    if (!texture) return;

    const buffer = this.bufferRef.current!;
    buffer.width = texture.config.sourceSize.w;
    buffer.height = texture.config.sourceSize.h;

    const bufferCtx = buffer.getContext("2d")!;
    bufferCtx.clearRect(0, 0, texture.config.sourceSize.w, texture.config.sourceSize.h);

    const x = this.width / 2,
      y = this.height / 2;

    if (texture.config.rotated) {
      bufferCtx.save();

      bufferCtx.translate(texture.config.spriteSourceSize.x + texture.config.spriteSourceSize.w / 2, texture.config.spriteSourceSize.y + texture.config.spriteSourceSize.h / 2);
      bufferCtx.rotate(-Math.PI / 2);

      bufferCtx.drawImage(
        texture.baseTexture,
        texture.config.frame.x,
        texture.config.frame.y,
        texture.config.frame.h,
        texture.config.frame.w,
        -texture.config.spriteSourceSize.h / 2,
        -texture.config.spriteSourceSize.w / 2,
        texture.config.spriteSourceSize.h,
        texture.config.spriteSourceSize.w,
      );

      bufferCtx.restore();
    } else {
      bufferCtx.drawImage(
        texture.baseTexture,
        texture.config.frame.x,
        texture.config.frame.y,
        texture.config.frame.w,
        texture.config.frame.h,
        texture.config.spriteSourceSize.x,
        texture.config.spriteSourceSize.y,
        texture.config.spriteSourceSize.w,
        texture.config.spriteSourceSize.h,
      );
    }

    ctx.drawImage(
      buffer,
      0,
      0,
      texture.config.sourceSize.w,
      texture.config.sourceSize.h,
      x - texture.config.sourceSize.w / 2,
      y - texture.config.sourceSize.h / 2,
      texture.config.sourceSize.w,
      texture.config.sourceSize.h,
    );
  }

  stop(): void {
    if (this.updateTimer !== null) clearTimeout(this.updateTimer);
  }

  render(): React.ReactElement {
    return (
      <div ref={this.containerRef} className="player-container">
        <div className="player-window border-color-gray">
          <div ref={this.playerContainerRef}>
            <canvas ref={this.viewRef}> </canvas>
            <canvas ref={this.bufferRef} className="player-buffer">
              {" "}
            </canvas>
          </div>
          <div>
            <table>
              <tbody>
                <tr>
                  <td>{I18.f("ANIMATION_SPEED")}</td>
                  <td>
                    <input type="range" ref={this.speedRef} max="60" min="1" defaultValue="10" onChange={this.onSpeedChange} />
                  </td>
                  <td>
                    <div ref={this.fpsRef} className="player-fps">
                      10 fps
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }
}

export default SpritesPlayer;
