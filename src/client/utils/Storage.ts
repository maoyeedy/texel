const PREFIX = "t-packer-";

class Storage {

    static save(key: string, value: any): void {
        key = PREFIX + key;

        if(typeof value !== "string") {
            value = JSON.stringify(value);
        }

        localStorage.setItem(key, value);
    }

    static load(key: string, isJson: boolean = true): any {
        key = PREFIX + key;

        let value: any = localStorage.getItem(key);

        if(value && isJson) {
            try {
                value = JSON.parse(value);
            }
            catch (e) {
                value = null;
            }
        }

        return value;
    }
}

export default Storage;
