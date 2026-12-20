import Packer from "./Packer.ts";
import type { IPackerMethodProps } from "./Packer.ts";
import Rect from "../math/Rect.ts";
import type { IPackedRect } from "../types.ts";

const METHOD: Record<string, string> = {
    BestShortSideFit: "BestShortSideFit",
    BestLongSideFit: "BestLongSideFit",
    BestAreaFit: "BestAreaFit",
    BottomLeftRule: "BottomLeftRule",
    ContactPointRule: "ContactPointRule"
};

/** Mutable score holder passed by reference into the scoring functions. */
interface IScore {
    value: number;
}

class MaxRectsBin extends Packer {

    usedRectangles: Rect[] = [];
    freeRectangles: Rect[] = [];

    binWidth: number;
    binHeight: number;
    allowRotate: boolean;

    constructor(width: number, height: number, allowRotate: boolean = false) {
        super();

        this.binWidth = width;
        this.binHeight = height;
        this.allowRotate = allowRotate;

        this.freeRectangles.push(new Rect(0, 0, width, height));
    }

    pack(data: IPackedRect[], method: string): IPackedRect[] {
        const res = this.insert2(data, method);
        return res;
    }

    insert(width: number, height: number, method: string = METHOD.BestShortSideFit): Rect {
        let newNode = new Rect();
        const score1: IScore = {value: 0};
        const score2: IScore = {value: 0};

        switch(method) {
            case METHOD.BestShortSideFit:
                newNode = this._findPositionForNewNodeBestShortSideFit(width, height, score1, score2);
                break;
            case METHOD.BottomLeftRule:
                newNode = this._findPositionForNewNodeBottomLeft(width, height, score1, score2);
                break;
            case METHOD.ContactPointRule:
                newNode = this._findPositionForNewNodeContactPoint(width, height, score1);
                break;
            case METHOD.BestLongSideFit:
                newNode = this._findPositionForNewNodeBestLongSideFit(width, height, score2, score1);
                break;
            case METHOD.BestAreaFit:
                newNode = this._findPositionForNewNodeBestAreaFit(width, height, score1, score2);
                break;
        }

        if (newNode.height === 0){
            return newNode;
        }

        this._placeRectangle(newNode);
        return newNode;
    }

    insert2(rectangles: IPackedRect[], method: string): IPackedRect[] {
        const res: IPackedRect[] = [];

        while(rectangles.length > 0) {
            let bestScore1 = Infinity;
            let bestScore2 = Infinity;
            let bestRectangleIndex = -1;
            let bestNode = new Rect();

            for(let i= 0; i < rectangles.length; i++) {
                const score1: IScore = {value: 0};
                const score2: IScore = {value: 0};
                const newNode = this._scoreRectangle(rectangles[i].frame.w, rectangles[i].frame.h, method, score1, score2);

                if (score1.value < bestScore1 || (score1.value == bestScore1 && score2.value < bestScore2)) {
                    bestScore1 = score1.value;
                    bestScore2 = score2.value;
                    bestNode = newNode;
                    bestRectangleIndex = i;
                }
            }

            if (bestRectangleIndex == -1) {
                return res;
            }

            this._placeRectangle(bestNode);
            const rect = rectangles.splice(bestRectangleIndex, 1)[0];
            rect.frame.x = bestNode.x;
            rect.frame.y = bestNode.y;

            if(rect.frame.w != bestNode.width || rect.frame.h != bestNode.height) {
                rect.rotated = true;
            }

            res.push(rect);
        }
        return res;
    }

    _placeRectangle(node: Rect): void {
        let numRectanglesToProcess = this.freeRectangles.length;
        for(let i= 0; i < numRectanglesToProcess; i++) {
            if (this._splitFreeNode(this.freeRectangles[i], node)) {
                this.freeRectangles.splice(i,1);
                i--;
                numRectanglesToProcess--;
            }
        }

        this._pruneFreeList();
        this.usedRectangles.push(node);
    }

    _scoreRectangle(width: number, height: number, method: string, score1: IScore, score2: IScore): Rect {
        let newNode = new Rect();
        score1.value = Infinity;
        score2.value = Infinity;
        switch(method) {
            case METHOD.BestShortSideFit:
                newNode = this._findPositionForNewNodeBestShortSideFit(width, height, score1, score2);
                break;
            case METHOD.BottomLeftRule:
                newNode = this._findPositionForNewNodeBottomLeft(width, height, score1, score2);
                break;
            case METHOD.ContactPointRule:
                newNode = this._findPositionForNewNodeContactPoint(width, height, score1);
                score1.value = -score1.value;
                break;
            case METHOD.BestLongSideFit:
                newNode = this._findPositionForNewNodeBestLongSideFit(width, height, score2, score1);
                break;
            case METHOD.BestAreaFit:
                newNode = this._findPositionForNewNodeBestAreaFit(width, height, score1, score2);
                break;
        }

        if (newNode.height === 0) {
            score1.value = Infinity;
            score2.value = Infinity;
        }

        return newNode;
    }

    _occupancy(): number {
        const usedRectangles = this.usedRectangles;
        let usedSurfaceArea = 0;
        for(let i= 0; i < usedRectangles.length; i++) {
            usedSurfaceArea += usedRectangles[i].width * usedRectangles[i].height;
        }

        return usedSurfaceArea/(this.binWidth * this.binHeight);
    }

    _findPositionForNewNodeBottomLeft(width: number, height: number, bestY: IScore, bestX: IScore): Rect {
        const freeRectangles = this.freeRectangles;
        const bestNode = new Rect();

        bestY.value = Infinity;
        let rect: Rect;
        let topSideY: number;
        for(let i= 0; i < freeRectangles.length; i++) {
            rect = freeRectangles[i];
            if (rect.width >= width && rect.height >= height) {
                topSideY = rect.y + height;
                if (topSideY < bestY.value || (topSideY == bestY.value && rect.x < bestX.value)) {
                    bestNode.x = rect.x;
                    bestNode.y = rect.y;
                    bestNode.width = width;
                    bestNode.height = height;
                    bestY.value = topSideY;
                    bestX.value = rect.x;
                }
            }
            if (this.allowRotate && rect.width >= height && rect.height >= width) {
                topSideY = rect.y + width;
                if (topSideY < bestY.value || (topSideY == bestY.value && rect.x < bestX.value)) {
                    bestNode.x = rect.x;
                    bestNode.y = rect.y;
                    bestNode.width = height;
                    bestNode.height = width;
                    bestY.value = topSideY;
                    bestX.value = rect.x;
                }
            }
        }
        return bestNode;
    }

    _findPositionForNewNodeBestShortSideFit(width: number, height: number, bestShortSideFit: IScore, bestLongSideFit: IScore): Rect {
        const freeRectangles = this.freeRectangles;
        const bestNode = new Rect();

        bestShortSideFit.value = Infinity;

        let rect: Rect,
            leftoverHoriz: number,
            leftoverVert: number,
            shortSideFit: number,
            longSideFit: number;

        for(let i= 0; i < freeRectangles.length; i++) {
            rect = freeRectangles[i];
            if (rect.width >= width && rect.height >= height) {
                leftoverHoriz = Math.abs(rect.width - width);
                leftoverVert = Math.abs(rect.height - height);
                shortSideFit = Math.min(leftoverHoriz, leftoverVert);
                longSideFit = Math.max(leftoverHoriz, leftoverVert);

                if (shortSideFit < bestShortSideFit.value || (shortSideFit == bestShortSideFit.value && longSideFit < bestLongSideFit.value)) {
                    bestNode.x = rect.x;
                    bestNode.y = rect.y;
                    bestNode.width = width;
                    bestNode.height = height;
                    bestShortSideFit.value = shortSideFit;
                    bestLongSideFit.value = longSideFit;
                }
            }

            let flippedLeftoverHoriz: number,
                flippedLeftoverVert: number,
                flippedShortSideFit: number,
                flippedLongSideFit: number;

            if (this.allowRotate && rect.width >= height && rect.height >= width) {
                flippedLeftoverHoriz = Math.abs(rect.width - height);
                flippedLeftoverVert = Math.abs(rect.height - width);
                flippedShortSideFit = Math.min(flippedLeftoverHoriz, flippedLeftoverVert);
                flippedLongSideFit = Math.max(flippedLeftoverHoriz, flippedLeftoverVert);

                if (flippedShortSideFit < bestShortSideFit.value || (flippedShortSideFit == bestShortSideFit.value && flippedLongSideFit < bestLongSideFit.value)) {
                    bestNode.x = rect.x;
                    bestNode.y = rect.y;
                    bestNode.width = height;
                    bestNode.height = width;
                    bestShortSideFit.value = flippedShortSideFit;
                    bestLongSideFit.value = flippedLongSideFit;
                }
            }
        }

        return bestNode;
    }

    _findPositionForNewNodeBestLongSideFit(width: number, height: number, bestShortSideFit: IScore, bestLongSideFit: IScore): Rect {
        const freeRectangles = this.freeRectangles;
        const bestNode = new Rect();
        bestLongSideFit.value = Infinity;

        let rect: Rect,
            leftoverHoriz: number,
            leftoverVert: number,
            shortSideFit: number,
            longSideFit: number;

        for(let i= 0; i < freeRectangles.length; i++) {
            rect = freeRectangles[i];

            if (rect.width >= width && rect.height >= height) {
                leftoverHoriz = Math.abs(rect.width - width);
                leftoverVert = Math.abs(rect.height - height);
                shortSideFit = Math.min(leftoverHoriz, leftoverVert);
                longSideFit = Math.max(leftoverHoriz, leftoverVert);

                if (longSideFit < bestLongSideFit.value || (longSideFit == bestLongSideFit.value && shortSideFit < bestShortSideFit.value)) {
                    bestNode.x = rect.x;
                    bestNode.y = rect.y;
                    bestNode.width = width;
                    bestNode.height = height;
                    bestShortSideFit.value = shortSideFit;
                    bestLongSideFit.value = longSideFit;
                }
            }

            if (this.allowRotate && rect.width >= height && rect.height >= width) {
                leftoverHoriz = Math.abs(rect.width - height);
                leftoverVert = Math.abs(rect.height - width);
                shortSideFit = Math.min(leftoverHoriz, leftoverVert);
                longSideFit = Math.max(leftoverHoriz, leftoverVert);

                if (longSideFit < bestLongSideFit.value || (longSideFit == bestLongSideFit.value && shortSideFit < bestShortSideFit.value)) {
                    bestNode.x = rect.x;
                    bestNode.y = rect.y;
                    bestNode.width = height;
                    bestNode.height = width;
                    bestShortSideFit.value = shortSideFit;
                    bestLongSideFit.value = longSideFit;
                }
            }
        }
        return bestNode;
    }

    _findPositionForNewNodeBestAreaFit(width: number, height: number, bestAreaFit: IScore, bestShortSideFit: IScore): Rect {
        const freeRectangles = this.freeRectangles;
        const bestNode = new Rect();

        bestAreaFit.value = Infinity;

        let rect: Rect,
            leftoverHoriz: number,
            leftoverVert: number,
            shortSideFit: number,
            areaFit: number;

        for(let i= 0; i < freeRectangles.length; i++) {
            rect = freeRectangles[i];
            areaFit = rect.width * rect.height - width * height;

            if (rect.width >= width && rect.height >= height) {
                leftoverHoriz = Math.abs(rect.width - width);
                leftoverVert = Math.abs(rect.height - height);
                shortSideFit = Math.min(leftoverHoriz, leftoverVert);

                if (areaFit < bestAreaFit.value || (areaFit == bestAreaFit.value && shortSideFit < bestShortSideFit.value)) {
                    bestNode.x = rect.x;
                    bestNode.y = rect.y;
                    bestNode.width = width;
                    bestNode.height = height;
                    bestShortSideFit.value = shortSideFit;
                    // Original assigns the raw number here instead of bestAreaFit.value.
                    // Kept as-is (via cast) to preserve exact runtime behavior.
                    bestAreaFit = areaFit as unknown as IScore;
                }
            }

            if (this.allowRotate && rect.width >= height && rect.height >= width) {
                leftoverHoriz = Math.abs(rect.width - height);
                leftoverVert = Math.abs(rect.height - width);
                shortSideFit = Math.min(leftoverHoriz, leftoverVert);

                if (areaFit < bestAreaFit.value || (areaFit == bestAreaFit.value && shortSideFit < bestShortSideFit.value)) {
                    bestNode.x = rect.x;
                    bestNode.y = rect.y;
                    bestNode.width = height;
                    bestNode.height = width;
                    bestShortSideFit.value = shortSideFit;
                    bestAreaFit.value = areaFit;
                }
            }
        }
        return bestNode;
    }

    _commonIntervalLength(i1start: number, i1end: number, i2start: number, i2end: number): number {
        if (i1end < i2start || i2end < i1start){
            return 0;
        }
        return Math.min(i1end, i2end) - Math.max(i1start, i2start);
    }

    _contactPointScoreNode(x: number, y: number, width: number, height: number): number {
        const usedRectangles = this.usedRectangles;
        let score = 0;

        if (x == 0 || x + width === this.binWidth)
            score += height;
        if (y == 0 || y + height === this.binHeight)
            score += width;
        let rect: Rect;
        for(let i= 0; i < usedRectangles.length; i++) {
            rect = usedRectangles[i];
            if (rect.x == x + width || rect.x + rect.width == x)
                score += this._commonIntervalLength(rect.y, rect.y + rect.height, y, y + height);
            if (rect.y == y + height || rect.y + rect.height == y)
                score += this._commonIntervalLength(rect.x, rect.x + rect.width, x, x + width);
        }
        return score;
    }

    _findPositionForNewNodeContactPoint(width: number, height: number, bestContactScore: IScore): Rect {
        const freeRectangles = this.freeRectangles;
        const bestNode = new Rect();

        bestContactScore.value = -1;

        let rect: Rect,
            score: number;

        for(let i= 0; i < freeRectangles.length; i++) {
            rect = freeRectangles[i];
            if (rect.width >= width && rect.height >= height) {
                score = this._contactPointScoreNode(rect.x, rect.y, width, height);
                if (score > bestContactScore.value) {
                    bestNode.x = rect.x;
                    bestNode.y = rect.y;
                    bestNode.width = width;
                    bestNode.height = height;
                    // Original assigns the raw number here instead of bestContactScore.value.
                    // Kept as-is (via cast) to preserve exact runtime behavior.
                    bestContactScore = score as unknown as IScore;
                }
            }
            if (this.allowRotate && rect.width >= height && rect.height >= width) {
                score = this._contactPointScoreNode(rect.x, rect.y, height, width);
                if (score > bestContactScore.value) {
                    bestNode.x = rect.x;
                    bestNode.y = rect.y;
                    bestNode.width = height;
                    bestNode.height = width;
                    bestContactScore.value = score;
                }
            }
        }
        return bestNode;
    }

    _splitFreeNode(freeNode: Rect, usedNode: Rect): boolean {
        const freeRectangles = this.freeRectangles;
        if (usedNode.x >= freeNode.x + freeNode.width || usedNode.x + usedNode.width <= freeNode.x ||
            usedNode.y >= freeNode.y + freeNode.height || usedNode.y + usedNode.height <= freeNode.y)
            return false;
        let newNode: Rect;
        if (usedNode.x < freeNode.x + freeNode.width && usedNode.x + usedNode.width > freeNode.x) {
            if (usedNode.y > freeNode.y && usedNode.y < freeNode.y + freeNode.height) {
                newNode = freeNode.clone();
                newNode.height = usedNode.y - newNode.y;
                freeRectangles.push(newNode);
            }

            if (usedNode.y + usedNode.height < freeNode.y + freeNode.height) {
                newNode = freeNode.clone();
                newNode.y = usedNode.y + usedNode.height;
                newNode.height = freeNode.y + freeNode.height - (usedNode.y + usedNode.height);
                freeRectangles.push(newNode);
            }
        }

        if (usedNode.y < freeNode.y + freeNode.height && usedNode.y + usedNode.height > freeNode.y) {
            if (usedNode.x > freeNode.x && usedNode.x < freeNode.x + freeNode.width) {
                newNode = freeNode.clone();
                newNode.width = usedNode.x - newNode.x;
                freeRectangles.push(newNode);
            }

            if (usedNode.x + usedNode.width < freeNode.x + freeNode.width) {
                newNode = freeNode.clone();
                newNode.x = usedNode.x + usedNode.width;
                newNode.width = freeNode.x + freeNode.width - (usedNode.x + usedNode.width);
                freeRectangles.push(newNode);
            }
        }

        return true;
    }

    _pruneFreeList(): void {
        const freeRectangles = this.freeRectangles;
        for(let i = 0;i < freeRectangles.length; i++)
            for(let j= i+1; j < freeRectangles.length; j++) {
                if (Rect.hitTest(freeRectangles[i], freeRectangles[j])) {
                    freeRectangles.splice(i,1);
                    break;
                }
                if (Rect.hitTest(freeRectangles[j], freeRectangles[i])) {
                    freeRectangles.splice(j,1);
                }
            }
    }

    static get type(): string {
        return "MaxRectsBin";
    }

    static get methods(): Record<string, string> {
        return METHOD;
    }

    static getMethodProps(id: string = ''): IPackerMethodProps {
        switch(id) {
            case METHOD.BestShortSideFit:
                return {name: "Best short side fit", description: "Positions the Rectangle against the short side of a free Rectangle into which it fits the best."};
            case METHOD.BestLongSideFit:
                return {name: "Best long side fit", description: "Positions the Rectangle against the long side of a free Rectangle into which it fits the best."};
            case METHOD.BestAreaFit:
                return {name: "Best area fit", description: "Positions the Rectangle into the smallest free Rectangle into which it fits."};
            case METHOD.BottomLeftRule:
                return {name: "Bottom left rule", description: "Does the Tetris placement."};
            case METHOD.ContactPointRule:
                return {name: "Contact point rule", description: "Choosest the placement where the Rectangle touches other Rectangles as much as possible."};
            default:
                throw Error("Unknown method " + id);
        }
    }
}

export default MaxRectsBin;
