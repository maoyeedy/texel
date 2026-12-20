import React from "react";
import { GLOBAL_EVENT, Observer } from "../Observer.ts";

/** Image entry as rendered by a tree leaf item. */
export interface IImagesTreeImage {
  src: string;
  selected?: boolean;
  current?: boolean;
}

/** A node of the images tree: either a folder (with items) or a file leaf (with img). */
export interface IImagesTreeItem {
  isFolder?: boolean;
  selected?: boolean;
  name: string;
  path: string;
  items?: IImagesTreeItem[];
  img?: IImagesTreeImage;
}

interface IImagesTreeProps {
  data: IImagesTreeItem;
}

class ImagesTree extends React.Component<IImagesTreeProps> {
  constructor(props: IImagesTreeProps) {
    super(props);
  }

  render(): React.ReactElement {
    return <TreePart data={this.props.data} />;
  }
}

class TreePart extends React.Component<IImagesTreeProps> {
  constructor(props: IImagesTreeProps) {
    super(props);
  }

  render(): React.ReactElement {
    if (!this.props.data || !this.props.data.items || !this.props.data.items.length) {
      return <span>&nbsp;</span>;
    }

    return (
      <div>
        {this.props.data.items.map((item) => {
          const key = item.path;

          if (item.isFolder) {
            return (
              <TreeView key={"tree-folder-" + key} data={item}>
                <TreePart data={item} />
              </TreeView>
            );
          }

          return <TreeItem key={"tree-item-" + key} data={item} />;
        })}
      </div>
    );
  }
}

class TreeItem extends React.Component<IImagesTreeProps> {
  constructor(props: IImagesTreeProps) {
    super(props);

    this.onSelect = this.onSelect.bind(this);
  }

  onSelect(e: React.MouseEvent<HTMLDivElement>): boolean {
    Observer.emit(GLOBAL_EVENT.IMAGE_ITEM_SELECTED, {
      isFolder: false,
      path: this.props.data.path,
      ctrlKey: e.ctrlKey,
      shiftKey: e.shiftKey,
    });

    e.preventDefault();
    e.stopPropagation();
    return false;
  }

  render(): React.ReactElement {
    return (
      <div className={"image-list-item" + (this.props.data.img!.selected ? " back-400" : "") + (this.props.data.img!.current ? " image-list-item-current" : "")} onClick={this.onSelect}>
        <div className="image-list-image-container">
          <img src={this.props.data.img!.src} className="image-list-image" />
        </div>
        <div className="image-list-name-container">{this.props.data.name}</div>
      </div>
    );
  }
}

interface ITreeViewProps {
  data: IImagesTreeItem;
  defaultCollapsed?: boolean;
  children?: React.ReactNode;
}

interface ITreeViewState {
  collapsed?: boolean;
}

class TreeView extends React.Component<ITreeViewProps, ITreeViewState> {
  constructor(props: ITreeViewProps) {
    super(props);

    this.handleClick = this.handleClick.bind(this);
    this.handleCollapse = this.handleCollapse.bind(this);

    this.state = {
      collapsed: this.props.defaultCollapsed,
    };
  }

  handleCollapse(e: React.MouseEvent<HTMLDivElement>): boolean {
    this.setState({ collapsed: !this.state.collapsed });

    e.preventDefault();
    e.stopPropagation();
    return false;
  }

  handleClick(e: React.MouseEvent<HTMLDivElement>): boolean {
    Observer.emit(GLOBAL_EVENT.IMAGE_ITEM_SELECTED, {
      isFolder: true,
      path: this.props.data.path,
      ctrlKey: e.ctrlKey,
      shiftKey: e.shiftKey,
    });

    e.preventDefault();
    e.stopPropagation();
    return false;
  }

  render(): React.ReactElement {
    const collapsed = this.state.collapsed;
    const label = this.props.data.name;
    const children = this.props.children;

    let arrowClass = "tree-view-arrow";
    let containerClass = "tree-view-children";
    if (collapsed) {
      arrowClass += " tree-view-arrow-collapsed";
      containerClass += " tree-view-children-collapsed";
    }

    const arrow = <div className={arrowClass} onClick={this.handleCollapse} />;
    const folderIcon = <div className="tree-view-folder"></div>;

    return (
      <div className="tree-view" onClick={this.handleClick}>
        <div className={"tree-view-item" + (this.props.data.selected ? " back-400" : "")}>
          {arrow}
          {folderIcon}
          {label}
        </div>
        <div className={containerClass}>{children}</div>
      </div>
    );
  }
}

export default ImagesTree;
