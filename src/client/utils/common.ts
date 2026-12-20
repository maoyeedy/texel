function smartSortImages(f1: string, f2: string): number {
    let t1 = f1.split('/');
    let t2 = f2.split('/');

    const n1 = t1.pop() as string;
    const n2 = t2.pop() as string;

    const p1 = t1.join('/');
    const p2 = t2.join('/');

    if(p1 === p2) {
        t1 = n1.split('.');
        t2 = n2.split('.');

        if(t1.length > 1) t1.pop();
        if(t2.length > 1) t2.pop();

        const num1 = parseInt(t1.join('.'));
        const num2 = parseInt(t2.join('.'));

        if(!isNaN(num1) && !isNaN(num2)) {
            if(num1 === num2) return 0;
            return num1 > num2 ? 1 : -1;
        }
    }

    if(f1 === f2) return 0;
    return f1 > f2 ? 1 : -1;
}

export {
    smartSortImages
};
