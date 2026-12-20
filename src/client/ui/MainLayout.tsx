import React from "react";

import ImagesList from "./ImagesList.tsx";
import MainHeader from "./MainHeader.tsx";
import PackProperties from "./PackProperties.tsx";
import PackResults from "./PackResults.tsx";
import MessageBox from "./MessageBox.tsx";
import type { IMessageBoxButton } from "./MessageBox.tsx";
import ProcessingShader from "./ProcessingShader.tsx";
import OldBrowserBlocker from "./OldBrowserBlocker.tsx";
import About from "./About.tsx";
import EditCustomExporter from "./EditCustomExporter.tsx";
import SheetSplitter from "./SheetSplitter.tsx";

import { Observer, GLOBAL_EVENT } from "../Observer.ts";

interface IMainLayoutState {
  messageBox: React.ReactNode;
  shader: boolean;
  about: boolean;
  editCustomExporter: boolean;
  sheetSplitter: boolean;
}

class MainLayout extends React.Component<Record<string, never>, IMainLayoutState> {
  constructor(props: Record<string, never>) {
    super(props);

    this.state = {
      messageBox: false,
      shader: false,
      about: false,
      editCustomExporter: false,
      sheetSplitter: false,
    };

    this.closeMessage = this.closeMessage.bind(this);

    Observer.on(GLOBAL_EVENT.SHOW_MESSAGE, this.showMessage, this);
    Observer.on(GLOBAL_EVENT.SHOW_SHADER, this.showShader, this);
    Observer.on(GLOBAL_EVENT.HIDE_SHADER, this.hideShader, this);
    Observer.on(GLOBAL_EVENT.SHOW_ABOUT, this.showAbout, this);
    Observer.on(GLOBAL_EVENT.HIDE_ABOUT, this.hideAbout, this);
    Observer.on(GLOBAL_EVENT.SHOW_EDIT_CUSTOM_EXPORTER, this.showEditCustomExporter, this);
    Observer.on(GLOBAL_EVENT.HIDE_EDIT_CUSTOM_EXPORTER, this.hideEditCustomExporter, this);
    Observer.on(GLOBAL_EVENT.SHOW_SHEET_SPLITTER, this.showSheetSplitter, this);
    Observer.on(GLOBAL_EVENT.HIDE_SHEET_SPLITTER, this.hideSheetSplitter, this);
  }

  showMessage(content: React.ReactNode, buttons: Record<string, IMessageBoxButton> | null = null): void {
    if (this.state.messageBox) return;

    const box = <MessageBox content={content} buttons={buttons} closeCallback={this.closeMessage} />;
    this.setState({ messageBox: box });
  }

  closeMessage(): void {
    this.setState({ messageBox: null });
  }

  showShader(): void {
    this.setState({ shader: true });
  }

  hideShader(): void {
    this.setState({ shader: false });
  }

  showAbout(): void {
    this.setState({ about: true });
  }

  hideAbout(): void {
    this.setState({ about: false });
  }

  showEditCustomExporter(): void {
    this.setState({ editCustomExporter: true });
  }

  hideEditCustomExporter(): void {
    this.setState({ editCustomExporter: false });
  }

  showSheetSplitter(): void {
    this.setState({ sheetSplitter: true });
  }

  hideSheetSplitter(): void {
    this.setState({ sheetSplitter: false });
  }

  render(): React.ReactElement {
    const shader = this.state.shader ? <ProcessingShader /> : null;
    const about = this.state.about ? <About /> : null;
    const editCustomExporter = this.state.editCustomExporter ? <EditCustomExporter /> : null;
    const sheetSplitter = this.state.sheetSplitter ? <SheetSplitter /> : null;

    return (
      <div className="main-wrapper">
        <MainHeader />

        <div className="main-layout border-color-gray">
          <ImagesList />
          <PackProperties />
          <PackResults />
          <OldBrowserBlocker />
          {about}
          {editCustomExporter}
          {sheetSplitter}
          {shader}
          {this.state.messageBox}
        </div>
      </div>
    );
  }
}

export default MainLayout;
