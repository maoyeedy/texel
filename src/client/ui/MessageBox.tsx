import React from "react";

import I18 from "../utils/I18.ts";

/** A single message box button descriptor. */
export interface IMessageBoxButton {
  caption: string;
  callback?: () => void;
}

interface IMessageBoxProps {
  content: React.ReactNode;
  buttons?: Record<string, IMessageBoxButton> | null;
  closeCallback: () => void;
}

class MessageBox extends React.Component<IMessageBoxProps> {
  private buttons: Record<string, IMessageBoxButton>;

  constructor(props: IMessageBoxProps) {
    super(props);

    this.buttons = this.props.buttons || {};

    if (!this.props.buttons) {
      this.buttons = {
        ok: { caption: I18.f("OK") },
      };
    }

    this.close = this.close.bind(this);
  }

  close(): void {
    this.props.closeCallback();
  }

  render(): React.ReactElement {
    const buttons: React.ReactElement[] = [];

    for (const key of Object.keys(this.buttons)) {
      const btn = this.buttons[key];
      buttons.push(<MessageBoxButton key={"btn-" + key} caption={btn.caption} callback={btn.callback} parentBox={this} />);
    }

    return (
      <div className="message-box-wrapper">
        <div className="message-box-window">
          <div className="message-box-content">{this.props.content}</div>
          <div className="message-box-buttons">{buttons}</div>
        </div>
      </div>
    );
  }
}

interface IMessageBoxButtonProps {
  caption: string;
  callback?: () => void;
  parentBox?: MessageBox;
}

class MessageBoxButton extends React.Component<IMessageBoxButtonProps> {
  constructor(props: IMessageBoxButtonProps) {
    super(props);

    this.onClick = this.onClick.bind(this);
  }

  onClick(): void {
    if (this.props.callback) this.props.callback();
    if (this.props.parentBox) this.props.parentBox.close();
  }

  render(): React.ReactElement {
    return (
      <div className="btn back-600 border-color-gray color-white" onClick={this.onClick}>
        {this.props.caption}
      </div>
    );
  }
}

export default MessageBox;
