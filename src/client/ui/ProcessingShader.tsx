import React from "react";

import I18 from "../utils/I18.ts";

class ProcessingShader extends React.Component {
  private shaderRef = React.createRef<HTMLDivElement>();
  private showTimer: ReturnType<typeof setTimeout> | null;

  constructor(props: Record<string, never>) {
    super(props);

    this.showTimer = null;
  }

  componentDidMount(): void {
    const shader = this.shaderRef.current;
    if (shader) {
      shader.style.visibility = "hidden";

      this.showTimer = setTimeout(() => {
        shader.style.visibility = "visible";
      }, 100);
    }
  }

  componentWillUnmount(): void {
    if (this.showTimer !== null) clearTimeout(this.showTimer);
  }

  render(): React.ReactElement {
    return (
      <div ref={this.shaderRef} className="processing-shader color-white">
        <div className="processing-content">{I18.f("PLEASE_WAIT")}</div>
      </div>
    );
  }
}

export default ProcessingShader;
