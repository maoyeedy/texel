// AJAX helpers built on the browser XMLHttpRequest.

type QueryParams = string | Record<string, any> | null;
type SuccessCallback = (data: any) => void;
type ErrorCallback = (message: string) => void;

function createHTTPQuery(params: QueryParams): string {
    if(!params) return '';

    if(typeof params === 'string') return params;

    const parts: string[] = [];
    for(const key of Object.keys(params)) {
        parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`);
    }
    return parts.join('&');
}

function createXMLHTTPRequest(url: string, callback: SuccessCallback | null = null, errorCallback: ErrorCallback | null = null, dataType: string = ""): XMLHttpRequest | null {

    const xmlhttp: XMLHttpRequest | null = (window.XMLHttpRequest && new XMLHttpRequest()) || null;

    if (xmlhttp) {
        xmlhttp.onreadystatechange = function (): void {
            if (xmlhttp.readyState === 4) {
                let data: any = null;
                if (xmlhttp.status < 400) {
                    if (dataType === 'arraybuffer') {
                        data = xmlhttp.response;
                    }
                    if (dataType === 'xml') {
                        data = xmlhttp.responseXML;
                    }
                    if (!data && xmlhttp.responseText) {
                        data = xmlhttp.responseText;
                    }

                    if(callback) callback(data);
                }
                else {
                    if(errorCallback) errorCallback(`${url} HTTP Error ${xmlhttp.status}: ${xmlhttp.statusText}`);
                }
            }
        };
    }

    return xmlhttp;
}

function send(url: string, method: string = "GET", params: QueryParams = "", callback: SuccessCallback | null = null, errorCallback: ErrorCallback | null = null, dataType: string = "text"): void {

    const xmlhttp = createXMLHTTPRequest(url, callback, errorCallback, dataType);
    if (xmlhttp) {
        const query = createHTTPQuery(params);

        if(method === "GET" && query) url += "?" + query;

        xmlhttp.open(method, url, true);

        if (dataType === 'arraybuffer') {
            xmlhttp.responseType = 'arraybuffer';
        }

        if (method === "POST") {
            xmlhttp.setRequestHeader("Content-type", "application/x-www-form-urlencoded");
        }
        xmlhttp.send(method === "GET" ? null : query);
    }
}

function GET(url: string, params: QueryParams = "", callback: SuccessCallback | null = null, errorCallback: ErrorCallback | null = null, dataType: string = "text"): void {
    return send(url, "GET", params, callback, errorCallback, dataType);
}

function POST(url: string, params: QueryParams = "", callback: SuccessCallback | null = null, errorCallback: ErrorCallback | null = null, dataType: string = "text"): void {
    return send(url, "POST", params, callback, errorCallback, dataType);
}

export {GET, POST};
export default send;
