import React from "react";

class OldBrowserBlocker extends React.Component {
  private shaderRef = React.createRef<HTMLDivElement>();

  constructor(props: Record<string, never>) {
    super(props);
  }

  render(): React.ReactElement {
    let ok = true;

    //check local storage
    if (!window.localStorage) ok = false;

    //check file reader
    if (!window.FileReader) ok = false;

    //check canvas
    const canvas = document.createElement("canvas");
    if (!canvas.getContext) ok = false;

    //check ajax
    if (!window.XMLHttpRequest) ok = false;

    if (!ok) {
      return (
        <div ref={this.shaderRef} className="old-browser-shader">
          <div className="old-browser-content">
            Sorry, but your browser is too old for this application...
            <br />
            <br />
            Please, use one of modern browsers:
            <br />
            <br />
            <br />
            <a href="https://www.google.ru/chrome/browser/" target="_blank" title="Google Chrome">
              <img src="static/images/browser/chrome.png" />
            </a>
            <a href="https://www.mozilla.org/firefox/" target="_blank" title="Firefox">
              <img src="static/images/browser/firefox.png" />
            </a>
            <a href="https://www.opera.com/download" target="_blank" title="Google Chrome">
              <img src="static/images/browser/opera.png" />
            </a>
            <a href="https://www.microsoft.com/windows/microsoft-edge" target="_blank" title="Microsoft Edge">
              <img src="static/images/browser/edge.png" />
            </a>
          </div>
        </div>
      );
    } else {
      return <span> </span>;
    }
  }
}

export default OldBrowserBlocker;
