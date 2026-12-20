class FileSystem {
    static addImages(callback?: (...args: any[]) => void): void {}
    static addFolder(callback?: (...args: any[]) => void): void {}
    static selectFolder(): string | undefined {
        return undefined;
    }
}

export default FileSystem;
