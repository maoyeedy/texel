import React from "react";

import { Observer, GLOBAL_EVENT } from "../Observer.ts";
import appInfo from "../../../package.json";

class MainHeader extends React.Component {
  constructor(props: Record<string, never>) {
    super(props);
  }

  showSplitter(): void {
    Observer.emit(GLOBAL_EVENT.SHOW_SHEET_SPLITTER);
  }

  render(): React.ReactElement {
    return (
      <div className="main-header back-900 color-white">
        <div className="main-header-app-name">
          <img src="static/images/logo.png" />
          {appInfo.displayName} {appInfo.version}
        </div>

        <div className="main-header-controls">
          <div className="btn back-700 border-color-gray color-white" onClick={this.showSplitter}>
            Split sheet
          </div>
        </div>
      </div>
    );
  }
}

export default MainHeader;
