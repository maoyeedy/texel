import { GET } from './ajax.ts';

type I18Strings = Record<string, string>;
type I18Parser = (data: string) => I18Strings;

let _currentLocale: string = "en";
let _supportedLanguages: string[] = ["en"];
let _strings: I18Strings = {};
let _path: string = "localization";
let _iniPrefix: string = "";
let _iniExt: string = "csv";
let _iniSeparator: string = ";";
let _parser: I18Parser | null = null;

class I18 {

    static get currentLocale(): string {
        return _currentLocale;
    }
    static set currentLocale(val: string) {
        _currentLocale = val;
    }

    static get supportedLanguages(): string[] {
        return _supportedLanguages;
    }
    static set supportedLanguages(val: string[]) {
        _supportedLanguages = val;
    }

    static get strings(): I18Strings {
        return _strings;
    }
    static set strings(val: I18Strings) {
        _strings = val;
    }

    static get path(): string {
        return _path;
    }
    static set path(val: string) {
        _path = val;
    }

    static get iniPrefix(): string {
        return _iniPrefix;
    }
    static set iniPrefix(val: string) {
        _iniPrefix = val;
    }

    static get iniExt(): string {
        return _iniExt;
    }
    static set iniExt(val: string) {
        _iniExt = val;
    }

    static get iniSeparator(): string {
        return _iniSeparator;
    }
    static set iniSeparator(val: string) {
        _iniSeparator = val;
    }

    static get parser(): I18Parser | null {
        return _parser;
    }
    static set parser(val: I18Parser | null) {
        _parser = val;
    }

    static init(locale: string | null = null): void {
        const nav = window.navigator as Navigator & { userLanguage?: string };
        const lang: string = nav.userLanguage || nav.language || "";
        if (!locale) locale = lang.substr(0, 2);
        if (I18.supportedLanguages.indexOf(locale) < 0) locale = I18.supportedLanguages[0];

        I18.currentLocale = locale;
    }

    static parse(data: string): I18Strings {
        let strings: I18Strings = {};

        if (I18.parser) {
            strings = I18.parser(data);
        }
        else {
            const parts = data.split("\n");
            let keyVal: string[];

            for (const part of parts) {
                keyVal = part.split(I18.iniSeparator);
                if (keyVal[0].trim()) strings[keyVal[0].trim()] = keyVal[1].trim();
            }
        }

        return strings;
    }

    static load(callback?: (() => void) | null): void {
        const url = I18.path + "/" + I18.iniPrefix + I18.currentLocale + "." + I18.iniExt + "?v=" + (new Date().getTime());
        GET(url, null, (data: any) => {
            I18.setup(I18.parse(data));
            if (callback) callback();
        });
    }

    static setup(data: I18Strings): void {
        I18.strings = data;
    }

    static trim(s: string): string {
        return s.trim();
    }

    static arrayAntidot(values: any): any {
        if (!values) return;
        if (values.length > 0 && Array.isArray(values[0])) return values[0];
        return values;
    }

    static getString(key: string, values?: any): string {
        if (typeof values == "undefined") values = null;

        const str = I18.getStringOrNull(key, values);
        if (str == null) return "{" + key + "}";

        return str;
    }

    static getStringOrNull(key: string, args?: any): string | null
    {
        if (typeof args == "undefined") args = null;

        let value: any = I18.strings[key];
        if (typeof value == "undefined") value = null;

        if (args == null || value == null) return value;
        else {
            args = [value].concat(I18.arrayAntidot(args));
            return I18.sprintf.apply(I18, args);
        }
    }

    static f(key: string, ...values: any[]): string {
        return I18.getString(key, values);
    }

    static s(prefix: string, key: string, values?: any): string {
        if (!Array.isArray(values)) values = [values];
        return I18.getString(prefix + "_" + key, I18.arrayAntidot(values));
    }

    static sf(key: string, suffix: string, values?: any): string {
        return I18.getString(key + "_" + suffix, I18.arrayAntidot(values));
    }

    static psf(prefix: string, key: string, suffix: string, values?: any): string {
        return I18.getString(prefix + "_" + key + "_" + suffix, I18.arrayAntidot(values));
    }

    static sprintf(...values: any[]): string {
        const regex = /%%|%(\d+\$)?([-+'#0 ]*)(\*\d+\$|\*|\d+)?(\.(\*\d+\$|\*|\d+))?([scboxXuideEfFgG])/g;
        const a: any = values;
        let i = 0;
        const format = a[i++];

        const pad = function (str: string, len: number, chr: string | undefined, leftJustify: boolean): string {
            if (!chr) chr = ' ';
            const padding = (str.length >= len) ? '' : new Array(1 + len - str.length >>> 0).join(chr);
            return leftJustify ? str + padding : padding + str;
        };

        const justify = function (value: string, prefix: string, leftJustify: boolean, minWidth: number, zeroPad: boolean, customPadChar?: string): string {
            const diff = minWidth - value.length;
            if (diff > 0)
            {
                if (leftJustify || !zeroPad) value = pad(value, minWidth, customPadChar, leftJustify);
                else value = value.slice(0, prefix.length) + pad('', diff, '0', true) + value.slice(prefix.length);
            }
            return value;
        };

        const formatBaseX = function (value: any, base: number, prefix: any, leftJustify: boolean, minWidth: number, precision: any, zeroPad: boolean): string {
            const number = value >>> 0;
            prefix = prefix && number && ({ '2': '0b', '8': '0', '16': '0x' } as Record<number, string>)[base] || '';
            value = prefix + pad(number.toString(base), precision || 0, '0', false);
            return justify(value, prefix, leftJustify, minWidth, zeroPad);
        };

        const formatString = function (value: string, leftJustify: boolean, minWidth: number, precision: any, zeroPad: boolean, customPadChar?: string): string {
            if (precision != null) value = value.slice(0, precision);
            return justify(value, '', leftJustify, minWidth, zeroPad, customPadChar);
        };

        const doFormat = function (substring: string, valueIndex: string, flags: string, minWidth: any, _: any, precision: any, type: string): string {
            let number: any, prefix: any, method: any, textTransform: any, value: any;

            if (substring === '%%') return '%';

            let leftJustify = false;
            let positivePrefix = '';
            let zeroPad = false;
            let prefixBaseX = false;
            let customPadChar = ' ';
            const flagsl = flags.length;
            for (let j = 0; flags && j < flagsl; j++) {
                switch (flags.charAt(j))
                {
                    case ' ':
                        positivePrefix = ' ';
                        break;
                    case '+':
                        positivePrefix = '+';
                        break;
                    case '-':
                        leftJustify = true;
                        break;
                    case "'":
                        customPadChar = flags.charAt(j + 1);
                        break;
                    case '0':
                        zeroPad = true;
                        customPadChar = '0';
                        break;
                    case '#':
                        prefixBaseX = true;
                        break;
                }
            }

            if (!minWidth) minWidth = 0;
            else if (minWidth === '*') minWidth = +a[i++];
            else if (minWidth.charAt(0) == '*') minWidth = +a[minWidth.slice(1, -1)];
            else minWidth = +minWidth;

            if (minWidth < 0) {
                minWidth = -minWidth;
                leftJustify = true;
            }

            if (!isFinite(minWidth)) {
                throw new Error('sprintf: (minimum-)width must be finite');
            }

            if (!precision) precision = 'fFeE'.indexOf(type) > -1 ? 6 : (type === 'd') ? 0 : undefined;
            else if (precision === '*') precision = +a[i++];
            else if (precision.charAt(0) == '*') precision = +a[precision.slice(1, -1)];
            else precision = +precision;

            value = valueIndex ? a[valueIndex.slice(0, -1)] : a[i++];

            switch (type) {
                case 's':
                    return formatString(String(value), leftJustify, minWidth, precision, zeroPad, customPadChar);
                case 'c':
                    return formatString(String.fromCharCode(+value), leftJustify, minWidth, precision, zeroPad);
                case 'b':
                    return formatBaseX(value, 2, prefixBaseX, leftJustify, minWidth, precision, zeroPad);
                case 'o':
                    return formatBaseX(value, 8, prefixBaseX, leftJustify, minWidth, precision, zeroPad);
                case 'x':
                    return formatBaseX(value, 16, prefixBaseX, leftJustify, minWidth, precision, zeroPad);
                case 'X':
                    return formatBaseX(value, 16, prefixBaseX, leftJustify, minWidth, precision, zeroPad).toUpperCase();
                case 'u':
                    return formatBaseX(value, 10, prefixBaseX, leftJustify, minWidth, precision, zeroPad);
                case 'i':
                case 'd':
                    number = +value || 0;
                    number = Math.round(number - number % 1);
                    prefix = number < 0 ? '-' : positivePrefix;
                    value = prefix + pad(String(Math.abs(number)), precision, '0', false);
                    return justify(value, prefix, leftJustify, minWidth, zeroPad);
                case 'e':
                case 'E':
                case 'f':
                case 'F':
                case 'g':
                case 'G':
                    number = +value;
                    prefix = number < 0 ? '-' : positivePrefix;
                    method = ['toExponential', 'toFixed', 'toPrecision']['efg'.indexOf(type.toLowerCase())];
                    textTransform = ['toString', 'toUpperCase']['eEfFgG'.indexOf(type) % 2];
                    value = prefix + (Math.abs(number) as any)[method](precision);
                    return (justify(value, prefix, leftJustify, minWidth, zeroPad) as any)[textTransform]();
                default:
                    return substring;
            }
        };

        return format.replace(regex, doFormat);
    }
}

export default I18;
