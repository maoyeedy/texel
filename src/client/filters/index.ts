import Filter from './Filter.ts';
import Mask from './Mask.ts';
import Grayscale from './Grayscale.ts';

const list = [
    Filter,
    Mask,
    Grayscale
];

function getFilterByType(type: string): typeof Filter | null {
    for(const item of list) {
        if(item.type === type) {
            return item;
        }
    }
    return null;
}

export { getFilterByType };
export default list;
