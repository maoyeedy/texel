import EventEmitter from 'eventemitter3';
import type { IImageEntry } from './types.ts';

class SelectedItemsPool extends EventEmitter {
    pool: IImageEntry[];

    constructor() {
        super();

        this.pool = [];
    }

    exists(item: IImageEntry): boolean {
        return this.pool.indexOf(item) >= 0;
    }

    add(item: IImageEntry): void {
        if(this.exists(item)) return;
        this.pool.push(item);
        this.emitChanges();
    }

    remove(item: IImageEntry): void {
        const ix = this.pool.indexOf(item);
        if(ix >= 0) {
            this.pool.splice(ix, 1);
            this.emitChanges();
        }
    }

    clear(): void {
        this.pool = [];
        this.emitChanges();
    }

    clearAndAdd(item: IImageEntry): void {
        this.pool = [item];
        this.emitChanges();
    }

    emitChanges(): void {
        this.emit("changed", this.pool);
    }
}

const SelectedItems = new SelectedItemsPool();

export default SelectedItems;
